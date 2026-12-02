import test from 'node:test';
import assert from 'node:assert/strict';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const PASSAGE = "i can't leave. we have 12 tiles. the roof leaked.";

function checkChain(result, capabilities, expectedReply) {
  assert.equal(result.meta.status, 'answered');
  assert.equal(result.reply, expectedReply);
  const { circuit } = result;
  const [pipeline] = circuit.byType('wire.pipeline');
  const operations = attrValues(pipeline, 'actions').map((id) => circuit.get(id));
  const steps = circuit.byType('plan.step');
  const [goal] = circuit.byType('plan.goal');
  const [answer] = circuit.byType('wire.answer');
  const invocations = circuit.byType('wire.transform');
  assert.equal(operations.length, capabilities.length);
  assert.equal(invocations.length, capabilities.length);
  assert.deepEqual(steps.map((step) => attrFirst(step, 'cap')), capabilities);
  assert.deepEqual(attrValues(goal, 'steps'), steps.map(({ id }) => id));
  const outputs = steps.map((step) => attrFirst(step, 'outputs'));
  assert.equal(new Set(outputs).size, capabilities.length);
  let input = attrFirst(pipeline, 'artifact');
  for (const [index, step] of steps.entries()) {
    const intent = circuit.get(attrFirst(step, 'serves_intent'));
    assert.equal(attrFirst(intent, 'source'), attrFirst(operations[index], 'source'));
    assert.equal(attrValues(goal, 'intents')[index], intent.id);
    assert.equal(attrFirst(step, 'order'), String(index + 1));
    assert.equal(attrFirst(step, 'inputs'), input);
    const invocation = invocations.find((wire) => attrValues(wire, 'input').includes(step.id));
    assert.ok(attrValues(invocation, 'input').includes(input));
    assert.equal(attrFirst(invocation, 'output'), outputs[index]);
    input = outputs[index];
  }
  assert.equal(attrFirst(answer, 'artifact'), outputs.at(-1));
  assert.equal(attrFirst(circuit.get(outputs.at(-1)), 'text'), expectedReply);
  assert.equal(attrFirst(circuit.byType('solve.finding')[0], 'artifact'), outputs.at(-1));
  const tools = result.meta.wireStages.find(({ name }) => name === 'invocation_to_result');
  assert.equal(tools.waves.length, capabilities.length);
  assert.ok(result.meta.wireStages.every(({ proof }) => proof.replayEqual && proof.firedInputsReady));
}

test('public wire chat compiles adjacent and multi-conjunct syntax into ordered artifact pipelines', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const chat = synth.createSession();
    const three = await chat.turn(`Proofread this, then make it formal, then outline it: ${PASSAGE}`);
    checkChain(three, ['text.proofread', 'text.rewrite', 'text.outline'],
      '1. I cannot leave.\n2. We have 12 tiles.\n3. The roof leaked.');
    assert.deepEqual(three.circuit.byType('syntax.coordination').map((wire) => attrValues(wire, 'conjunct').length), [2, 2]);
    assert.ok(synth.validateCircuit(three.circuit).ok);
    assert.equal(chat.session.lastArtifact.text, three.reply);

    const extraction = await chat.turn(`Proofread this, then extract the numbers, then outline it: ${PASSAGE}`);
    checkChain(extraction, ['text.proofread', 'text.extract', 'text.outline'], '1. We have 12 tiles.');
    assert.ok(synth.validateCircuit(extraction.circuit).ok);

    const four = await chat.turn(`Proofread this, make it formal, outline it, then copyedit it: ${PASSAGE}`);
    checkChain(four, ['text.proofread', 'text.rewrite', 'text.outline', 'text.proofread'],
      '1. I cannot leave.\n2. We have 12 tiles.\n3. The roof leaked.');
    assert.deepEqual(four.circuit.byType('syntax.coordination').map((wire) => attrValues(wire, 'conjunct').length), [4]);
    assert.ok(synth.validateCircuit(four.circuit).ok);
    assert.equal(chat.session.lastArtifact.text, four.reply);
  } finally {
    await synth.close();
  }
});

test('public wire chat does not plan incomplete or unordered operation paths', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const chat = synth.createSession();
    for (const header of [
      'Proofread this, then translate it, then outline it',
      'Proofread this, then summarize it and outline it',
      'Proofread this or summarize it, then outline it',
      'Proofread this or then summarize it',
      'Proofread this, then summarize the report, then outline it',
      'Proofread this, then summarize the prior summary, then outline it',
      'Proofread this, then extract the numbers from the report, then outline it',
      'Proofread this, then extract the numbers in the report, then outline it',
      'Proofread this, then extract the numbers from "the annual report", then outline it',
      'Proofread this, then extract the numbers from "it", then outline it',
      'Proofread this, then do not summarize it, then outline it',
      'Proofread this, then summarize it. Outline it',
    ]) {
      const result = await chat.turn(`${header}: ${PASSAGE}`);
      assert.equal(result.meta.status, 'unsupported', header);
      for (const type of ['wire.pipeline', 'plan.step', 'wire.transform']) {
        assert.equal(result.circuit.byType(type).length, 0, `${header} emitted ${type}`);
      }
    }

    const clauses = `
@first syntax.clause form=imperative verb="Proofread" complement=$a
@second syntax.clause form=imperative verb="summarize" complement=$b
@third syntax.clause form=imperative verb="outline" complement=$b
@a syntax.nominal head="this"
@b syntax.nominal head="it"
`;
    for (const coordination of [
      `@left syntax.coordination conjunction="then" conjunct=$first conjunct=$second
@right syntax.coordination conjunction="then" conjunct=$first conjunct=$third`,
      '@mixed syntax.coordination conjunction="or" conjunction="then" conjunct=$first conjunct=$second conjunct=$third',
    ]) {
      const result = await chat.turn(`Proofread this, then summarize it, then outline it: ${PASSAGE}`, {
        syntaxSopOverride: clauses + coordination,
      });
      assert.equal(result.meta.status, 'unsupported', coordination);
      assert.equal(result.circuit.byType('plan.step').length, 0);
    }
  } finally {
    await synth.close();
  }
});
