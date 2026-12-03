import assert from 'node:assert/strict';
import test from 'node:test';
import { readPool, sampleCases } from '../../../eval/external/sample.mjs';

test('a reproducible sample follows the category and dialogue-length mix', () => {
  const cases = Array.from({length: 200}, (_, i) => ({
    id: String(i), category: i % 2 ? 'writing' : 'math', turns: i % 4 < 2 ? ['first'] : ['first','second'],
  }));
  const sample = sampleCases(cases, 10, 'trial-1');
  assert.equal(new Set(sample.map(c => c.id)).size, 20);
  assert.equal(sample.filter(c => c.category === 'writing').length, 10);
  assert.equal(sample.filter(c => c.turns.length === 2).length, 10);
  assert.deepEqual(sampleCases(cases.toReversed(), 10, 'trial-1'), sample);
  assert.notDeepEqual(sampleCases(cases, 10, 'trial-2'), sample);
  assert.throws(() => sampleCases(cases, 0, 'x'));
  assert.throws(() => sampleCases(cases, 101, 'x'));
});

test('shipped external pools contain unique attributable conversations and support offline sampling', () => {
  const wildchat = readPool('wildchat-1m');
  const wildbench = readPool('wildbench-100');
  assert.equal(wildchat.cases.length, 20000);
  assert.equal(wildbench.cases.length, 100);
  assert.equal(sampleCases(wildchat.cases, 1, 'release').length, 200);
  assert.ok(wildbench.cases.every(c => c.rubric?.length));
});
