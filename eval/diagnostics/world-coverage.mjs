import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst, attrValues, parseSop } from '../../src/core/sop.mjs';
import { createSynthesizer } from '../../src/index.mjs';
import { NLU_STRATEGIES } from '../../src/nlu/reader.mjs';

const ROOT = new URL('../../', import.meta.url);
const DEFAULT_READERS = ['hmm-rules', 'spacy'];
const digest = (value) => createHash('sha256').update(value).digest('hex');
const lookupKey = (value) => value.normalize('NFKC').trim().toLowerCase();
const read = (path) => readFileSync(new URL(path, ROOT));

export function loadCoverageCatalog({ readSource = read } = {}) {
  const projection = parseSop(String(readSource('knowledge/rules/wire/factual/projection.sop')))
    .find(({ type }) => type === 'fact.projection');
  const worlds = attrValues(projection, 'world');
  const revisions = attrValues(projection, 'revision');
  const types = new Set(attrValues(projection, 'source_type'));
  const [keySlot, ...extra] = attrValues(projection, 'key_slot');
  const valueSlot = attrFirst(projection, 'value_slot');
  if (!worlds.length || worlds.length !== revisions.length || new Set(worlds).size !== worlds.length
    || !types.size || !keySlot || extra.length || !valueSlot) {
    throw new Error('Coverage requires pinned, single-key catalog sources');
  }
  const shards = worlds.map((world, index) => ({
    world, shard: basename(world, '.sop'), revision: revisions[index],
  }));
  const byKey = new Map();
  for (const pin of shards) {
    const bytes = readSource(pin.world);
    if (digest(bytes) !== pin.revision) throw new Error(`Catalog pin mismatch for ${pin.world}`);
    for (const row of parseSop(String(bytes)).filter(({ type }) => types.has(type))) {
      for (const name of new Set(attrValues(row, keySlot))) {
        const key = lookupKey(name);
        if (!key) continue;
        if (!byKey.has(key)) byKey.set(key, { key, name: name.trim(), rows: [] });
        for (const value of new Set(attrValues(row, valueSlot).filter((item) => item.trim()))) {
          const group = byKey.get(key);
          if (!group.rows.some((source) => source.world === pin.world && source.original === row.id && source.value === value)) {
            group.rows.push({ ...pin, original: row.id, value });
          }
        }
      }
    }
  }
  const cases = [...byKey.values()].filter(({ rows }) => rows.length).map((group) => {
    const { name, rows } = group;
    const values = [...new Set(rows.map(({ value }) => value))];
    const who = rows.some(({ shard }) => shard === 'biographies');
    return { ...group, id: rows.map(({ shard, original }) => `${shard}/${original}`).filter(unique).join('+'),
      prompt: `${who ? 'Who' : 'What'} is ${name}?`, value: values.length === 1 ? values[0] : undefined,
      status: values.length === 1 ? 'answered' : 'ambiguous_knowledge' };
  });
  return { shards, cases };
}

function unique(value, index, items) {
  return items.indexOf(value) === index;
}

export function sampleCoverage(catalog, { seed = '1', perShard = 3, all = false } = {}) {
  if (!Number.isSafeInteger(perShard) || perShard < 1) throw new Error('Use a positive sample size');
  const ordered = catalog.cases.map((item) => ({
    item, rank: digest(JSON.stringify([String(seed), item.key])),
  })).sort((a, b) => a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0).map(({ item }) => item);
  if (all) return ordered;
  const selected = new Set(catalog.shards.flatMap(({ world }) => ordered
    .filter(({ rows }) => rows.some((row) => row.world === world)).slice(0, perShard)));
  return ordered.filter((item) => selected.has(item));
}

function sameRows(actual, expected) {
  const keys = (rows) => rows.map(({ world, revision, original, value }) =>
    JSON.stringify([world, revision, original, value])).sort();
  return JSON.stringify(keys(actual)) === JSON.stringify(keys(expected));
}

export function scoreCoverageTurn(scenario, turn) {
  const { circuit, meta, reply } = turn;
  const byType = (type) => circuit.byType(type);
  const [result] = byType('fact.result');
  const [query] = byType('fact.query');
  const [publish] = byType('fact.publish');
  const [step] = byType('plan.step');
  const [answer] = byType('chat.reply');
  const move = circuit.get(attrFirst(answer, 'moves'));
  const finding = circuit.get(attrFirst(move, 'finding'));
  const artifact = circuit.get(attrFirst(finding, 'artifact'));
  const status = meta.status;
  const found = scenario.status === 'answered';
  const delivery = status === scenario.status && !!reply.trim() && (!found || reply === scenario.value);
  let records = [];
  try {
    records = parseSop(attrFirst(result, 'evidence', '')).filter(({ type }) => type === 'fact.evidence')
      .map((wire) => Object.fromEntries(['world', 'revision', 'original', 'value']
        .map((slot) => [slot, attrFirst(wire, slot)])));
  } catch {
    // Malformed evidence is scored as a provenance failure.
  }
  const worlds = [...new Set(scenario.rows.map(({ world }) => world))];
  const source = scenario.rows[0];
  const uniqueSource = found && scenario.rows.length === 1;
  const evidence = attrFirst(result, 'result') === (found ? 'found' : 'ambiguous')
    && attrFirst(result, 'value') === scenario.value && sameRows(records, scenario.rows)
    && attrFirst(finding, 'source_wire') === (uniqueSource ? source.original : result?.id)
    && (!uniqueSource || (attrFirst(result, 'world') === source.world
      && attrFirst(result, 'revision') === source.revision && attrFirst(result, 'original') === source.original))
    && attrFirst(artifact, 'source_shard') === (worlds.length === 1 ? source.world : undefined)
    && !!finding && !!artifact;
  const commandWaves = meta.wireStages?.flatMap(({ name, waves }) =>
    waves.map(({ firings }) => ({ name, ids: firings.map(({ id }) => id) }))) ?? [];
  const queryWave = commandWaves.findIndex(({ ids }) => ids.includes(query?.id));
  const publishWave = commandWaves.findIndex(({ ids }) => ids.includes(publish?.id));
  const answerWave = commandWaves.findIndex(({ name, ids }) => name === 'result_to_reply' && ids.length);
  const orderShape = ['fact.request', 'plan.step', 'fact.query', 'fact.result', 'fact.publish', 'chat.reply']
    .every((type) => byType(type).length === 1)
    && attrFirst(query, 'output') === result?.id && attrValues(publish, 'input').includes(result?.id)
    && attrFirst(step, 'cap') === 'fact.query' && attrFirst(step, 'status') === 'done'
    && attrValues(publish, 'input').includes(step?.id)
    && attrFirst(publish, 'output') === artifact?.id && attrFirst(step, 'outputs') === artifact?.id
    && !!artifact
    && queryWave >= 0 && queryWave < publishWave && publishWave < answerWave;
  return { status, delivery, evidence, orderShape, queriedKey: attrFirst(result, 'key') };
}

function counts() {
  return { selected: 0, scored: 0, unscored: 0, passed: 0, statuses: {},
    failures: { delivery: 0, evidence: 0, orderShape: 0 } };
}

function count(bucket, score) {
  bucket.selected += 1;
  if (!score) {
    bucket.unscored += 1;
    return;
  }
  bucket.scored += 1;
  bucket.statuses[score.status] = (bucket.statuses[score.status] ?? 0) + 1;
  const failures = Object.keys(bucket.failures).filter((dimension) => !score[dimension]);
  if (!failures.length) bucket.passed += 1;
  for (const dimension of failures) bucket.failures[dimension] += 1;
}

export async function runWorldCoverage({
  readers = DEFAULT_READERS, seed = '1', perShard = 3, all = false, exampleLimit = 8,
  catalog = loadCoverageCatalog(), create = createSynthesizer,
} = {}) {
  if (!Number.isSafeInteger(exampleLimit) || exampleLimit < 0) throw new Error('Use a nonnegative example limit');
  const cases = sampleCoverage(catalog, { seed, perShard, all });
  const report = { seed: String(seed), perShard, all, catalogKeys: catalog.cases.length,
    selectedKeys: cases.length, pins: catalog.shards, readers: {} };
  for (const reader of readers) {
    if (!NLU_STRATEGIES.includes(reader)) throw new Error(`Unknown reader ${reader}`);
    const synth = await create({ nluStrategy: reader, strategy: 'wire', storage: 'memory' });
    const shard = Object.fromEntries(catalog.shards.map((pin) => [pin.shard, counts()]));
    const tally = report.readers[reader] = { total: counts(), shard, examples: [] };
    try {
      for (const scenario of cases) {
        let turn;
        let error;
        try {
          turn = await synth.createSession().turn(scenario.prompt);
        } catch (failure) {
          error = String(failure.message ?? failure).slice(0, 240);
        }
        const score = turn && scoreCoverageTurn(scenario, turn);
        count(tally.total, score);
        for (const key of new Set(scenario.rows.map((row) => row.shard))) count(shard[key], score);
        if (tally.examples.length < exampleLimit && (!score || !score.delivery || !score.evidence || !score.orderShape)) {
          tally.examples.push({ id: scenario.id, prompt: scenario.prompt, expectedStatus: scenario.status,
            ...(score ?? { error }) });
        }
      }
    } finally {
      await synth.close();
    }
  }
  return report;
}

function printSummary(report) {
  for (const [reader, { total, shard, examples }] of Object.entries(report.readers)) {
    const line = (name, row) => console.log([
      name, `${row.passed}/${row.scored} passed`, `unscored=${row.unscored}`,
      ...Object.entries(row.failures).map(([key, value]) => `${key}=${value}`),
      ...Object.entries(row.statuses).map(([key, value]) => `${key}=${value}`),
    ].join('  '));
    line(reader, total);
    for (const [name, row] of Object.entries(shard)) line(`  ${name}`, row);
    for (const { id, prompt, error, ...score } of examples) {
      console.log(`  ${id}  ${prompt}  ${error ?? JSON.stringify(score)}`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: {
    reader: { type: 'string', multiple: true },
    seed: { type: 'string', default: '1' },
    'per-shard': { type: 'string', default: '3' },
    'example-limit': { type: 'string', default: '8' },
    all: { type: 'boolean' },
    json: { type: 'boolean' },
  } });
  const readers = values.reader?.map((name) => name === 'hmm' ? 'hmm-rules' : name);
  const report = await runWorldCoverage({
    readers, seed: values.seed, perShard: Number(values['per-shard']),
    all: values.all, exampleLimit: Number(values['example-limit']),
  });
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else printSummary(report);
}
