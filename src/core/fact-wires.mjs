import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst, attrValues, formatSop, parseSop, writeVal } from './sop.mjs';

const norm = (value) => String(value).normalize('NFKC').trim().toLowerCase();
const ref = (value) => writeVal(value, 'ref');
const string = (value) => writeVal(value, 'string');

// An admission-time projection. The exact source bytes are checked before
// selection; a query can then read only the admitted world snapshot.
export function projectFactWorld(text, projection) {
  const digest = createHash('sha256').update(text).digest('hex');
  if (digest !== attrFirst(projection, 'revision')) throw new Error(`Fact world digest does not match ${projection.id}`);
  const types = attrValues(projection, 'source_type');
  const slots = new Set([...attrValues(projection, 'key_slot'), attrFirst(projection, 'value_slot'), 'core.source']);
  const facts = parseSop(text).filter((wire) => types.includes(wire.type))
    .map((wire) => ({ ...wire, attrs: Object.fromEntries(Object.entries(wire.attrs).filter(([key]) => slots.has(key))) }));
  return { id: `${projection.id}.snapshot`, type: 'fact.snapshot', attrs: {
    projection: [ref(projection.id)], revision: [digest], rows: [string(formatSop(facts))],
  } };
}

function readFacts(inputs, query) {
  const projection = inputs.find((wire) => wire.type === 'fact.projection');
  const snapshot = inputs.find((wire) => wire.type === 'fact.snapshot');
  if (!projection || !snapshot || attrFirst(snapshot, 'projection') !== projection.id
    || attrFirst(snapshot, 'revision') !== attrFirst(projection, 'revision')) {
    throw new Error(`Unbound fact snapshot for ${query.id}`);
  }
  const keys = attrValues(query, 'key');
  const slots = attrValues(projection, 'key_slot');
  const types = attrValues(projection, 'source_type');
  const valueSlot = attrFirst(projection, 'value_slot');
  if (!keys.length || keys.length !== slots.length || !types.length || !valueSlot) {
    throw new Error(`Invalid query keys on ${query.id}`);
  }
  const matches = parseSop(attrFirst(snapshot, 'rows')).filter((wire) => types.includes(wire.type)
    && slots.every((slot, index) => attrValues(wire, slot).some((value) => norm(value) === norm(keys[index]))));
  const found = matches.flatMap((wire) => attrValues(wire, valueSlot)
    .filter((value) => String(value).trim()).map((value) => ({ wire, value })));
  const values = new Set(found.map(({ value }) => value));
  const result = values.size === 1 ? 'found' : values.size ? 'ambiguous' : 'missing';
  return { rewrite: [{
    id: attrFirst(query, 'output'), type: 'fact.result', attrs: {
      result: [result], key: keys.map(string),
      world: [string(attrFirst(projection, 'world'))], revision: [attrFirst(snapshot, 'revision')],
      source: [ref(snapshot.id)],
      ...(result === 'found' && {
        value: [string(found[0].value)],
        original: [...new Set(found.map(({ wire }) => wire.id))].map(string),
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
  return { result, state, text };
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
  const { result, state, text } = renderFact(inputs, activation);
  const step = inputs.find((wire) => wire.type === 'plan.step');
  const output = attrFirst(activation, 'output');
  const status = attrFirst(inputs.find((wire) => wire.type === 'fact.templates'), `${state}_status`);
  if (!step || !status) throw new Error(`Missing fact publication configuration on ${activation.id}`);
  return { rewrite: [
    { ...step, attrs: { ...step.attrs, status: ['done'], outputs: [ref(output)] } },
    { id: output, type: 'text.artifact', attrs: {
      kind: ['fact_answer'], text: [string(text)], source_shard: [string(attrFirst(result, 'world'))],
      source_wire: [writeVal(attrFirst(result, 'original', result.id))], origin: ['step'],
      status: ['ready'], reusable: ['false'], response_status: [status],
    } },
  ] };
}

const FACT_RULE_WORLD = new URL('../../knowledge/rules/wire/factual/projection.sop', import.meta.url);

export function loadFactContext({ projectionSop, worldText, format } = {}) {
  const facts = parseSop(projectionSop ?? readFileSync(FACT_RULE_WORLD, 'utf8'));
  const projection = facts.find((wire) => wire.type === 'fact.projection');
  const preference = facts.find((wire) => wire.type === 'fact.preference');
  if (!projection || !preference) throw new Error('Fact context requires a projection and a default preference');
  const selected = format ?? attrFirst(preference, 'format');
  if (!facts.some((wire) => wire.type === 'fact.templates' && attrFirst(wire, 'format') === selected)) {
    throw new Error(`Unknown factual response format ${selected}`);
  }
  const source = worldText ?? readFileSync(new URL(`../../${attrFirst(projection, 'world')}`, import.meta.url), 'utf8');
  return [
    ...facts.filter((wire) => wire !== preference),
    { ...preference, attrs: { ...preference.attrs, format: [writeVal(selected)] } },
    projectFactWorld(source, projection),
  ];
}

export const factWireSemantics = new Map([
  ['fact.query', { execute: readFacts }],
  ['fact.realize', { execute: realizeFact }],
  ['fact.publish', { execute: publishFact }],
]);
