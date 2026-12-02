import assert from 'node:assert/strict';
import test from 'node:test';
import { readVal, writeVal } from '../../../src/core/sop.mjs';
import { continuity, run, validator } from './run.mjs';
import { inspectProbe, probeInput } from './probe.mjs';

test('frozen factual observations trade one weak binding for removal of three false merges', async () => {
  const report = await run();
  assert.equal(report.rows.length, 13);
  assert.deepEqual(report.baseline, { correct_identity: 6, unresolved: 2, control_abstention: 2, false_merge: 3 });
  assert.deepEqual(report.candidate, { correct_identity: 5, unresolved: 4, control_abstention: 4 });
  const reset = report.rows.find(row => row.id === 'intervening-topic-reset');
  assert.equal(reset.baselineVerdict, 'false_merge');
  assert.equal(reset.candidate.status, 'abstain');
  const ambiguous = report.rows.filter(row => row.expected === 'ambiguous');
  assert.ok(ambiguous.every(row => row.candidateVerdict === 'unresolved'));
});

test('crossed context and missing prior source cannot license identity even with the runtime decision intact', async () => {
  const crossed = await run({ transform(wires) {
    return wires.map(wire => wire.type === 'sem.reference'
      ? { ...wire, attrs: { ...wire.attrs, context: ['$t1.turn.context'] } } : wire);
  } });
  assert.equal(crossed.candidate.correct_identity ?? 0, 0);
  assert.equal(crossed.candidate.false_merge ?? 0, 0);

  const missing = await run({ transform: wires => wires.filter(wire => wire.type !== 'kb.record') });
  assert.equal(missing.candidate.correct_identity ?? 0, 0);
  assert.equal(missing.candidate.false_merge ?? 0, 0);
});

test('coherent updates are invariant to id renaming and input order, with ambiguity preserved', () => {
  const original = probeInput();
  const names = new Map(original.map(({ id }, index) => [id, 'renamed.' + (original.length - index)]));
  const renamed = [...original].reverse().map(wire => ({
    id: names.get(wire.id), type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).map(([name, values]) => [name, values.map(value => {
      const token = readVal(value);
      return token.kind === 'ref' ? writeVal(names.get(token.v), 'ref') : value;
    })])),
  }));

  const result = inspectProbe(original);
  assert.deepEqual(inspectProbe(renamed), result);
  assert.deepEqual(result.partitions, [[1, 3, 4], [2]]);
  assert.deepEqual(result.observed[4].chain, [1, 3, 4]);
  assert.deepEqual(result.observed[5].candidate, ['ambiguous', 1, 2]);
  assert.deepEqual(result.observed[6].candidate, ['abstain']);
  for (const row of Object.values(result.observed)) {
    assert.deepEqual(row.candidate, row.expected);
    assert.notDeepEqual(row.baseline, row.expected);
  }
});

test('a transition needs actual proof and its output cannot omit or mispoint provenance', () => {
  const inputs = probeInput();
  const missing = inspectProbe(inputs.filter(wire => wire.id !== 'update.attestation'));
  assert.deepEqual(missing.observed[3].candidate, ['abstain']);
  assert.deepEqual(missing.observed[4].candidate, ['abstain']);

  const { wires } = continuity(inputs);
  const transition = wires.find(wire => wire.type === 'continuity.transition');
  const malformed = structuredClone(transition);
  delete malformed.attrs.proof;
  assert.ok(validator.validate([malformed], { referenceWires: wires }).violations
    .some(violation => violation.key === 'proof' && violation.kind === 'open-key'));
  malformed.attrs.proof = ['$first'];
  assert.ok(validator.validate([malformed], { referenceWires: wires }).violations
    .some(violation => violation.key === 'proof' && violation.kind === 'domain'));
});
