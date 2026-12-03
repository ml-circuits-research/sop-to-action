import assert from 'node:assert/strict';
import test from 'node:test';
import { loadStageCases } from '../markdown.mjs';
import { runStageCorpus, summarizeTiming } from '../run.mjs';

test('phase totals and warm nearest-rank percentiles have separate denominators', () => {
  const cold = {
    stage: 'planner',
    timing: { cacheHit: false, compiledContext: true, compileMs: 40, prepareMs: 3, transformMs: 98, checkMs: 6 },
  };
  const warm = Array.from({ length: 20 }, (_, i) => ({
    stage: 'planner', timing: { cacheHit: true, transformMs: 19 - i },
  }));
  const rejected = { stage: 'planner', timing: { cacheHit: true, prepareMs: 2 } };
  const failedCompile = { stage: 'early', timing: { cacheHit: false, compileMs: 5 } };
  const result = summarizeTiming([cold, ...warm, rejected, failedCompile, { stage: 'unmeasured' }]);
  assert.deepEqual({
    compiledContexts: result.compiledContexts, cacheHits: result.cacheHits,
    compileMs: result.compileMs, prepareMs: result.prepareMs, transformMs: result.transformMs, checkMs: result.checkMs,
  }, { compiledContexts: 1, cacheHits: 21, compileMs: 45, prepareMs: 5, transformMs: 288, checkMs: 6 });
  const [planner, early] = result.stages;
  assert.equal(planner.transforms, 21);
  assert.equal(planner.warmTransforms, 20);
  assert.equal(planner.warmP50Ms, 9);
  assert.equal(planner.warmP95Ms, 18);
  assert.equal(early.compiledContexts, 0);
  assert.equal(early.warmTransforms, 0);
  assert.equal(early.warmP50Ms, null);
  assert.equal(early.warmP95Ms, null);
});

test('optional runner timings reuse a compiled context without changing the case receipt', () => {
  const fixture = loadStageCases().find(({ id }) => id === 'realization/render-unsupported/greenhouse');
  const { cases: [plain] } = runStageCorpus([fixture]);
  const report = runStageCorpus([fixture, fixture], { measureTiming: true });
  const [{ timing: cold, ...first }, { timing: warm, ...second }] = report.cases;
  assert.deepEqual(first, plain);
  assert.deepEqual(second, plain);
  assert.equal(report.timing.compiledContexts, 1);
  assert.equal(report.timing.stages[0].warmTransforms, 1);
  assert.equal(cold.compiledContext, true);
  assert.equal(cold.cacheHit, false);
  assert.equal(warm.compiledContext, false);
  assert.equal(warm.cacheHit, true);
  assert.equal(warm.compileMs, undefined);
  for (const duration of [cold.compileMs, cold.prepareMs, cold.transformMs, cold.checkMs,
    warm.prepareMs, warm.transformMs, warm.checkMs]) {
    assert.ok(Number.isFinite(duration) && duration >= 0);
  }
});
