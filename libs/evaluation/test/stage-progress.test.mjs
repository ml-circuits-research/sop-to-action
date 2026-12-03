import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from '../../../eval/compare.mjs';
import { rescore } from '../../../eval/rescore.mjs';
import { recordedStageOrder, stageProgress } from '../../../eval/external/stage-progress.mjs';

test('recorded optional-output contracts preserve conditional stage emptiness and reject interruption', () => {
  const order = ['tool_execution', 'custom_verifier', 'realization'];
  const trace = (status = 'quiescent', optionalOutput = true) => [
    { name: order[0], status: 'quiescent', outputCount: 1 },
    { name: order[1], status, outputCount: 0, optionalOutput },
    { name: order[2], status: 'quiescent', outputCount: 1 },
  ];
  const report = stageProgress([{ transcript: [
    { stages: trace() }, { stages: trace('contract') }, { stages: trace('quiescent', false) },
  ] }], order);
  assert.equal(report.all.complete, 1);
  assert.deepEqual(report.all.firstStop, { 'custom_verifier/contract': 1, 'custom_verifier/empty': 1 });
  assert.equal(report.all.advisory.custom_verifier.empty, 2);
  assert.equal(report.all.advisory.custom_verifier.interrupted.contract, 1);
});

test('a rendered fallback cannot recover structural coverage after the first empty boundary', () => {
  const order = ['interpret', 'act', 'speak'];
  const trace = counts => counts.map((outputCount, i) => ({ name: order[i], status: 'quiescent', outputCount }));
  const result = stageProgress([
    { category: 'writing', transcript: [{ stages: trace([0, 0, 1]) }, { stages: trace([2, 1, 1]) }] },
    { category: 'math', transcript: [{ stages: trace([1]) }, { stages: trace([1, null, 1]) },
      { stages: [...trace([1]), { name: 'act', status: 'blocked', outputCount: 0 }] }] },
  ], order);
  assert.deepEqual(result.all.through, { interpret: 4, act: 1, speak: 1 });
  assert.deepEqual(result.all.firstStop, { 'interpret/empty': 1, 'act/unobserved': 2, 'act/blocked': 1 });
  assert.equal(result.all.complete, 1);
  assert.equal(result.byCategory.writing.turns, 2);
  assert.equal(result.byCategory.math.complete, 0);
});

test('advisory semantics reports empty and interrupted observations separately', () => {
  const order = ['syntax_to_semantics', 'syntax_to_plan', 'realization'];
  const semantic = (status, outputCount) => ({ name: order[0], status, outputCount });
  const later = [
    { name: order[1], status: 'quiescent', outputCount: 2 },
    { name: order[2], status: 'quiescent', outputCount: 1 },
  ];
  const report = stageProgress([{ category: 'fixture', transcript: [
    { stages: [semantic('quiescent', 0), ...later] },
    { stages: [semantic('quiescent', 1), ...later] },
    { stages: [semantic('blocked', 0)] },
    { stages: [] },
    { stages: [semantic('quiescent', 0), { ...later[0], outputCount: 0 }, later[1]] },
  ] }], order);
  assert.deepEqual(report.all.advisory.syntax_to_semantics, {
    nonempty: 1, empty: 2, unobserved: 1, interrupted: { blocked: 1 },
  });
  assert.deepEqual(report.all.through, { syntax_to_semantics: 1, syntax_to_plan: 2, realization: 2 });
  assert.deepEqual(report.all.firstStop, {
    'syntax_to_semantics/blocked': 1, 'syntax_to_semantics/unobserved': 1, 'syntax_to_plan/empty': 1,
  });
  assert.equal(report.all.complete, 2);
});

test('first-stop predecessors count each emitted type once and preserve inventory availability', () => {
  const order = ['syntax_to_semantics', 'syntax_to_plan', 'realization'];
  const semantic = (outputCount, outputTypes) => ({
    name: order[0], status: 'quiescent', outputCount, ...(outputTypes !== undefined && { outputTypes }),
  });
  const stop = { name: order[1], status: 'quiescent', outputCount: 0, outputTypes: [] };
  const report = stageProgress([{ category: 'fixture', transcript: [
    { stages: [semantic(3, ['sem.topic', 'sem.topic', 'sem.role']), stop] },
    { stages: [semantic(1, ['sem.topic']), stop] },
    { stages: [semantic(0, []), stop] },
    { stages: [semantic(0), stop] },
    { stages: [semantic(1, []), stop] },
    { stages: [semantic(0, ['sem.topic']), stop] },
    { stages: [semantic(1, ['sem.topic', 2]), stop] },
    { stages: [semantic(1, ['sem.topic', 'sem.role']), stop] },
    { stages: [{ name: order[0], status: 'blocked', outputCount: 0 }] },
  ] }], order);
  const preceding = {
    'syntax_to_plan/empty': {
      stage: 'syntax_to_semantics', nonempty: 2, empty: 1, unobserved: 5, noPredecessor: 0,
      types: { 'sem.topic': 2, 'sem.role': 1 },
    },
    'syntax_to_semantics/blocked': {
      stage: null, nonempty: 0, empty: 0, unobserved: 0, noPredecessor: 1, types: {},
    },
  };
  assert.deepEqual(report.all.firstStop, { 'syntax_to_plan/empty': 8, 'syntax_to_semantics/blocked': 1 });
  assert.deepEqual(report.all.firstStopPredecessor, preceding);
  assert.deepEqual(report.byCategory.fixture.firstStopPredecessor, preceding);
});

test('old reports retain their recorded stage evidence without a synthetic advisory boundary', () => {
  const legacy = ['syntax_to_plan', 'plan_refinement', 'plan_to_tool', 'tool_execution', 'result_to_reply', 'realization'];
  const stages = legacy.map((name) => ({ name, status: 'quiescent', outputCount: 1 }));
  const results = [{ transcript: [{ stages: stages.slice(0, 2) }, { stages }] }];
  assert.deepEqual(recordedStageOrder({ stageOrder: legacy, results }), legacy);
  assert.deepEqual(recordedStageOrder({ results }), legacy);
  const report = stageProgress(results, recordedStageOrder({ results }));
  assert.equal(report.all.complete, 1);
  assert.equal(report.all.advisory, undefined);
  assert.deepEqual(report.all.firstStop, { 'plan_to_tool/unobserved': 1 });
  assert.deepEqual(report.all.firstStopPredecessor['plan_to_tool/unobserved'], {
    stage: 'plan_refinement', nonempty: 0, empty: 0, unobserved: 1, noPredecessor: 0, types: {},
  });
  const missing = [{ transcript: [{ stages: [] }] }];
  assert.deepEqual(stageProgress(missing, recordedStageOrder({ results: missing })).all.firstStop,
    { 'stages/unobserved': 1 });
});

test('a delivered reply reaches structural completion when the session has no artifact to carry', () => {
  const order = ['realization', 'session_export'];
  const stages = order.map((name, index) => ({ name, status: 'quiescent', outputCount: 1 - index }));
  const report = stageProgress([{ transcript: [{ stages }] }], order);
  assert.equal(report.all.complete, 1);
  assert.deepEqual(report.all.firstStop, {});
  assert.equal(report.all.advisory.session_export.empty, 1);
});

test('rescoring and comparison preserve distinct recorded orders', () => {
  const beforeOrder = ['syntax_to_plan', 'realization'];
  const afterOrder = ['syntax_to_semantics', ...beforeOrder];
  const recording = (order) => ({
    pool: 'wildchat-1m',
    manifestDigest: 'fixture',
    sampleSeed: 'comparison-fixture',
    percent: 1,
    storage: 'memory',
    nlu: 'fixture',
    results: [{ id: 'fixture', category: 'test', transcript: [{
      n: 1, user: 'Hello.', assistant: 'Hello.', outcome: 'found', nlu: { status: 'ok', candidates: 1 }, errorIds: [],
      stages: order.map((name) => ({ name, status: 'quiescent', outputCount: name === 'syntax_to_semantics' ? 0 : 1 })),
    }] }],
  });
  const before = recording(beforeOrder);
  const after = { ...recording(afterOrder), stageOrder: afterOrder };
  assert.deepEqual(rescore(before).stageProgress.stageOrder, beforeOrder);
  const compared = compareRuns(before, after);
  assert.deepEqual(compared.changed, []);
  assert.deepEqual(compared.before.stageProgress.stageOrder, beforeOrder);
  assert.deepEqual(compared.after.stageProgress.stageOrder, afterOrder);
  assert.equal(compared.after.stageProgress.all.advisory.syntax_to_semantics.empty, 1);
  assert.equal(compared.after.stageProgress.all.complete, 1);
});
