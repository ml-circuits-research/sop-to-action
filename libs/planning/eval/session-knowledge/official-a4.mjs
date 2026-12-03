import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { attrFirst as field } from '../../../kernel/src/sop.mjs';
import { projectNativeRelationEvidence } from '../../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../src/index.mjs';
import { perPool, pools, readCases } from '../goal-continuity/fixtures.mjs';
import { readSource, sourceIdentity } from '../goal-continuity/source.mjs';
import { verifyContinuity } from '../goal-continuity/oracle.mjs';
import { verifyRefinement } from '../plan-refinement/oracle.mjs';
import { openPinnedStore, sqliteDigest } from '../plan-refinement/sqlite-controls.mjs';

const a3Receipt = JSON.parse(readFileSync(new URL('../goal-continuity/receipt.json', import.meta.url)));
const cases = readCases();
const fixtureHash = createHash('sha256');
const nativeHash = createHash('sha256');
assert.equal(cases.length, 108);

function countBy(values, slot) {
  const counts = {};
  for (const wire of values) {
    const value = field(wire, slot);
    assert.ok(value, 'Missing metric slot ' + slot);
    counts[value] = (counts[value] ?? 0) + 1;
  }
  return counts;
}

function merge(target, source) {
  for (const [key, count] of Object.entries(source)) target[key] = (target[key] ?? 0) + count;
}

function totals() {
  return {
    turns: 0, turnsWithPriorNative: 0, priorNativeFrames: 0, a2Outcomes: {}, a4Outcomes: {},
    relationScopes: 0, relationRequests: 0, requestsByOrigin: {},
    labelLookups: 0, edgeLookups: 0, turnsWithStoreCalls: 0, turnsWithoutStoreCalls: 0,
    relationReceipts: 0, receiptsByStatus: {
      supported: 0, unmatched_label: 0, ambiguous_label: 0, no_edge: 0,
      budget_exceeded: 0, invalid_evidence: 0, unavailable: 0,
    },
    completedMisses: 0, assessmentsByStatus: { supported: 0, tied: 0, open: 0 }, openAssessmentsWithoutRequests: 0,
    relationEvidence: 0, obligations: 0, refined: 0, pending: 0, obligationsByKind: {},
    provisionalSubgoals: 0, declarativeReadSteps: 0, observedEdgeJoins: 0,
    blockers: 0, blockersByReason: {}, pendingPrimaryReasons: {},
  };
}

function nativeInput({ current, prior, pool, id }) {
  const addresses = new Set(current.syntax.map(wire => wire.id));
  let key = 'official.current';
  while (addresses.has(key)) key += '.next';
  const frames = prior.map(({ position, speaker, syntax }) => ({
    id: pool + '/' + id + '/m' + position, position, speaker, syntax,
  }));
  const turn = { id: key, type: 'dialogue.current', attrs: {
    speaker: [current.speaker], position: [String(current.position)],
  } };
  return { wires: [...current.syntax, turn], frames };
}

function a4State(a3, a4) {
  return a3.obligations.map(obligation => {
    const refinement = a4.refinements.find(wire => field(wire, 'obligation') === obligation.id);
    const blockers = a4.circuit.byType('plan.refinement_blocker')
      .filter(wire => field(wire, 'obligation') === obligation.id);
    return {
      goal: field(obligation, 'goal'), kind: field(obligation, 'refinement'),
      status: field(refinement, 'status'), method: field(refinement, 'method') ?? null,
      primaryReason: field(refinement, 'reason') ?? null, blockers: countBy(blockers, 'reason'),
    };
  }).sort((left, right) => left.goal.localeCompare(right.goal));
}

function replay({ wires, frames }, store) {
  const before = structuredClone({ wires, frames });
  const calls = { labelLookups: 0, edgeLookups: 0 };
  const knowledgeStore = store && {
    graphAvailable: store.graphAvailable,
    resolve(...args) {
      calls.labelLookups++;
      return store.resolve(...args);
    },
    neighbors(...args) {
      calls.edgeLookups++;
      return store.neighbors(...args);
    },
  };
  const a2 = projectNativeRelationEvidence(wires, { priorFrames: frames, knowledgeStore });
  const a2Input = structuredClone(a2.circuit.wires);
  const a3 = preserveSemanticGoals(a2.circuit);
  verifyContinuity(a2Input, a3);
  assert.deepEqual(a2.circuit.wires, a2Input, 'A3 modified native semantic evidence');
  const a3Input = structuredClone(a3.circuit.wires);
  const a4 = refinePlanningGoals(a3.circuit);
  const result = verifyRefinement(a3Input, a4);
  assert.deepEqual(a3.circuit.wires, a3Input, 'A4 modified planning input');
  assert.deepEqual({ wires, frames }, before, 'The public chain modified frozen fixture input');

  const requests = a2.circuit.byType('sem.native_relation_request');
  const receipts = a2.circuit.byType('sem.native_relation_receipt');
  assert.equal(calls.labelLookups, requests.length, 'One real-store label lookup per native request');
  assert.ok(calls.edgeLookups <= calls.labelLookups, 'Edge lookup without a resolved label');
  assert.equal(receipts.length, requests.length, 'Every native request needs one retrieval outcome');
  assert.deepEqual(new Set(receipts.map(wire => field(wire, 'request'))), new Set(requests.map(wire => wire.id)));
  return { a2, a3, a4, result, calls, states: a4State(a3, a4) };
}

function add(summary, { a2, a4, result, calls, states }, earlierFrames) {
  summary.turns++;
  summary.turnsWithPriorNative += Number(earlierFrames.length > 0);
  summary.priorNativeFrames += earlierFrames.length;
  merge(summary.a2Outcomes, { [a2.status]: 1 });
  merge(summary.a4Outcomes, { [a4.status]: 1 });
  const scopes = a2.circuit.byType('sem.native_relation_scope');
  const requests = a2.circuit.byType('sem.native_relation_request');
  const receipts = a2.circuit.byType('sem.native_relation_receipt');
  const assessments = a2.circuit.byType('sem.native_relation_assessment');
  const evidence = a2.circuit.byType('sem.native_relation_evidence');
  const blockers = a4.circuit.byType('plan.refinement_blocker');
  const requestedScopes = new Set(requests.map(wire => field(wire, 'scope')));
  summary.relationScopes += scopes.length;
  summary.relationRequests += requests.length;
  summary.relationReceipts += receipts.length;
  summary.relationEvidence += evidence.length;
  summary.labelLookups += calls.labelLookups;
  summary.edgeLookups += calls.edgeLookups;
  summary.turnsWithStoreCalls += Number(calls.labelLookups > 0);
  summary.turnsWithoutStoreCalls += Number(calls.labelLookups === 0);
  summary.completedMisses += receipts.filter(wire => ['unmatched_label', 'no_edge'].includes(field(wire, 'status'))).length;
  summary.openAssessmentsWithoutRequests += assessments.filter(wire =>
    field(wire, 'status') === 'open' && !requestedScopes.has(field(wire, 'scope'))).length;
  merge(summary.requestsByOrigin, countBy(requests, 'origin'));
  merge(summary.receiptsByStatus, countBy(receipts, 'status'));
  merge(summary.assessmentsByStatus, countBy(assessments, 'status'));
  for (const key of ['obligations', 'refined', 'pending', 'blockers']) summary[key] += result[key];
  summary.provisionalSubgoals += result.subgoals;
  summary.declarativeReadSteps += result.steps;
  summary.observedEdgeJoins += result.edgeJoins;
  merge(summary.blockersByReason, countBy(blockers, 'reason'));
  merge(summary.pendingPrimaryReasons, result.reasons);
  for (const state of states) {
    const kind = summary.obligationsByKind[state.kind] ??= { total: 0, refined: 0, pending: 0 };
    kind.total++;
    kind[state.status]++;
  }
}

const withoutGraph = totals();
const withSqlite = totals();
const byPool = Object.fromEntries(pools.map(pool => [pool, { withoutGraph: totals(), withSqlite: totals() }]));
const changedTurns = [];
const strategies = new Set();
const native = cases.map(({ item: identity, filename, document }) => {
  fixtureHash.update(filename).update('\0').update(document).update('\0');
  const item = readSource(identity.pool, identity.filename);
  assert.deepEqual(sourceIdentity(item, identity.filename), identity, 'Frozen native source identity changed');
  nativeHash.update(filename).update('\0').update(identity.sourceDigest).update('\0');
  return { filename, pool: identity.pool, input: nativeInput(item) };
});
const a3FixtureSha256 = fixtureHash.digest('hex');
assert.equal(a3FixtureSha256, a3Receipt.fixtureDigest, 'A3 cohort fixture inventory differs from its receipt');
for (const pool of pools) assert.equal(native.filter(item => item.pool === pool).length, perPool);

function measureTurn({ filename, pool, input }, arm, store) {
  try {
    const measured = replay(input, store);
    for (const bucket of [arm === 'withoutGraph' ? withoutGraph : withSqlite, byPool[pool][arm]]) {
      add(bucket, measured, input.frames);
    }
    const { a2, a3, a4, states } = measured;
    strategies.add(a2.strategy);
    return { strategy: a2.strategy, semantic: a2.circuit.wires, obligations: a3.obligations,
      refinement: a4.status, states, steps: a4.steps };
  } catch (error) {
    throw new Error(filename + ' (' + arm + '): ' + error.message, { cause: error });
  }
}

const baseline = native.map(row => measureTurn(row, 'withoutGraph'));
const store = await openPinnedStore();
try {
  assert.equal(store.graphAvailable, true, 'Pinned browser SQLite graph is available to the public A2 entry');
  for (const [index, row] of native.entries()) {
    const prior = baseline[index];
    const sqlite = measureTurn(row, 'withSqlite', store);
    assert.equal(prior.strategy, sqlite.strategy, 'Arms must use the same A2 strategy');
    const changes = {
      a2Circuit: !isDeepStrictEqual(prior.semantic, sqlite.semantic),
      a3Obligations: !isDeepStrictEqual(prior.obligations, sqlite.obligations),
      a4Refinement: prior.refinement !== sqlite.refinement || !isDeepStrictEqual(prior.states, sqlite.states),
      a4ReadSteps: !isDeepStrictEqual(prior.steps, sqlite.steps),
    };
    if (Object.values(changes).some(Boolean)) changedTurns.push({ filename: row.filename, ...changes });
  }
} finally {
  store.close();
}
assert.equal(strategies.size, 1);
console.log(JSON.stringify({
  cohort: {
    a3FixtureSha256,
    selectedNativeSha256: nativeHash.digest('hex'),
    turns: native.length,
    prior: 'available captured native user frames from each official fixture',
  },
  sqlite: {
    packSha256: sqliteDigest, graphAvailable: true, mode: 'read-only',
    retrieval: withSqlite.relationRequests ? 'requested' : 'not_requested',
  },
  a2Strategy: [...strategies][0],
  withoutGraph,
  withSqlite,
  changedTurns,
  byPool,
}, null, 2));
