import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trainSignatures } from '../eval/type-relation-support/signature.mjs';
import { calibrate, loadModePolicy, proposalRecord } from '../eval/relational-vsa/modes.mjs';

const peers = [
  { subject: 11, types: [1], predicates: [31], incoming: [96] },
  { subject: 12, types: [2], predicates: [41], incoming: [97] },
];

test('type ablation preserves directional roles and ranks only outgoing candidate predicates', () => {
  const defaultRank = trainSignatures(peers, 1);
  const untyped = { types: [], predicates: [], incoming: [96] };
  assert.deepEqual(defaultRank(untyped, 2), []);
  const rank = trainSignatures(peers.map(peer => ({ ...peer, types: [] })), 1,
    { requireKnownType: false, support: true });
  const [proposal] = rank(untyped, 2);
  assert.equal(proposal.predicate, 31);
  assert.equal(proposal.exemplar, 11);
  assert.equal(proposal.trainingCount, 1);
  assert.ok(proposal.score > 0.9999);
  assert.ok(!rank(untyped, 2).some(row => row.predicate === 96));
  assert.ok(rank({ ...untyped, predicates: [96], incoming: [] }, 2)
    .every(row => row.predicate !== 31 || row.score < proposal.score));
  assert.ok(rank({ ...untyped, predicates: [31] }, 2).every(row => row.predicate !== 31));
});

test('SOP precision budgets calibrate thresholds independently and cannot split score ties', () => {
  const row = (score, target, predicate) => ({ target, ranked: [{ score, predicate }] });
  const records = [row(0.9, 1, 1), row(0.7, 2, 1), row(0.7, 1, 1), row(0.5, 2, 1)];
  const policy = loadModePolicy();
  const [strict, exploratory] = policy.modes;
  assert.deepEqual(calibrate(records, strict, 2), { threshold: null, emitted: 0, unverified: 0 });
  assert.deepEqual(calibrate(records, exploratory, 2), { threshold: 0.5, emitted: 4, unverified: 2 });
  assert.deepEqual(calibrate(records, { ...strict, maximumUnverified: 1 / 3 }, 2),
    { threshold: 0.7, emitted: 3, unverified: 1 });
});

test('strict and exploratory outputs retain source-local provenance with no fact authority or object', () => {
  const policy = loadModePolicy();
  const source = { name: 'fixture', packSha256: 'pack', releaseSha256: 'release', policy: 'fixture_scope' };
  const edge = { id: 'edge', source: 'fixture', sourceId: 'fixture:edge', subject: 'peer', predicate: 'rel', object: 'other' };
  const candidate = { predicate: 'rel', trainingCount: 1 };
  for (const mode of policy.modes) {
    const result = proposalRecord(mode, source, 'anchor', candidate, { training: edge, context: [edge] });
    assert.equal(result.use, mode.use);
    assert.equal(result.assertion, false);
    assert.equal(result.releaseSha256, 'release');
    assert.equal(result.trainingWitness.sourceId, 'fixture:edge');
    assert.equal(result.direction, 'outgoing');
    assert.ok(!Object.hasOwn(result, 'object'));
    assert.throws(() => proposalRecord(mode, source, 'anchor', candidate, { training: { ...edge, source: 'foreign' }, context: [] }));
  }
});
