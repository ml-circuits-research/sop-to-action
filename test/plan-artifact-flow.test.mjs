import test from 'node:test';
import assert from 'node:assert/strict';
import { createSynthesizer } from '../src/index.mjs';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst } from '../src/core/sop.mjs';
import { opIntentDispatch } from '../src/rewriters/intent.mjs';
import { opPlanExecuteNextStep } from '../src/rewriters/planner.mjs';
import { opTextExtract, opTextRewrite, opTextSummarize } from '../src/rewriters/text-tools.mjs';

const rewriters = { 'text.rewrite': opTextRewrite, 'text.summarize': opTextSummarize, 'text.extract': opTextExtract };
const fixtures = [
  { kind: 'rewrite', arg: 'arg.register=formal', result: 'rewrite_result',
    left: "We cannot count 17 shells.", right: "We do not count 41 feathers." },
  { kind: 'summarize', arg: 'arg.max_sentences=1', result: 'summary_result',
    left: "We can't count 17 shells.", right: "We don't count 41 feathers." },
  { kind: 'extract', arg: 'arg.extract=numbers', result: 'extracted_item',
    left: "We can't count 17 shells.", right: "We don't count 41 feathers." },
];
const sources = [
  '@left text.artifact kind=text text="We can\'t count 17 shells."',
  '@right text.artifact kind=text text="We don\'t count 41 feathers."',
];

function inputCircuit({ kind, arg }, ref) {
  return Circuit.fromSop([
    ...sources,
    `@intent turn.intent kind=${kind} ${arg}`,
    `@step plan.step cap=text.${kind} order=1 status=executable serves_intent=$intent inputs=$${ref}`,
  ].join('\n'));
}

const directFinding = (circuit, kind) => circuit.byType('solve.finding').find((wire) => attrFirst(wire, 'kind') === kind);
const stepArtifact = (circuit, step, key) => circuit.get(attrFirst(step, key));

test('frozen artifact links determine all three text operations in both executors and direct calls', async () => {
  for (const tool of fixtures) {
    for (const ref of ['left', 'right']) {
      for (const runner of [opIntentDispatch, opPlanExecuteNextStep, rewriters[`text.${tool.kind}`]]) {
        const circuit = inputCircuit(tool, ref);
        const ctx = ref === 'left'
          ? { rewriters, text: 'Rewrite this: I am the raw utterance 92.', session: { lastArtifact: { text: 'The session says 28.' } } }
          : { rewriters };
        const step = circuit.get('step');
        await runner({ circuit, ctx, wave: 1, stepWire: step });
        const finding = directFinding(circuit, tool.result);
        assert.equal(attrFirst(finding, 'text'), tool[ref]);
        if (runner === rewriters[`text.${tool.kind}`]) continue;
        const artifact = stepArtifact(circuit, step, 'outputs');
        assert.equal(artifact.type, 'text.artifact');
        assert.equal(attrFirst(artifact, 'text'), tool[ref]);
        assert.equal(attrFirst(finding, 'artifact'), artifact.id);
      }
    }
  }
});

test('missing explicit inputs block and a previous-step link survives repeated use of one capability', async () => {
  const ctx = { rewriters, text: "Rewrite this: We can't use the raw turn." };
  const incomplete = inputCircuit(fixtures[0], 'missing');
  await opPlanExecuteNextStep({ circuit: incomplete, ctx, wave: 1 });
  assert.equal(attrFirst(incomplete.get('step'), 'status'), 'blocked');
  assert.equal(directFinding(incomplete, 'rewrite_result'), undefined);

  for (const execute of [opIntentDispatch, opPlanExecuteNextStep]) {
    const circuit = Circuit.fromSop([
      ...sources,
      '@intent turn.intent kind=rewrite',
      '@first plan.step cap=text.rewrite order=1 status=executable serves_intent=$intent inputs=$left arg.register=formal',
      '@second plan.step cap=text.rewrite order=2 status=executable serves_intent=$intent input_source=previous arg.register=casual',
    ].join('\n'));
    await execute({ circuit, ctx, wave: 2 });
    await execute({ circuit, ctx, wave: 3 });
    const first = circuit.get('first');
    const second = circuit.get('second');
    assert.equal(attrFirst(first, 'outputs'), attrFirst(second, 'inputs'));
    assert.equal(attrFirst(stepArtifact(circuit, first, 'outputs'), 'text'), 'We cannot count 17 shells.');
    assert.equal(attrFirst(stepArtifact(circuit, second, 'outputs'), 'text'), "We can't count 17 shells.");
    assert.equal(attrFirst(directFinding(circuit, 'rewrite_result'), 'artifact'), attrFirst(second, 'outputs'));
    assert.equal(circuit.byType('text.artifact').length, 4);
  }
});

test('public request paths bind the supplied text and then relink the delivered prior artifact', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory', seed: 27 });
  try {
    for (const strategyOverride of ['guided-synthesis', 'decision-table']) {
      const { turn } = synth.createSession();
      const first = await turn("Proofread this: i can't leave.", { strategyOverride });
      assert.equal(first.reply, "I can't leave.", strategyOverride);
      const proofread = first.circuit.byType('plan.step').find((wire) => attrFirst(wire, 'cap') === 'text.proofread');
      assert.equal(attrFirst(stepArtifact(first.circuit, proofread, 'inputs'), 'origin'), 'turn');
      assert.equal(attrFirst(stepArtifact(first.circuit, proofread, 'outputs'), 'text'), first.reply);

      const second = await turn('Make it more formal.', { strategyOverride });
      assert.equal(second.reply, 'I cannot leave.', strategyOverride);
      const rewrite = second.circuit.byType('plan.step').find((wire) => attrFirst(wire, 'cap') === 'text.rewrite');
      assert.equal(attrFirst(stepArtifact(second.circuit, rewrite, 'inputs'), 'origin'), 'prior');
      assert.equal(attrFirst(stepArtifact(second.circuit, rewrite, 'inputs'), 'text'), first.reply);
      assert.equal(attrFirst(stepArtifact(second.circuit, rewrite, 'outputs'), 'text'), second.reply);
      assert.ok(synth.validateCircuit(second.circuit).ok);
    }
  } finally {
    await synth.close();
  }
});
