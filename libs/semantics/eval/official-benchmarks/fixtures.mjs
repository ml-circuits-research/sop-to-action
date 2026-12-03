import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { sampleCases } from '../../../../eval/external/sample.mjs';
import { attrFirst as field, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../src/interpret-goals.mjs';
import { verifyContext } from '../native-session/audit.mjs';
import { measure, nativeSyntax } from '../syntax-only/audit.mjs';

const cache = new URL('../../../../.cache/official-a2/', import.meta.url);
const pools = new Map([['mtbench', [80, 160]], ['ifeval', [220, 220]], ['arc', [100, 100]]]);
const sources = new Map([
  ['mtbench', ['LMSYS MT-Bench', 'FastChat b494d0c6b4e7935f1764f8439e75da3e66beccc7', 'Apache License 2.0']],
  ['ifeval', ['Google IFEval', '966cd89545d6b6acfd7638bc708b98261ca58e84', 'Apache License 2.0']],
  ['arc', ['AllenAI ARC-Challenge', '210d026faf9955653af8916fad021475a3f00453', 'CC BY-SA 4.0']],
]);
const policy = 'official-a2-native-invariants-v1';
const resultNote = 'Baseline structural observation for the native reading. A2 acceptance uses the independent syntax and context audits.';
const sha = /^[a-f0-9]{64}$/u;
const label = /^[A-Za-z0-9_.+&-]+$/u;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const name = ({ ordinal, current }) => pad(ordinal, 4) + '-' + pad(current.position, 2) + '.md';
const pad = (number, length) => String(number).padStart(length, '0');
const json = value => JSON.stringify(value, null, 2);
const emptyContext = 'No earlier native user circuits.';
const missingSyntax = 'No native syntax captured.';

function assertShape(value, keys) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), 'Expected a capture record');
  assert.deepEqual(Object.keys(value).sort(), keys.split(' ').sort(), 'Unexpected capture fields');
}

function checkIdentity({ id, category, promptDigest }) {
  assert.ok(typeof id === 'string' && label.test(id), 'Invalid official case ID');
  assert.ok(typeof category === 'string' && label.test(category), 'Invalid case category');
  assert.ok(typeof promptDigest === 'string' && sha.test(promptDigest), 'Invalid prompt digest');
}

function checkBinding(binding) {
  assertShape(binding, 'format model revision dependencyTree station readings device delta beam runtime source');
  assert.equal(binding.format, 2);
  assert.equal(binding.readings, 1);
  assert.equal(binding.device, 'cpu');
  assert.equal(binding.delta, 1);
  assert.equal(binding.beam, 8);
  for (const identity of [binding.model, binding.station]) {
    assertShape(identity, 'name sha256');
    assert.ok(typeof identity.name === 'string' && label.test(identity.name));
    assert.match(identity.sha256, sha, 'Invalid model or station digest');
  }
  assertShape(binding.runtime, 'node v8 platform arch python numpy torch ompThreads');
  assert.equal(binding.runtime.ompThreads, 1);
  for (const [key, value] of Object.entries(binding.runtime)) {
    if (key !== 'ompThreads') assert.ok(typeof value === 'string' && label.test(value), 'Invalid runtime identity');
  }
  assert.match(binding.source, sha, 'Invalid prepared source digest');
  assert.match(binding.dependencyTree, sha, 'Invalid reader dependency tree');
  assert.match(binding.revision, /^[a-f0-9]{40}$/u, 'Invalid NLU revision');
}

function parseNative(sop) {
  const wires = parseSop(sop);
  assert.deepEqual(wires, nativeSyntax(wires), 'Fixture sections accept only native syntax');
  assert.equal(new Set(wires.map(wire => wire.id)).size, wires.length, 'Duplicate native syntax address');
  return wires;
}

export function captureFixtures(capture) {
  assertShape(capture, 'pool binding rows');
  assert.ok(pools.has(capture.pool), 'Unknown official benchmark pool');
  checkBinding(capture.binding);
  assert.ok(Array.isArray(capture.rows) && capture.rows.length, 'Empty capture');
  const seen = new Set();
  return capture.rows.flatMap((row, index) => {
    assertShape(row, 'id category frames');
    assert.ok(!seen.has(row.id), 'Duplicate official case ID');
    seen.add(row.id);
    assert.ok(Array.isArray(row.frames) && row.frames.length, 'Official case has no turns');
    const prior = [];
    return row.frames.map((frame, offset) => {
      assertShape(frame, 'promptDigest sop');
      checkIdentity({ ...row, promptDigest: frame.promptDigest });
      assert.ok(frame.sop === null || typeof frame.sop === 'string', 'Invalid native capture');
      const syntax = parseNative(frame.sop ?? '');
      assert.ok(syntax.length || !frame.sop?.trim(), 'Nonempty native capture contained no syntax');
      const current = { position: offset + 1, speaker: 'user', syntax };
      const item = { pool: capture.pool, ordinal: index + 1, id: row.id, category: row.category,
        promptDigest: frame.promptDigest, current, prior: prior.slice() };
      if (syntax.length) prior.push(current);
      return item;
    });
  });
}

function derivation(pool) {
  const [benchmark, revision, license] = sources.get(pool);
  return 'Native adaptation of [' + benchmark + ' at ' + revision + '](../README.md). '
    + 'Licensed under [' + license + '](../LICENSE). See [attribution and changes](../NOTICE).';
}

function block({ position, syntax }) {
  const body = syntax.length ? '```sop\n' + formatSop(syntax) + '\n```' : missingSyntax;
  return '### User position ' + position + '\n\n' + body;
}

export function renderFixture(item, result) {
  const { pool, id, category, promptDigest, ordinal, current, prior } = item;
  const title = '# ' + pool + ' case ' + pad(ordinal, 4) + ' turn ' + pad(current.position, 2);
  const source = 'Official ID `' + id + '` · Category `' + category + '` · Prompt SHA-256 `' + promptDigest + '`';
  const context = prior.length ? prior.map(block).join('\n\n') : emptyContext;
  return [
    title, source, derivation(pool), '## Context\n\n' + context, '## Request\n\n' + block(current),
    '## Result\n\n' + resultNote + '\n\n```json\n' + json(result) + '\n```',
  ].join('\n\n') + '\n';
}

function readBlocks(text) {
  if (text === emptyContext) return [];
  return text.split(/\n\n(?=### User position )/u).map(frame => {
    const match = /^### User position ([1-9]\d*)\n\n([\s\S]+)$/u.exec(frame);
    assert.ok(match, 'Expected a user position with a native syntax block');
    const [, address, body] = match;
    const position = Number(address);
    assert.ok(Number.isSafeInteger(position), 'Invalid user position');
    if (body === missingSyntax) return { position, speaker: 'user', syntax: [] };
    const sop = /^```sop\n([\s\S]+)\n```$/u.exec(body)?.[1];
    assert.ok(sop, 'Expected a native SOP fence or explicit missing syntax');
    const syntax = parseNative(sop);
    assert.ok(syntax.length, 'Use the explicit missing-syntax marker for an empty capture');
    return { position, speaker: 'user', syntax };
  });
}

export function readFixture(pool, filename, document) {
  const parts = document.trimEnd().split(/\n## (Context|Request|Result)\n/u);
  assert.equal(parts.length, 7, 'Expected just Context, Request and Result');
  assert.deepEqual([parts[1], parts[3], parts[5]], ['Context', 'Request', 'Result']);
  const notice = '\n\n' + derivation(pool);
  const front = parts[0].trimEnd();
  assert.ok(front.endsWith(notice), 'Missing benchmark derivation notice');
  const header = /^# (\w+) case ([0-9]{4}) turn ([0-9]{2})\n\nOfficial ID `([^`]+)` · Category `([^`]+)` · Prompt SHA-256 `([^`]+)`\s*$/u.exec(front.slice(0, -notice.length));
  assert.ok(header, 'Invalid official fixture header');
  const [, headingPool, ordinalText, positionText, id, category, promptDigest] = header;
  assert.equal(headingPool, pool);
  checkIdentity({ id, category, promptDigest });
  const ordinal = Number(ordinalText);
  assert.ok(ordinal > 0, 'Invalid official case ordinal');
  const [current, extra] = readBlocks(parts[4].trim());
  assert.ok(current && !extra && current.position === Number(positionText), 'Expected one current user frame');
  const prior = readBlocks(parts[2].trim());
  assert.ok(prior.every((frame, index) => frame.syntax.length && frame.position < current.position
    && (!index || prior[index - 1].position < frame.position)), 'Context requires ordered earlier available user frames');
  const resultSection = parts[6].trim();
  const introduction = resultNote + '\n\n';
  assert.ok(resultSection.startsWith(introduction), 'Missing baseline observation label');
  const resultText = /^```json\n([\s\S]+)\n```$/u.exec(resultSection.slice(introduction.length))?.[1];
  assert.ok(resultText, 'Expected a JSON Result');
  const result = JSON.parse(resultText);
  const item = { pool, ordinal, id, category, promptDigest, current, prior };
  assert.equal(filename, name(item));
  assert.equal(document, renderFixture(item, result), 'Fixture is not canonical');
  return { item, result };
}

function currentInput({ position, syntax }) {
  const ids = new Set(syntax.map(wire => wire.id));
  let id = 'official.current';
  while (ids.has(id)) id += '.next';
  return [...syntax, { id, type: 'dialogue.current', attrs: { speaker: ['user'], position: [String(position)] } }];
}

export function evaluateFixture(item, { includeOwned = false } = {}) {
  const input = currentInput(item.current);
  const priorFrames = item.prior.map(frame => ({ ...frame, id: item.pool + '/' + item.id + '/m' + frame.position }));
  const untouched = structuredClone({ input, priorFrames });
  const result = interpretSemanticGoals(input, { priorFrames });
  const control = interpretSemanticGoals(input);
  const audited = measure(input, result);
  assert.deepEqual(result.roots, control.roots, 'Context changed native root identities');
  assert.deepEqual(result.outcome, control.outcome, 'Context changed the native structural outcome');
  assert.deepEqual(result.participantSites, control.participantSites, 'Context changed current participant sites');
  const local = interpretation => interpretation.participantOptions.filter(option => field(option, 'source') === 'local');
  assert.deepEqual(control.participantOptions, local(control), 'No context admits no historical options');
  assert.deepEqual(local(result), local(control), 'Context changed local options');
  const localPreference = interpretation => interpretation.participantPreferences
    .filter(preference => ['local_context', 'linked_local_context'].includes(field(preference, 'tier')));
  assert.deepEqual(localPreference(result), localPreference(control), 'Context changed local preferences');
  verifyContext(result, input, priorFrames);
  assert.deepEqual({ input, priorFrames }, untouched, 'Native evaluation mutated fixture input');

  const group = result.circuit.get(field(result.outcome, 'goal_group'));
  const coordinated = result.roots.filter(root => field(root, 'coordination')).map(root => {
    const candidate = result.circuit.get(field(root, 'candidate'));
    return { coordination: field(root, 'coordination'), status: field(candidate, 'status'),
      activation: field(candidate, 'activation') };
  }).sort((a, b) => a.coordination.localeCompare(b.coordination));
  const siblingResponseConstraints = result.responseConstraints.length;
  const ownedResponseConstraints = result.ownedResponseConstraints.length;
  const responseConstraints = includeOwned ? siblingResponseConstraints + ownedResponseConstraints : siblingResponseConstraints;
  return {
    policy,
    status: audited.status,
    reason: audited.reason ?? null,
    ...(coordinated.length && { coordinated }),
    matrices: result.roots.filter(root => field(root, 'clause')).map(root => {
      const clause = field(root, 'clause');
      return { clause, form: field(result.circuit.get(clause), 'form') };
    }).sort((a, b) => a.clause.localeCompare(b.clause)),
    group: field(group, 'status') ?? null,
    unresolvedClauses: audited.unresolvedClauses,
    unattachedGroupClauses: audited.groupUnattached,
    participantSites: result.participantSites.length,
    localOptions: local(result).length,
    historicalOptions: result.participantOptions.length - local(result).length,
    informationDemands: result.informationDemands.length,
    responseConstraints,
    ...(includeOwned && { siblingResponseConstraints, ownedResponseConstraints }),
  };
}

export function replayFixture({ item, result }, { verifyBaseline = false, includeOwned = false } = {}) {
  const current = evaluateFixture(item, { includeOwned });
  if (verifyBaseline) {
    const { siblingResponseConstraints, ownedResponseConstraints, ...legacy } = current;
    assert.deepEqual({ ...legacy, responseConstraints: siblingResponseConstraints ?? current.responseConstraints }, result,
      'Current observations differ from the saved baseline');
  }
  return current;
}

function loadCapture(pool) {
  const bytes = readFileSync(new URL(pool + '-native-v2.json', cache));
  const capture = JSON.parse(bytes);
  assert.equal(capture.pool, pool);
  const items = captureFixtures(capture);
  const [cases, turns] = pools.get(pool);
  assert.deepEqual([capture.rows.length, items.length], [cases, turns], 'Incomplete capture coverage');
  assert.ok(capture.rows.every(row => row.frames.length === turns / cases), 'Unexpected official case turn count');
  return { items, provenance: { snapshot: digest(bytes), binding: capture.binding } };
}

function report(pool, entries, provenance, { partial = false, live = false } = {}) {
  assertShape(provenance, 'binding snapshot');
  assert.match(provenance.snapshot, sha, 'Invalid capture digest');
  checkBinding(provenance.binding);
  const counts = {
    cases: 0, turns: 0, withContext: 0, contextFrames: 0, missingSyntax: 0, noLicensedGoal: 0, goalHypotheses: 0,
    withGoals: 0, withoutGoals: 0, multiGoals: 0,
    roots: { imperative: 0, interrogative: 0 }, unresolvedGroups: 0, unresolvedClauses: 0, unattachedGroupClauses: 0,
    withParticipantSites: 0, participantSites: 0, withLocalOptions: 0, localOptions: 0,
    withHistoricalOptions: 0, historicalOptions: 0, informationDemands: 0, responseConstraints: 0,
    ...(live && { siblingResponseConstraints: 0, ownedResponseConstraints: 0 }),
  };
  const byCategory = new Map();
  const hash = createHash('sha256');
  const officialIds = new Set();
  const [expectedCases, expectedTurns] = pools.get(pool);
  let previousCase;
  for (const { filename, document, item, result } of entries) {
    if (item.ordinal !== previousCase?.ordinal) {
      if (partial) assert.ok(!previousCase || item.ordinal > previousCase.ordinal, 'Out-of-order sample case');
      else assert.equal(item.ordinal, counts.cases + 1, 'Missing or repeated official ordinal');
      assert.ok(!officialIds.has(item.id), 'Repeated official case ID');
      officialIds.add(item.id);
      previousCase = { ordinal: item.ordinal, id: item.id, category: item.category, turns: 0, prior: [] };
      counts.cases++;
      if (!byCategory.has(item.category)) byCategory.set(item.category, { cases: 0, turns: 0, missingSyntax: 0 });
      byCategory.get(item.category).cases++;
    }
    const category = byCategory.get(item.category);
    assert.equal(item.id, previousCase.id, 'Official case ID changed between turns');
    assert.equal(item.category, previousCase.category, 'Category changed between turns');
    assert.equal(item.current.position, ++previousCase.turns, 'Missing or repeated user turn');
    assert.ok(previousCase.turns <= expectedTurns / expectedCases, 'Unexpected official case turn count');
    assert.deepEqual(item.prior, previousCase.prior, 'Context differs from available prior requests');
    if (item.current.syntax.length) previousCase.prior.push(item.current);
    counts.turns++;
    counts.withContext += Number(item.prior.length > 0);
    counts.contextFrames += item.prior.length;
    counts.missingSyntax += Number(result.status === 'missing_syntax');
    counts.noLicensedGoal += Number(result.status === 'no_licensed_goal');
    counts.goalHypotheses += Number(result.status === 'goal_hypotheses');
    const compositeCount = result.coordinated?.length ?? 0;
    const rootCount = result.matrices.length + compositeCount;
    if (compositeCount) counts.roots.coordinated = (counts.roots.coordinated ?? 0) + compositeCount;
    counts.withGoals += Number(rootCount > 0);
    counts.withoutGoals += Number(rootCount === 0);
    counts.multiGoals += Number(rootCount > 1);
    counts.unresolvedGroups += Number(result.group === 'relationship_unresolved');
    counts.withParticipantSites += Number(result.participantSites > 0);
    counts.withLocalOptions += Number(result.localOptions > 0);
    counts.withHistoricalOptions += Number(result.historicalOptions > 0);
    for (const key of ['unresolvedClauses', 'unattachedGroupClauses', 'participantSites', 'localOptions', 'historicalOptions',
      'informationDemands', 'responseConstraints']) {
      counts[key] += result[key];
    }
    if (live) {
      counts.siblingResponseConstraints += result.siblingResponseConstraints;
      counts.ownedResponseConstraints += result.ownedResponseConstraints;
    }
    for (const { form } of result.matrices) counts.roots[form]++;
    category.turns++;
    category.missingSyntax += Number(result.status === 'missing_syntax');
    hash.update(filename).update('\0').update(document).update('\0');
  }
  if (!partial) assert.deepEqual([counts.cases, counts.turns], [expectedCases, expectedTurns], 'Incomplete fixture coverage');
  return { policy, pool, provenance, fixtureDigest: hash.digest('hex'), ...counts,
    byCategory: Object.fromEntries([...byCategory].sort(([a], [b]) => a.localeCompare(b))) };
}

function paths(pool) {
  return {
    fixtures: new URL(pool + '/cases/', import.meta.url),
    receipt: new URL(pool + '/receipt.json', import.meta.url),
  };
}

function writePool(pool, capture) {
  const entries = capture.items.map(item => {
    const filename = name(item);
    try {
      const result = evaluateFixture(item);
      return { item, filename, result, document: renderFixture(item, result) };
    } catch (error) {
      throw new Error(pool + '/' + filename + ': ' + error.message, { cause: error });
    }
  });
  const receipt = report(pool, entries, capture.provenance);
  const { fixtures, receipt: receiptFile } = paths(pool);
  mkdirSync(fixtures, { recursive: true });
  const planned = new Set(entries.map(({ filename }) => filename));
  assert.ok(readdirSync(fixtures).every(filename => planned.has(filename)), 'Fixture directory contains unrecognized files');
  for (const { filename, document } of entries) writeFileSync(new URL(filename, fixtures), document);
  writeFileSync(receiptFile, json(receipt) + '\n');
}

function verifyPool(pool, capture, { percent, seed, verifyBaseline }) {
  const { fixtures, receipt: receiptFile } = paths(pool);
  const saved = JSON.parse(readFileSync(receiptFile, 'utf8'));
  const filenames = readdirSync(fixtures).sort();
  const source = capture && new Map(capture.items.map(item => [name(item), item]));
  if (source) assert.deepEqual(filenames, [...source.keys()].sort(), 'Fixture inventory differs from capture');
  const entries = filenames.map(filename => {
    try {
      const document = readFileSync(new URL(filename, fixtures), 'utf8');
      const { item, result } = readFixture(pool, filename, document);
      if (source) assert.deepEqual(item, source.get(filename), 'Fixture input differs from native capture');
      return { filename, document, item, result };
    } catch (error) {
      throw new Error(pool + '/' + filename + ': ' + error.message, { cause: error });
    }
  });
  const provenance = capture?.provenance ?? saved.provenance;
  const actual = report(pool, entries, provenance);
  assert.deepEqual(actual, saved, 'Receipt differs from fixture inventory for ' + pool);
  const cases = new Map();
  for (const { item } of entries) {
    if (!cases.has(item.id)) cases.set(item.id, { id: item.id, category: item.category, turns: [] });
    cases.get(item.id).turns.push(item.current.position);
  }
  const partial = percent < 100;
  const sampled = partial ? new Set(sampleCases([...cases.values()], percent, seed).map(({ id }) => id)) : undefined;
  const selected = sampled ? entries.filter(({ item }) => sampled.has(item.id)) : entries;
  const evaluated = selected.map(entry => {
    try {
      return { ...entry, result: replayFixture(entry, { verifyBaseline, includeOwned: true }) };
    } catch (error) {
      throw new Error(pool + '/' + entry.filename + ': ' + error.message, { cause: error });
    }
  });
  return {
    ...report(pool, evaluated, provenance, { partial, live: true }),
    baselineVerified: verifyBaseline,
    ...(partial && { sample: { percent, seed, selection: 'category and single/multi-turn' } }),
  };
}

function main() {
  const { values } = parseArgs({ options: {
    pool: { type: 'string' }, write: { type: 'boolean' }, 'verify-source': { type: 'boolean' },
    'verify-baseline': { type: 'boolean' },
    percent: { type: 'string', default: '100' }, seed: { type: 'string' },
  } });
  assert.ok(!values.pool || pools.has(values.pool), 'Use --pool mtbench, ifeval, or arc');
  assert.ok(!(values.write && values['verify-source']), 'Choose --write or --verify-source');
  const percent = Number(values.percent);
  assert.ok(Number.isFinite(percent) && percent > 0 && percent <= 100, 'Use --percent in (0,100]');
  assert.ok(!values.write || percent === 100, 'Writing fixtures requires full evaluation');
  if (values.seed !== undefined) assert.ok(values.seed.trim().length, 'Use a nonempty sample seed');
  const seed = values.seed ?? (percent < 100 ? randomBytes(8).toString('hex') : undefined);
  const verifyBaseline = Boolean(values.write || values['verify-baseline']);
  const selected = values.pool ? [values.pool] : [...pools.keys()];
  const results = selected.map(pool => {
    const capture = values.write || values['verify-source'] ? loadCapture(pool) : undefined;
    if (values.write) writePool(pool, capture);
    return verifyPool(pool, capture, { percent, seed, verifyBaseline });
  });
  console.log(json(Object.fromEntries(results.map(({ pool, byCategory, provenance, ...result }) => [pool, result]))));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
