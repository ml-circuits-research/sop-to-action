import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst, attrValues, formatSop, parseSop, writeVal } from './sop.mjs';

const norm = (value) => String(value).normalize('NFKC').trim().toLowerCase();
const ref = (value) => writeVal(value, 'ref');
const string = (value) => writeVal(value, 'string');

function pinnedSources(projection) {
  const worlds = attrValues(projection, 'world');
  const revisions = attrValues(projection, 'revision');
  if (!worlds.length || worlds.length !== revisions.length || new Set(worlds).size !== worlds.length
    || worlds.some((world) => !world.trim()) || revisions.some((revision) => !/^[a-f0-9]{64}$/u.test(revision))) {
    throw new Error(`Invalid fact world pins on ${projection.id}`);
  }
  return worlds.map((world, index) => ({ world, revision: revisions[index] }));
}

// Check each exact source before selecting its rows. Keep shards separate so
// equal wire IDs in different files retain their own pins.
function projectFactWorlds(projection, sources, read, cache) {
  const types = new Set(attrValues(projection, 'source_type'));
  const slots = new Set([...attrValues(projection, 'key_slot'), attrFirst(projection, 'value_slot')]);
  const selection = JSON.stringify([[...types], [...slots]]);
  const rows = sources.map(({ world, revision }) => {
    const text = read(world);
    const cached = cache?.get(world);
    if (cached?.revision === revision && cached.selection === selection && cached.bytes.equals(text)) {
      return cached.rows;
    }
    const digest = createHash('sha256').update(text).digest('hex');
    if (digest !== revision) throw new Error(`Fact world digest does not match ${projection.id}: ${world}`);
    const facts = parseSop(String(text)).filter((wire) => types.has(wire.type))
      .map((wire) => ({ ...wire, attrs: Object.fromEntries(Object.entries(wire.attrs).filter(([key]) => slots.has(key))) }));
    const rows = string(formatSop(facts));
    cache?.set(world, { revision, selection, bytes: text, rows });
    return rows;
  });
  return { id: `${projection.id}.snapshot`, type: 'fact.snapshot', attrs: {
    projection: [ref(projection.id)], world: sources.map(({ world }) => string(world)),
    revision: sources.map(({ revision }) => revision), rows,
  } };
}

export function projectFactWorld(text, projection) {
  const sources = pinnedSources(projection);
  if (sources.length !== 1) throw new Error(`Single fact world text requires one pin on ${projection.id}`);
  return projectFactWorlds(projection, sources, () => text);
}

function readFacts(inputs, query) {
  const projection = inputs.find((wire) => wire.type === 'fact.projection');
  const snapshot = inputs.find((wire) => wire.type === 'fact.snapshot');
  if (!projection || !snapshot || attrFirst(snapshot, 'projection') !== projection.id) {
    throw new Error(`Unbound fact snapshot for ${query.id}`);
  }
  const sources = pinnedSources(projection);
  const revisions = attrValues(snapshot, 'revision');
  const snapshotWorlds = attrValues(snapshot, 'world');
  const worldsBound = snapshotWorlds.length
    ? sources.length === snapshotWorlds.length && sources.every(({ world }, index) => world === snapshotWorlds[index])
    : sources.length === 1;
  const rows = attrValues(snapshot, 'rows');
  if (!worldsBound || sources.length !== rows.length || sources.length !== revisions.length
    || sources.some(({ revision }, index) => revisions[index] !== revision)) {
    throw new Error(`Unbound fact snapshot for ${query.id}`);
  }
  const keys = attrValues(query, 'key');
  const slots = attrValues(projection, 'key_slot');
  const types = new Set(attrValues(projection, 'source_type'));
  const valueSlot = attrFirst(projection, 'value_slot');
  if (!keys.length || keys.length !== slots.length || !types.size || !valueSlot) {
    throw new Error(`Invalid query keys on ${query.id}`);
  }
  const variant = attrFirst(query, 'variant');
  if (variant !== undefined && keys.length !== 1) throw new Error(`Invalid key variant on ${query.id}`);
  const normalized = keys.map((key) => new Set([norm(key)]));
  if (variant) normalized[0].add(norm(variant));
  const found = sources.flatMap((source, index) => parseSop(rows[index])
    .filter((wire) => types.has(wire.type)
      && slots.every((slot, position) => attrValues(wire, slot).some((value) => normalized[position].has(norm(value)))))
    .flatMap((wire) => [...new Set(attrValues(wire, valueSlot))].filter((value) => String(value).trim())
      .map((value) => ({ ...source, original: wire.id, value }))));
  const values = new Set(found.map(({ value }) => value));
  const result = values.size === 1 ? 'found' : values.size ? 'ambiguous' : 'missing';
  const worlds = new Set(found.map(({ world }) => world));
  const singleSource = sources.length === 1 ? sources[0]
    : worlds.size === 1 ? sources.find(({ world }) => worlds.has(world)) : undefined;
  return { rewrite: [{
    id: attrFirst(query, 'output'), type: 'fact.result', attrs: {
      result: [result], key: keys.map(string), source: [ref(snapshot.id)],
      ...(singleSource && { world: [string(singleSource.world)], revision: [singleSource.revision] }),
      ...(result === 'found' && { value: [string(values.values().next().value)] }),
      ...(found.length > 0 && {
        original: [...new Set(found.map(({ original }) => original))].map(string),
        evidence: [string(formatSop(found.map(({ world, revision, original, value }, index) => ({
          id: `evidence.row_${index + 1}`, type: 'fact.evidence', attrs: {
            world: [string(world)], revision: [revision], original: [string(original)], value: [string(value)],
          },
        }))))],
      }),
    },
  }] };
}

function renderFact(inputs, activation) {
  const result = inputs.find((wire) => wire.type === 'fact.result');
  const templates = inputs.find((wire) => wire.type === 'fact.templates');
  const state = attrFirst(result, 'result');
  const template = attrFirst(templates, state);
  if (!template) throw new Error(`No fact realization template on ${activation.id}`);
  const text = template.replace(/\{([\w.]+)\}/gu, (_, slot) => {
    const value = attrValues(result, slot).join(', ');
    if (!value) throw new Error(`Unbound fact realization slot ${slot}`);
    return value;
  });
  return { result, templates, state, text };
}

function realizeFact(inputs, activation) {
  const { result, state, text } = renderFact(inputs, activation);
  return { add: [{
    id: attrFirst(activation, 'output'), type: 'fact.answer', attrs: {
      text: [string(text)], result: [state], from: [ref(result.id)],
    },
  }] };
}

function publishFact(inputs, activation) {
  const { result, templates, state, text } = renderFact(inputs, activation);
  const step = inputs.find((wire) => wire.type === 'plan.step');
  const output = attrFirst(activation, 'output');
  const status = attrFirst(templates, `${state}_status`);
  if (!step || !status) throw new Error(`Missing fact publication configuration on ${activation.id}`);
  return { rewrite: [
    { ...step, attrs: { ...step.attrs, status: ['done'], outputs: [ref(output)] } },
    { id: output, type: 'text.artifact', attrs: {
      kind: ['fact_answer'], text: [string(text)], origin: ['step'],
      ...(attrFirst(result, 'world') && { source_shard: [string(attrFirst(result, 'world'))] }),
      source_wire: [writeVal(state === 'found' && attrFirst(result, 'world') && attrValues(result, 'original').length === 1
        ? attrFirst(result, 'original') : result.id)],
      status: ['ready'], reusable: [attrFirst(templates, `${state}_reusable`, 'false')], response_status: [status],
    } },
  ] };
}

const FACT_RULE_WORLD = new URL('../../knowledge/rules/wire/factual/projection.sop', import.meta.url);
// Reuse a default projection only when the current disk bytes match a verified pin.
const defaultShardCache = new Map();

export function loadFactContext({ projectionSop, worldText, worldTexts, format } = {}) {
  const facts = parseSop(projectionSop ?? readFileSync(FACT_RULE_WORLD, 'utf8'));
  const projections = facts.filter((wire) => wire.type === 'fact.projection');
  const [projection] = projections;
  const preference = facts.find((wire) => wire.type === 'fact.preference');
  if (!projections.length && projectionSop == null && worldText == null && worldTexts == null) return facts;
  if (projections.length !== 1 || !preference) throw new Error('Fact context requires one projection and a default preference');
  const selected = format ?? attrFirst(preference, 'format');
  if (!facts.some((wire) => wire.type === 'fact.templates' && attrFirst(wire, 'format') === selected)) {
    throw new Error(`Unknown factual response format ${selected}`);
  }
  const sources = pinnedSources(projection);
  const overrides = new Map(Object.entries(worldTexts ?? {}));
  if (worldText != null && worldTexts != null) throw new Error('Use either worldText or worldTexts');
  for (const world of overrides.keys()) {
    if (!sources.some((source) => source.world === world)) throw new Error(`Unknown fact world ${world}`);
  }
  if (worldText != null) {
    const revision = createHash('sha256').update(worldText).digest('hex');
    const matching = sources.filter((source) => source.revision === revision);
    if (!matching.length) throw new Error(`Fact world digest does not match ${projection.id}`);
    if (matching.length > 1) throw new Error(`Ambiguous fact world text for ${projection.id}; use worldTexts`);
    overrides.set(matching[0].world, worldText);
  }
  const cache = projectionSop == null && !overrides.size ? defaultShardCache : undefined;
  const snapshot = projectFactWorlds(projection, sources, (world) => overrides.get(world)
    ?? readFileSync(new URL(`../../${world}`, import.meta.url)), cache);
  return [
    ...facts.filter((wire) => wire !== preference),
    { ...preference, attrs: { ...preference.attrs, format: [writeVal(selected)] } },
    snapshot,
  ];
}

export const factWireSemantics = new Map([
  ['fact.query', { execute: readFacts }],
  ['fact.realize', { execute: realizeFact }],
  ['fact.publish', { execute: publishFact }],
]);
