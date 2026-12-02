import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDebug } from '../demo-chat/debug.mjs';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { runWireTurn } from '../src/strategies/wire.mjs';

function environment(run) {
  const { stages, circuit } = run;
  const interrupted = stages.at(-2);
  const report = stages.at(-1);
  assert.equal(report.name, 'environment_report');
  assert.equal(report.status, 'quiescent');
  assert.equal(interrupted.status, run.status);
  assert.equal(interrupted.proof.replayEqual, true);
  assert.equal(report.proof.replayEqual, true);
  assert.equal(report.proof.outputsAttributable, true);
  const [observation] = circuit.byType('wire.interruption');
  const [reportWire] = circuit.byType('wire.interruption_report');
  assert.equal(attrFirst(observation, 'stage'), interrupted.name);
  assert.equal(attrFirst(observation, 'status'), interrupted.status);
  assert.deepEqual(JSON.parse(attrFirst(observation, 'diagnostics')), interrupted.diagnostics);
  assert.equal(attrFirst(reportWire, 'interruption'), observation.id);
  assert.equal(attrFirst(reportWire, 'reply'), 'reply1');
  return interrupted;
}

test('the public wire turn reports a 101-step limit and records only the visible turn', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const chat = synth.createSession();
    const complete = await chat.turn('Copyedit this: i can stay.', { captureStages: true });
    assert.equal(complete.meta.status, 'answered');
    assert.equal(complete.circuit.byType('wire.interruption').length, 0);
    assert.ok(!complete.meta.wireStages.some(({ name }) => name === 'environment_report'));
    const clauses = Array.from({ length: 101 }, (_, i) =>
      `@operation${i} syntax.clause form=imperative verb="copyedit" complement=$${i ? 'it' : 'this'}`);
    const coordination = `@coordination syntax.coordination conjunction="then" ${clauses.map((_, i) => `conjunct=$operation${i}`).join(' ')}`;
    const pending = await chat.turn('Copyedit the supplied text: i was ready.', {
      captureStages: true,
      syntaxSopOverride: ['@this syntax.nominal head="this"', '@it syntax.nominal head="it"', ...clauses, coordination].join('\n'),
    });
    assert.equal(pending.meta.status, 'limit');
    const interrupted = environment({ ...pending, status: pending.meta.status, stages: pending.meta.wireStages });
    assert.equal(interrupted.name, 'invocation_to_result');
    assert.equal(interrupted.waves.length, 100);
    assert.equal(interrupted.pending.length, 1);
    assert.match(pending.reply, /execution limit/);
    assert.ok(synth.validateCircuit(pending.circuit).ok);
    assert.equal(chat.session.history.at(-1).replyText, pending.reply);
    assert.equal(chat.session.history.at(-1).lastArtifact, undefined);
    assert.equal(chat.session.lastArtifact.text, complete.reply);
    const debug = formatDebug(pending, 'short').join('\n');
    assert.match(debug, /Status: limit/);
    assert.match(debug, /environment_report/);
    assert.match(debug, /environment\.limit/);
  } finally {
    await synth.close();
  }
});

test('a frozen missing prerequisite reports blocked and preserves an already-published reply', () => {
  const entry = '@stage.reply_to_session.entry exec.graph stage=reply_to_session rule_world=session.sop interface=graph_rewrite input=$absent';
  for (const existing of [false, true]) {
    const circuit = Circuit.fromSop(`@turn.raw wire.raw text="Frozen text."\n${entry}\n${existing
      ? '@reply1 chat.reply text="Completed answer." result=answered'
      : '@reply1 wire.slot'}`);
    const run = runWireTurn(circuit, { fromStage: 'reply_to_session' });
    assert.equal(run.status, 'blocked');
    const interrupted = environment(run);
    assert.deepEqual(interrupted.diagnostics.unresolved, [{ node: 'stage.reply_to_session.entry', input: 'absent' }]);
    assert.equal(attrFirst(run.circuit.get('reply1'), 'result'), existing ? 'answered' : 'blocked');
    assert.match(attrFirst(run.circuit.get('reply1'), 'text'), existing ? /Completed answer/ : /required input/);
    assert.deepEqual(run.circuit.byType('wire.session_delta').map((wire) => attrFirst(wire, 'kind')), ['turn']);
  }
});

test('frozen cycle and conflict reports retain the original machine outcome', () => {
  const base = '@turn.raw wire.raw text="Frozen text."\n@reply1 wire.slot\n@result wire.slot\n@other wire.slot';
  for (const [status, second] of [
    ['cycle', '@right wire.transform input=$result output=$other'],
    ['conflict', '@right wire.transform input=$other output=$result'],
  ]) {
    const circuit = Circuit.fromSop(`${base}\n@left wire.transform input=$other output=$result\n${second}`);
    const run = runWireTurn(circuit, { fromStage: 'invocation_to_result' });
    assert.equal(run.status, status);
    const interrupted = environment(run);
    assert.equal(interrupted.waves.length, 0);
    assert.equal(attrFirst(run.circuit.get('reply1'), 'result'), status);
    if (status === 'cycle') assert.deepEqual(interrupted.diagnostics.cycles, [['left', 'right', 'left']]);
    else assert.deepEqual(interrupted.diagnostics.conflict, { target: 'result', writers: ['left', 'right'] });
  }
});

test('an unmet output contract keeps the completed wave and reports the receipt failure', () => {
  const circuit = Circuit.fromSop('@turn.raw wire.raw text="Frozen text."\n@reply1 wire.slot');
  const run = runWireTurn(circuit, { fromStage: 'result_to_reply' });
  assert.equal(run.status, 'contract');
  const interrupted = environment(run);
  assert.equal(interrupted.name, 'result_to_reply');
  assert.equal(interrupted.waves.length, 1);
  assert.equal(interrupted.diagnostics.requirement, 'chat.reply nonempty.text=true');
  assert.equal(interrupted.proof.diagnostics.requirement, interrupted.diagnostics.requirement);
  assert.ok(run.circuit.get('receipt.stage.result_to_reply.entry'));
  assert.equal(attrFirst(run.circuit.get('reply1'), 'result'), 'contract');
});
