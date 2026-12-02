import test from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { runWireTurn } from '../src/strategies/wire.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { cases, scorePlanningTurn } from '../eval/diagnostics/planning-acceptance.mjs';
import { turnWireProof } from '../eval/metrics/wire-proof.mjs';

const NO_MATCH = 'Some windows are closed. All workers left early.';
const DATE_PIPELINE = 'Extract the dates, then outline it';
const DATE_GOAL = 'I need a numbered digest of this note, with only the entries that mention dates';
const NUMBER_CHAIN = 'Extract the numbers, then outline it, then copyedit it';

function checkBlocked(circuit, stage, message, done, blocked) {
  const steps = circuit.byType('plan.step');
  assert.deepEqual(steps.map((step) => attrFirst(step, 'status')),
    [...Array(done).fill('done'), ...Array(blocked).fill('blocked')]);
  const report = circuit.get(attrFirst(steps[done - 1], 'outputs'));
  assert.equal(report.type, 'text.artifact');
  assert.equal(attrFirst(report, 'text'), message);
  const source = circuit.get(attrFirst(report, 'source_wire'));
  assert.equal(source.type, 'wire.transform');
  assert.equal(attrFirst(source, 'output'), report.id);

  for (const step of steps.slice(done)) {
    const result = circuit.get(attrFirst(step, 'outputs'));
    assert.equal(result.type, 'wire.transform_skipped');
    assert.equal(attrFirst(result, 'absence'), report.id);
    assert.ok(!result.attrs.text);
    const invocation = circuit.get(attrFirst(result, 'invocation'));
    const firing = stage.waves.flatMap(({ firings }) => firings).find(({ id }) => id === invocation.id);
    assert.ok(firing.inputs.includes(attrFirst(step, 'inputs')));
    assert.ok(attrValues(firing.receipt, 'writes').includes(result.id));
    assert.deepEqual(firing.patch.rewrite.map(({ type }) => type), ['plan.step', 'wire.transform_skipped']);
  }

  const [finding] = circuit.byType('solve.finding');
  assert.equal(attrFirst(finding, 'artifact'), report.id);
  assert.equal(attrFirst(finding, 'source_wire'), source.id);
  assert.equal(attrFirst(circuit.get('reply1'), 'text'), message);
  assert.equal(attrFirst(circuit.get('reply1'), 'result'), 'blocked');
  assert.equal(attrFirst(circuit.byType('plan.goal')[0], 'status'), 'blocked');
  assert.ok(!circuit.byType('wire.session_delta').some((delta) => attrFirst(delta, 'kind') === 'artifact'));
  assert.ok(stage.proof.replayEqual && stage.proof.firedInputsReady);
}

test('empty extraction preserves its report and blocks downstream tool semantics', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const chat = synth.createSession();
    const positive = await chat.turn(`${NUMBER_CHAIN}: We used 12 tiles. The roof leaked.`);
    assert.equal(positive.meta.status, 'answered');
    assert.equal(positive.reply, '1. We used 12 tiles.');
    assert.equal(turnWireProof(positive).deliveredTaskResult, true);
    assert.deepEqual(positive.circuit.byType('plan.step').map((step) => attrFirst(step, 'status')), ['done', 'done', 'done']);
    assert.equal(positive.circuit.byType('wire.transform_skipped').length, 0);
    const priorArtifact = chat.session.lastArtifact;

    for (const [request, message, done, blocked] of [
      [DATE_PIPELINE, 'No dates found in the supplied text.', 1, 1],
      [DATE_GOAL, 'No dates found in the supplied text.', 2, 1],
      [NUMBER_CHAIN, 'No numbers found in the supplied text.', 1, 2],
    ]) {
      const turn = await chat.turn(`${request}: ${NO_MATCH}`);
      assert.equal(turn.meta.status, 'blocked');
      const proof = turnWireProof(turn);
      assert.equal(proof.deliveredTaskResult, false);
      assert.equal(proof.selectedReply.status, 'attributed');
      checkBlocked(turn.circuit, turn.meta.wireStages.find(({ name }) => name === 'invocation_to_result'),
        message, done, blocked);
      assert.ok(synth.validateCircuit(turn.circuit).ok);
      assert.equal(chat.session.history.at(-1).taskOutcome.status, 'blocked');
      assert.deepEqual(chat.session.lastArtifact, priorArtifact);
      const spec = cases.find(({ id }) => id === 'ordered-date-extraction-outline');
      assert.equal(scorePlanningTurn(spec, turn).classification, 'other-outcome');
    }

    const standalone = await chat.turn(`Extract the dates: ${NO_MATCH}`);
    assert.equal(standalone.meta.status, 'answered');
    assert.equal(standalone.reply, 'No dates found in the supplied text.');
    assert.equal(standalone.circuit.byType('wire.transform_skipped').length, 0);
    assert.deepEqual(chat.session.lastArtifact, priorArtifact);
    const literal = await chat.turn(`Outline this: ${standalone.reply}`);
    assert.equal(literal.meta.status, 'answered');
    assert.equal(literal.reply, '1. No dates found in the supplied text.');
    assert.equal(chat.session.lastArtifact.text, literal.reply);
  } finally {
    await synth.close();
  }
});

test('an older frozen empty artifact blocks a pending continuation using the provider policy', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const current = await synth.createSession().turn(`${NUMBER_CHAIN}: ${NO_MATCH}`, { captureStages: true });
    const snapshot = current.stages.find(({ stage }) => stage.startsWith('invocation_to_result wave 1:'));
    const saved = Circuit.fromSop(snapshot.sop);
    const [first] = saved.byType('plan.step');
    const report = saved.get(attrFirst(first, 'outputs'));
    const { continuation, ...oldAttrs } = report.attrs;
    assert.deepEqual(continuation, ['stop']);
    saved.rewriteWire(report.id, oldAttrs, { replace: true });

    const resumed = runWireTurn(saved, { fromStage: 'invocation_to_result', schemaValidator: synth.schemaValidator });
    assert.equal(resumed.status, 'blocked');
    checkBlocked(resumed.circuit, resumed.stages.find(({ name }) => name === 'invocation_to_result'),
      'No numbers found in the supplied text.', 1, 2);
    assert.ok(resumed.stages.find(({ name }) => name === 'invocation_to_result').program.ruleWorlds
      .some(({ path }) => path === 'services.sop'));
    assert.ok(synth.validateCircuit(resumed.circuit).ok);
  } finally {
    await synth.close();
  }
});
