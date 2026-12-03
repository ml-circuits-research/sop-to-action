import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { attrFirst as field, attrValues, formatSop, parseSop, readVal } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { resolvePinnedBrowserPack } from '../../../knowledge/src/pinned-browser-pack.mjs';
import { projectNativeRelationEvidence, projectNativeSemanticTurn } from '../../src/index.mjs';
import { officialNativeCases } from '../native-event-frames/source.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { verifyContext } from './audit.mjs';

const { values } = parseArgs({ options: {
  timings: { type: 'boolean' }, 'pack-directory': { type: 'string' }, 'pack-sha256': { type: 'string' },
} });
const packSha256 = values['pack-sha256'] ?? '857177c04dfcb13c54c1696679ebf5cf8f66ced990bb748ce96f6722d2b54755';
const directory = values['pack-directory'] && pathToFileURL(resolve(values['pack-directory']) + sep);
const pack = await resolvePinnedBrowserPack(packSha256, directory ? { directory } : undefined);
const store = openKnowledgeStore({ path: pack });
const options = { knowledgeStore: store };
const knowledge = new URL('../../../../knowledge/', import.meta.url);
const windowSource = readFileSync(new URL('preferences/defaults/semantic-context-window.sop', knowledge));
const recordBudget = readFileSync(new URL('stages/native-record-evidence/budget.sop', knowledge));
const policySha256 = {
  contextWindow: createHash('sha256').update(windowSource).digest('hex'),
  recordBudget: createHash('sha256').update(recordBudget).digest('hex'),
};
const [windowPolicy] = parseSop(windowSource.toString('utf8'));
const window = Number(field(windowPolicy, 'frames'));
assert.ok(Number.isSafeInteger(window) && window >= 0);
const officials = officialNativeCases();
const natural = loadNativeDialogues();
const counts = () => ({
  turns: 0, compared: 0, baselineRoots: 0, compositeRoots: 0, equalRootTurns: 0, changedRootTurns: 0, preservedBaselineWireTurns: 0,
  frames: 0, framesByKind: {}, roles: 0, rolesByStatus: {}, ports: 0, rolePreferences: 0,
  recordScopes: 0, recordRequests: 0, recordReceiptsByStatus: {}, records: 0, recordEvidence: 0,
  goalsWithNewEvidence: 0, membershipChecks: 0, membershipFailures: 0, errors: 0,
});
const panels = { official: counts(), natural: counts() };
const byPool = {};
const timingMs = { baseline: 0, composition: 0 };
const errors = [];
const digest = createHash('sha256');

function bump(histogram, value) {
  histogram[value] = (histogram[value] ?? 0) + 1;
}

function inspectMembership(result) {
  const { circuit, roots, goalCircuits } = result;
  const expected = new Map(roots.map(root => [root.id, []]));
  const rootFor = (row, links) => links.reduce((wire, key) => circuit.get(field(wire, key)), row);
  function checked(rows, links) {
    for (const row of rows) {
      const root = rootFor(row, links);
      assert.ok(expected.has(root?.id), `Unowned ${row.type}`);
      expected.get(root.id).push(row);
    }
  }
  checked(result.eventFrames, ['goal']);
  checked(result.eventRoles, ['event', 'goal']);
  checked(result.eventPorts, ['event', 'goal']);
  checked(result.rolePreferences, ['event', 'goal']);
  checked(result.recordScopes, ['goal']);
  checked(result.recordRequests, ['scope', 'goal']);
  checked(result.recordReceipts, ['request', 'scope', 'goal']);
  checked(result.recordEvidence, ['request', 'scope', 'goal']);
  const evidenceRecords = new Set(result.recordEvidence.map(row => field(row, 'record')));
  const receiptRecords = new Set(result.recordReceipts.flatMap(row => attrValues(row, 'record')));
  assert.deepEqual(evidenceRecords, receiptRecords, 'Record evidence and receipt inventories differ');
  assert.deepEqual(new Set(result.records.map(row => row.id)), receiptRecords, 'An attached record lacks a scoped receipt');
  assert.equal(goalCircuits.length, roots.length);
  const newIds = new Set([...expected.values()].flat().map(row => row.id));
  const seen = new Set();
  for (const slice of goalCircuits) {
    const local = slice.byType('sem.request_goal');
    assert.equal(local.length, 1, 'A slice must have one goal');
    const root = local[0];
    assert.ok(expected.has(root.id) && !seen.has(root.id), 'Unexpected or repeated slice root');
    seen.add(root.id);
    assert.deepEqual(slice.wires.filter(wire => newIds.has(wire.id)).map(wire => wire.id).sort(),
      expected.get(root.id).map(wire => wire.id).sort(), 'Missing or borrowed scoped evidence');
    for (const row of expected.get(root.id)) {
      for (const tokens of Object.values(row.attrs)) {
        for (const token of tokens) {
          const { kind, v } = readVal(token);
          if (kind === 'ref') assert.deepEqual(slice.get(v), circuit.get(v), 'Missing supporting wire');
        }
      }
    }
  }
  return { covered: [...expected.values()].filter(rows => rows.length).length, verified: newIds.size };
}

function run(panel, pool, id, syntax, position, speaker, priorFrames) {
  const tallies = [panels[panel], byPool[panel + '/' + pool] ??= counts()];
  for (const row of tallies) row.turns++;
  let currentId = 'semantic_eval.current';
  while (syntax.some(wire => wire.id === currentId)) currentId += '.next';
  const input = [...syntax, { id: currentId, type: 'dialogue.current', attrs: { speaker: [speaker], position: [String(position)] } }];
  const before = structuredClone(input);
  let phase = 'baseline';
  try {
    let t = performance.now();
    const baseline = projectNativeRelationEvidence(input, { ...options, priorFrames });
    timingMs.baseline += performance.now() - t;
    phase = 'composition';
    t = performance.now();
    const result = projectNativeSemanticTurn(input, { ...options, priorFrames });
    timingMs.composition += performance.now() - t;
    const sameRoots = isDeepStrictEqual(baseline.roots, result.roots);
    const preserved = baseline.circuit.wires.every(wire => isDeepStrictEqual(wire, result.circuit.get(wire.id)));
    for (const row of tallies) {
      row.compared++;
      row.baselineRoots += baseline.roots.length;
      row.compositeRoots += result.roots.length;
      row.equalRootTurns += Number(sameRoots);
      row.changedRootTurns += Number(!sameRoots);
      row.preservedBaselineWireTurns += Number(preserved);
      row.frames += result.eventFrames.length;
      row.roles += result.eventRoles.length;
      row.ports += result.eventPorts.length;
      row.rolePreferences += result.rolePreferences.length;
      row.recordScopes += result.recordScopes.length;
      row.recordRequests += result.recordRequests.length;
      row.records += result.records.length;
      row.recordEvidence += result.recordEvidence.length;
      for (const frame of result.eventFrames) bump(row.framesByKind, field(frame, 'form'));
      for (const role of result.eventRoles) bump(row.rolesByStatus, field(role, 'status'));
      for (const receipt of result.recordReceipts) bump(row.recordReceiptsByStatus, field(receipt, 'status'));
    }
    phase = 'preservation';
    assert.deepEqual(input, before, 'A2 mutated input');
    assert.ok(sameRoots && preserved, 'Composed A2 changed earlier relation evidence or roots');
    assert.deepEqual(baseline.outcome, result.outcome);
    phase = 'membership';
    const membership = inspectMembership(result);
    for (const row of tallies) {
      row.goalsWithNewEvidence += membership.covered;
      row.membershipChecks += membership.verified;
    }
    phase = 'context';
    verifyContext(result, input, priorFrames);
    digest.update(id).update('\0').update(formatSop(result.circuit.wires)).update('\0');
  } catch (error) {
    for (const row of tallies) {
      row.errors++;
      if (phase === 'membership') row.membershipFailures++;
    }
    errors.push({ panel, id, phase, message: error.message });
    if (errors.length <= 5) console.error(`${id} [${phase}]: ${error.message}`);
  }
}

try {
  for (const { pool, item } of officials.fixtures) {
    const { position, syntax, speaker } = item.current;
    const id = pool + '/' + item.id;
    const prior = item.prior.slice(Math.max(0, item.prior.length - window))
      .map(frame => ({ ...frame, id: id + '/m' + frame.position }));
    run('official', pool, id, syntax, position, speaker, prior);
  }
  for (const { key, pool, rows } of natural.conversations) {
    const previous = [];
    for (const { position, parse } of rows) {
      const id = key + '/m' + position;
      const syntax = parseSop(parse.sop ?? '');
      run('natural', pool, id, syntax, position, 'user', previous.slice(Math.max(0, previous.length - window)));
      previous.push({ id, position, speaker: 'user', syntax });
    }
  }
} finally {
  store.close();
}
assert.equal(panels.official.turns, 480);
assert.equal(panels.natural.turns, 1358);
console.log(JSON.stringify({ packSha256, window, policySha256, sources: { official: officials.source, natural: natural.provenance.sha256 },
  projectionSha256: digest.digest('hex'), panels, byPool, errors,
  ...(values.timings ? { timingMs: Object.fromEntries(Object.entries(timingMs).map(([key, value]) => [key, Math.round(value)])) } : {}),
}, null, 2));
if (errors.length) process.exitCode = 1;
