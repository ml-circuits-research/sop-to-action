import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { inspectReview, packetStatus } from './gate-review.mjs';

const saved = {
  stage: 'syntax_to_semantics',
  cases: Array.from({ length: 8 }, (_, index) => ({
    caseId: String(index), catalogHash: 'old', circuitHash: 'circuit-' + index,
    context: 'context', request: 'request', output: 'output',
  })),
};

test('distinguishes a catalog-only change from changed circuit material', () => {
  const actual = structuredClone(saved);
  assert.equal(packetStatus(actual, saved), 'current');
  actual.cases[0].catalogHash = 'new';
  assert.equal(packetStatus(actual, saved), 'stale-catalog');
  for (const slot of ['context', 'request', 'output', 'circuitHash']) {
    const different = structuredClone(actual);
    different.cases[0][slot] += ' changed';
    assert.equal(packetStatus(different, saved), 'stale-packet');
  }
});

test('review hash uses raw archived bytes and validates all dispositions', () => {
  const raw = Buffer.from(JSON.stringify(saved, null, 2) + '\n');
  const packetSha256 = createHash('sha256').update(raw).digest('hex');
  const review = { packetSha256, stage: saved.stage, judgments: saved.cases.map(({ caseId }, index) =>
    ({ caseId, judgment: ['approve', 'reject', 'uncertain'][index % 3] })) };
  assert.equal(inspectReview(saved, raw).status, 'missing');
  const valid = inspectReview(saved, raw, review);
  assert.equal(valid.status, 'valid');
  assert.deepEqual(valid.byDisposition.uncertain, ['2', '5']);
  assert.equal(inspectReview(saved, Buffer.from(JSON.stringify(saved)), review).status, 'invalid');
  const forged = structuredClone(review);
  forged.judgments[7].caseId = 'foreign';
  assert.equal(inspectReview(saved, raw, forged).status, 'invalid');
  forged.judgments[7].caseId = '0';
  assert.equal(inspectReview(saved, raw, forged).status, 'invalid');
});
