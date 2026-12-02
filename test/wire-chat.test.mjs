import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Circuit } from '../src/core/circuit.mjs';
import { graphRulePrimitive, parseGraphRules } from '../src/core/graph-rules.mjs';
import { executeWireStage, parseWireStages } from '../src/core/wire-stages.mjs';
import { fingerprintWireProgram, runWireTurn } from '../src/strategies/wire.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { DEFAULT_STRATEGY, LEGACY_STRATEGIES, createSynthesizer } from '../src/index.mjs';
import { formatDebug } from '../demo-chat/debug.mjs';

test('the production reply rule controls publication from the same frozen circuit', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const result = await synth.createSession().turn('Copyedit this: i flew away.', { captureStages: true });
    const snapshot = result.stages.find((frame) => frame.stage.startsWith('result_to_reply input'));
    const input = Circuit.fromSop(snapshot.sop).wires;
    const worlds = new URL('../knowledge/rules/wire/', import.meta.url);
    const stage = parseWireStages(readFileSync(new URL('stages.sop', worlds), 'utf8')).get('result_to_reply');
    const source = readFileSync(new URL(stage.ruleWorld, worlds), 'utf8');
    const amended = source.replace('at=?slot string.text=?text ref.moves=?discourse',
      'at=?slot string.text=Published ref.moves=?discourse');
    const run = (rules) => executeWireStage(input, stage, new Map([
      [stage.entry, graphRulePrimitive(parseGraphRules(rules))],
    ]));
    const baseline = run(source);
    const intervened = run(amended);
    const lookup = (execution, type) => execution.outputs.find((wire) => wire.type === type);
    assert.equal(attrFirst(lookup(baseline, 'chat.reply'), 'text'), result.reply);
    assert.ok(result.meta.wireStages.find(({ name }) => name === stage.name).proof.selectedReply
      .graphRules.includes('wire.reply.artifact'));
    assert.equal(attrFirst(lookup(intervened, 'chat.reply'), 'text'), 'Published');
  } finally {
    await synth.close();
  }
});

test('public default wire chat replays held-out syntax, prior artifact and a composed text pipeline', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    assert.equal(synth.strategy, DEFAULT_STRATEGY);
    assert.ok(synth.availableStrategies().includes('wire'));
    const chat = synth.createSession();
    const proofread = await chat.turn("Copyedit this: i can't sort the shells.", { captureStages: true });
    assert.equal(proofread.reply, "I can't sort the shells.");
    assert.equal(proofread.meta.status, 'answered');
    assert.equal(proofread.strategy, 'wire');

    const rewrite = await chat.turn("Make it more formal.", { captureStages: true });
    assert.equal(rewrite.reply, 'I cannot sort the shells.');
    const step = rewrite.circuit.byType('plan.step')[0];
    assert.equal(attrFirst(rewrite.circuit.get(attrFirst(step, 'inputs')), 'origin'), 'prior');

    const composed = await chat.turn(
      'Summarize this, then outline it: The lighthouse lamp went out. The room was cold. A ship approached. The keeper lit the lamp. The ship changed course.',
      { captureStages: true },
    );
    assert.equal(composed.meta.status, 'answered');
    assert.equal(composed.reply.split('\n').length, 4);
    assert.match(composed.reply, /^1\. /);
    assert.ok(synth.validateCircuit(composed.circuit).ok);
    const [summary, outline] = composed.circuit.byType('plan.step');
    assert.equal(attrFirst(summary, 'cap'), 'text.summarize');
    assert.equal(attrFirst(outline, 'cap'), 'text.outline');
    assert.equal(attrFirst(summary, 'outputs'), attrFirst(outline, 'inputs'));
    assert.equal(attrFirst(composed.circuit.get(attrFirst(outline, 'outputs')), 'text'), composed.reply);
    assert.equal(composed.meta.wireStages.find((stage) => stage.name === 'invocation_to_result').waves.length, 2);
    assert.ok(composed.meta.wireStages.every((stage) => stage.proof.replayEqual));
    assert.ok(composed.meta.wireStages.every((stage) => stage.proof.firedInputsReady));
    assert.ok(!composed.stages.some((frame) => /interpret\.intent|legacy|grounded reasoning/.test(frame.stage)));
    const debug = formatDebug(composed, 'short').join('\n');
    assert.match(debug, /plan_to_invocation/);
    assert.match(debug, /wire\.invoke\.transform/);
    assert.match(debug, /Wave 2: @[^ ]+ wire\.transform/);
    assert.equal(chat.session.lastArtifact.text, composed.reply);
    const stored = composed.circuit.byType('wire.session_delta').find((wire) => attrFirst(wire, 'kind') === 'artifact');
    assert.equal(attrFirst(stored, 'artifact'), attrFirst(outline, 'outputs'));
    assert.equal(attrFirst(stored, 'reply'), 'reply1');

    const actPlans = [
      await chat.turn(
        'Extract the numbers, then outline it: We have 12 tiles. The roof leaked. There are 32 drains.',
        { captureStages: true },
      ),
      await chat.turn("Proofread this, then copyedit it: i can't leave. we stay.", { captureStages: true }),
    ];
    assert.equal(actPlans[0].reply, '1. We have 12 tiles.\n2. There are 32 drains.');
    assert.equal(actPlans[1].reply, "I can't leave. We stay.");
    for (const [result, capabilities] of [
      [composed, ['text.summarize', 'text.outline']],
      [actPlans[0], ['text.extract', 'text.outline']],
      [actPlans[1], ['text.proofread', 'text.proofread']],
    ]) {
      assert.deepEqual(result.circuit.byType('plan.step').map((wire) => attrFirst(wire, 'cap')), capabilities);
      const graphRules = result.meta.wireStages.flatMap((stage) => stage.waves)
        .flatMap((wave) => wave.firings)
        .flatMap((firing) => (firing.evidence || []).map(({ rule }) => rule));
      assert.ok(graphRules.includes('wire.request.pipeline'));
      assert.equal(graphRules.filter((rule) => rule === 'wire.plan.pipeline_step').length, 2);
      assert.equal(graphRules.filter((rule) => rule === 'wire.invoke.transform').length, 2);
    }

    // Change only the explicitly bound artifact in a frozen invocation circuit.
    const snapshot = actPlans[0].stages.find((frame) => frame.stage.startsWith('invocation_to_result input')).sop;
    const frozen = Circuit.fromSop(snapshot);
    const first = frozen.byType('plan.step')[0];
    const producer = frozen.byType('wire.transform').find((wire) => attrValues(wire, 'input').includes(first.id));
    const oldInput = attrFirst(first, 'inputs');
    frozen.addWire(frozen.makeWire('substitute', 'text.artifact', {
      kind: 'provided_text', text: 'There are 41 feathers. Each has 7 stripes.', origin: 'turn',
    }, { kind: 'atom', text: 'string', origin: 'atom' }));
    frozen.rewriteWire(first.id, { inputs: ['$substitute'] }, { replace: false });
    frozen.rewriteWire(producer.id, { input: producer.attrs.input.map((ref) =>
      ref === `$${oldInput}` ? '$substitute' : ref) }, { replace: false });
    const expectedPrograms = Object.fromEntries(actPlans[0].meta.wireStages.map(({ name, program }) => [name, program.fingerprint]));
    const replay = runWireTurn(frozen, {
      fromStage: 'invocation_to_result', schemaValidator: synth.schemaValidator, expectedPrograms,
    });
    assert.equal(attrFirst(replay.circuit.get('reply1'), 'text'), '1. There are 41 feathers.\n2. Each has 7 stripes.');

    const original = fingerprintWireProgram({ worlds: [['rules.sop', 'first']], semanticVersion: 'v1' });
    const changed = fingerprintWireProgram({ worlds: [['rules.sop', 'second']], semanticVersion: 'v1' });
    assert.notEqual(original.fingerprint, changed.fingerprint);
    assert.throws(() => runWireTurn(frozen, {
      fromStage: 'invocation_to_result', expectedPrograms: { invocation_to_result: changed.fingerprint },
    }), /Wire program changed/);

    const lastDelivered = (await chat.turn('Copyedit this: "i am late: i was sleeping."\ni want to go.')).reply;
    assert.equal(lastDelivered, '"I am late: I was sleeping."\nI want to go.');
    for (const input of ['What happens at 12:30?', 'Explain "Copyedit this: i am late" to me.']) {
      const literal = await chat.turn(input);
      assert.equal(literal.meta.status, 'unsupported');
      assert.equal(attrFirst(literal.circuit.byType('wire.header')[0], 'text'), input);
      assert.ok(!literal.circuit.byType('text.artifact').some((wire) => attrFirst(wire, 'origin') === 'turn'));
    }

    const ambiguous = await chat.turn('Make this formal and casual: i cannot leave.');
    assert.equal(ambiguous.meta.status, 'ambiguous_request');
    assert.match(ambiguous.reply, /Which operation/);
    assert.equal(ambiguous.circuit.byType('plan.step').length, 0);
    assert.equal(chat.session.lastArtifact.text, lastDelivered);

    const admitted = Circuit.fromSop(proofread.stages.find((frame) => frame.stage === 'Admitted syntax and artifact input').sop);
    admitted.addWire(admitted.makeWire('alternate', 'text.artifact', {
      kind: 'provided_text', text: 'A competing supplied artifact.', origin: 'turn',
    }, { kind: 'atom', text: 'string', origin: 'atom' }));
    const sourceConflict = runWireTurn(admitted, { schemaValidator: synth.schemaValidator });
    assert.equal(sourceConflict.status, 'ambiguous_request');
    assert.equal(attrFirst(sourceConflict.circuit.byType('wire.ambiguity')[0], 'reason'), 'artifacts');

    const unknown = await chat.turn('Who was Nero?');
    assert.equal(unknown.meta.status, 'missing_knowledge');
    assert.equal(attrFirst(unknown.circuit.byType('fact.result')[0], 'result'), 'missing');
    assert.match(unknown.reply, /no fact about Nero/);

    const unsupported = await chat.turn('Invent a story about a moose.');
    assert.equal(unsupported.meta.status, 'unsupported');
    assert.match(unsupported.reply, /wire rule/);
    assert.equal(unsupported.circuit.byType('solve.finding').length, 0);
    assert.equal(chat.session.lastArtifact.text, lastDelivered);

    assert.equal(synth.setStrategy('legacy'), LEGACY_STRATEGIES[0]);
    const legacy = await chat.turn('What is the capital of France?');
    assert.equal(legacy.meta.engine, 'legacy');
    assert.match(legacy.reply, /Paris/);
  } finally {
    await synth.close();
  }
});


test('simultaneous turns on one session observe the same revisions as sequential turns', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const concurrent = synth.createSession();
    const sequential = synth.createSession();
    const first = "Copyedit this: i can't sort the shells.";
    const second = 'Make it more formal.';
    const pendingFirst = concurrent.turn(first);
    const pendingSecond = concurrent.turn(second);
    const results = await Promise.all([pendingFirst, pendingSecond]);
    const baseline = [await sequential.turn(first), await sequential.turn(second)];
    assert.deepEqual(results.map(({ reply }) => reply), baseline.map(({ reply }) => reply));
    assert.equal(results[1].reply, 'I cannot sort the shells.');
    assert.deepEqual(concurrent.getMemory(), sequential.getMemory());

    const stored = synth.createSession({ initialSession: {
      history: [{ lastArtifact: { kind: 'proofread_result', text: "I can't use the history fixture." } }],
      lastArtifact: { kind: 'proofread_result', text: "I can't use the committed pointer.", status: 'delivered' },
    } });
    assert.equal((await stored.turn('Make it more formal.')).reply, 'I cannot use the committed pointer.');

    const rejected = concurrent.turn('An invalid invocation', { strategyOverride: 'invalid' });
    const after = concurrent.turn('Copyedit this: i am ready.');
    await assert.rejects(rejected, /Unknown strategy/);
    assert.equal((await after).reply, 'I am ready.');
  } finally {
    await synth.close();
  }
});
