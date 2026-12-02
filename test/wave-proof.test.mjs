import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { executeWaves } from '../src/core/wave-executor.mjs';
import { auditWaveExecution } from '../src/core/wave-proof.mjs';

const one = (text) => parseSop(text)[0];

const primitives = new Map([
  ['exec.copy', {
    execute(inputs, node) {
      return { add: [one(`@${attrFirst(node, 'output')} text.artifact kind=result text=${JSON.stringify(attrFirst(inputs[0], 'text'))}`)] };
    },
  }],
  ['exec.deliver', {
    execute(inputs) {
      const artifact = inputs[0];
      return { add: parseSop(`
@delivered.chat chat.reply text=${JSON.stringify(attrFirst(artifact, 'text'))} moves=$move1
@move1 discourse.move move=emit_artifact order=1 finding=$result1
@result1 solve.finding kind=result text=${JSON.stringify(attrFirst(artifact, 'text'))} artifact=$${artifact.id}
`) };
    },
  }],
]);

const pipeline = parseSop(`
@raw text.artifact kind=provided text="A short note."
@convert exec.copy input=$raw output=$output
@deliver exec.deliver input=$output output=$delivered.chat
`);

test('audits ready inputs, replay equality, transfer count, and actual selected reply lineage', () => {
  const execution = executeWaves(pipeline, primitives);
  const proof = auditWaveExecution({ input: pipeline, execution });
  assert.equal(proof.status, 'quiescent');
  assert.equal(proof.firedInputsReady, true);
  assert.equal(proof.outputsAttributable, true);
  assert.equal(proof.replayEqual, true);
  assert.equal(proof.selectedReply.status, 'attributed');
  assert.deepEqual(proof.selectedReply.origins, ['raw']);
  assert.deepEqual(proof.selectedReply.firings, ['1/convert', '2/deliver']);
  assert.equal(proof.selectedReply.writer, '2/deliver');
  assert.equal(proof.counts.waves, 2);
  assert.equal(proof.counts.receipts, 2);
  assert.equal(proof.counts.transfers, 6);
  assert.deepEqual(proof.diagnostics.problems, []);

  const tampered = structuredClone(execution);
  tampered.wires = tampered.wires.map((wire) => wire.id === 'delivered.chat'
    ? { ...wire, attrs: { ...wire.attrs, text: ['"Invented after execution."'] } }
    : wire);
  const mismatch = auditWaveExecution({ input: pipeline, execution: tampered });
  assert.equal(mismatch.replayEqual, false);
  assert.equal(mismatch.outputsAttributable, false);
  assert.equal(mismatch.selectedReply.status, 'unattributed');

  const falseInputs = structuredClone(execution);
  falseInputs.waves[1].firings[0].inputs = ['raw'];
  const unready = auditWaveExecution({ input: pipeline, execution: falseInputs });
  assert.equal(unready.firedInputsReady, false);
  assert.equal(unready.replayEqual, false);

  const badReceipt = structuredClone(execution);
  badReceipt.waves[1].firings[0].receipt.attrs.activation = ['convert'];
  assert.equal(auditWaveExecution({ input: pipeline, execution: badReceipt }).replayEqual, false);
});

test('validates graph witness provenance for intermediate and outer artifacts', () => {
  const input = parseSop('@raw source.fact text="a"\n@derive exec.graph input=$raw output=$out');
  const interim = one('@interim bound.fact value=a');
  const out = one('@out text.artifact kind=result text="a"');
  const registry = new Map([['exec.graph', { execute() { return {
    add: [out],
    evidence: [
      { rule: 'bind', witnesses: ['raw'], consumed: [], produced: [interim] },
      { rule: 'emit', witnesses: ['interim'], consumed: ['interim'], produced: [out] },
    ],
  }; } }]]);
  const execution = executeWaves(input, registry);
  const proof = auditWaveExecution({ input, execution });
  assert.equal(proof.outputsAttributable, true);
  assert.equal(proof.counts.transfers, 2);
  const tampered = structuredClone(execution);
  tampered.waves[0].firings[0].evidence[1].witnesses = ['ghost'];
  const ungrounded = auditWaveExecution({ input, execution: tampered });
  assert.equal(ungrounded.firedInputsReady, false);
  assert.equal(ungrounded.outputsAttributable, false);
  assert.equal(ungrounded.replayEqual, true);
});

test('exposes blocked, cycle, limit and conflict without inventing successes', () => {
  const blocked = parseSop('@node exec.copy input=$missing output=$result');
  const stalled = auditWaveExecution({ input: blocked, execution: executeWaves(blocked, primitives) });
  assert.equal(stalled.status, 'blocked');
  assert.equal(stalled.firedInputsReady, null);
  assert.equal(stalled.outputsAttributable, null);
  assert.equal(stalled.diagnostics.noProgress, true);
  assert.deepEqual(stalled.diagnostics.unresolved, [{ node: 'node', input: 'missing' }]);
  const circular = parseSop('@node exec.copy input=$future output=$ready\n@other exec.copy input=$ready output=$future');
  const cycle = auditWaveExecution({ input: circular, execution: executeWaves(circular, primitives) });
  assert.equal(cycle.status, 'cycle');
  assert.deepEqual(cycle.diagnostics.cycles, [['node', 'other', 'node']]);

  const limit = auditWaveExecution({ input: pipeline, execution: executeWaves(pipeline, primitives, { maxWaves: 1 }) });
  assert.equal(limit.status, 'limit');
  assert.equal(limit.diagnostics.waveLimit, true);
  assert.equal(limit.diagnostics.noProgress, false);
  assert.equal(limit.selectedReply.status, 'missing');

  const clash = parseSop('@a exec.copy output=$same\n@b exec.copy output=$same');
  assert.throws(() => executeWaves(clash, primitives), (error) => {
    const result = auditWaveExecution({ input: clash, error });
    assert.equal(result.status, 'conflict');
    assert.equal(result.replayEqual, null);
    return true;
  });
});

test('a response present only in the seed is unattributed even when replay matches', () => {
  const input = parseSop('@delivered.chat chat.reply text="Existing response"');
  const proof = auditWaveExecution({ input, execution: executeWaves(input, primitives) });
  assert.equal(proof.replayEqual, true);
  assert.equal(proof.outputsAttributable, null);
  assert.equal(proof.selectedReply.status, 'unattributed');
});

test('records recovery observations independently of primitive outputs', () => {
  const input = parseSop('@step exec.copy input=$missing output=$out');
  const registry = new Map(primitives);
  registry.set('exec.repair', { execute() {
    return { add: [one('@missing text.artifact kind=provided text="Recovered."')] };
  } });
  const execution = executeWaves(input, registry, { policy: { name: 'recover', type: 'exec.repair' } });
  const proof = auditWaveExecution({ input, execution, trackOutputs: ['out'] });
  assert.equal(proof.status, 'quiescent');
  assert.equal(proof.replayEqual, true);
  assert.equal(proof.firedInputsReady, true);
  assert.equal(proof.outputsAttributable, true);
  assert.equal(proof.counts.observations, 2);
  assert.equal(proof.counts.written, 2);
  assert.equal(proof.outputLineage.out.status, 'attributed');
});
