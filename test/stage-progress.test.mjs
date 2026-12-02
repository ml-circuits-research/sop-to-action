import test from 'node:test';
import assert from 'node:assert/strict';
import { stageProgress } from '../eval/external/stage-progress.mjs';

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
