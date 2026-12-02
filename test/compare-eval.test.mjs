import assert from 'node:assert/strict';
import test from 'node:test';
import { compareRuns } from '../eval/compare.mjs';

const before = {
  pool: 'wildbench-100', manifestDigest: 'fixture', sampleSeed: 'compare',
  percent: 1, storage: 'memory', nlu: 'frozen',
  results: [{ id: 'a', transcript: [{ n: 1, user: 'rate of change [1, 3, 5]',
    assistant: 'I could not form a plan.', outcome: 'unsupported', nlu: { status: 'ok' }, stages: [], errorIds: [] }] }],
};

test('paired evaluation recomputes both verdicts against identical user turns', () => {
  const after = structuredClone(before);
  Object.assign(after.results[0].transcript[0], { assistant: 'The differences are 2, 2.', outcome: 'sequence_difference' });
  const diff = compareRuns(before, after);
  assert.equal(diff.transitions['false -> true'], 1);
  assert.equal(diff.before.measuredTurns, 1);
  assert.equal(diff.changed[0].case, 'a');
  after.results[0].transcript[0].user += ' More.';
  assert.throws(() => compareRuns(before, after), /Mismatched turn/);
  assert.throws(() => compareRuns(before, { ...before, sampleSeed: 'other' }), /sampleSeed/);
});
