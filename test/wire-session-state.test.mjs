import test from 'node:test';
import assert from 'node:assert/strict';
import { createSynthesizer } from '../src/index.mjs';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst, attrValues, writeVal } from '../src/core/sop.mjs';
import { turnWireProof } from '../eval/metrics/wire-proof.mjs';
import { admitWireTurn, runWireTurn } from '../src/strategies/wire.mjs';

function selected(result, key) {
  return result.circuit.byType('wire.state_selected').find((wire) => attrFirst(wire, 'key') === key);
}

function stateDeltas(result) {
  return result.circuit.byType('wire.session_delta').filter((wire) => attrFirst(wire, 'kind') === 'state');
}

test('public session facts bind submitted names, keep prior evidence, and isolate concurrent sessions', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory' });
  try {
    const first = synth.createSession();
    const second = synth.createSession();
    assert.equal((await first.turn('Who am I?')).meta.status, 'missing_knowledge');

    const [initial, other] = await Promise.all([
      first.turn('Hello! My name is Quill Thorne! Who am I?'),
      second.turn('My name is Eira Sen. What is my name?'),
    ]);
    assert.equal(initial.reply, 'Quill Thorne');
    assert.equal(other.reply, 'Eira Sen');
    const [assertion] = initial.circuit.byType('wire.state_change');
    assert.equal(attrFirst(selected(initial, 'user_name'), 'evidence'), assertion.id);
    assert.equal(attrFirst(stateDeltas(initial)[0], 'state'), assertion.id);
    assert.equal(attrFirst(initial.circuit.get(attrFirst(assertion, 'source')), 'verb'), 'is');
    assert.ok(initial.meta.wireStages.every(({ proof }) => proof.replayEqual));
    assert.ok(synth.validateCircuit(initial.circuit).ok);

    const correction = await first.turn('Actually, my name is Noor Alavi.');
    const [savedPrior] = correction.circuit.byType('wire.state_value');
    assert.equal(attrFirst(savedPrior, 'value'), 'Quill Thorne');
    assert.equal(attrFirst(savedPrior, 'source_turn'), '2');
    assert.equal(correction.reply, 'I saved that for this session.');
    assert.equal(correction.circuit.byType('discourse.move').map((wire) => attrFirst(wire, 'move')).join(), 'acknowledge');
    assert.equal(turnWireProof(correction).deliveredTaskResult, false);
    const [authorized] = correction.circuit.byType('wire.state_authorized');
    assert.equal(attrFirst(authorized, 'change'), attrFirst(stateDeltas(correction)[0], 'state'));
    assert.equal(attrFirst(selected(correction, 'user_name'), 'value'), 'Noor Alavi');
    assert.equal(first.getMemory().history[1].stateChanges.user_name.value, 'Quill Thorne');

    for (const text of ['My name is not Damek.', '“My name is Damek.”',
      'I told them that my name is Damek.', 'Proofread this: My name is Damek.']) {
      const ignored = await first.turn(text);
      assert.equal(stateDeltas(ignored).length, 0, text);
    }
    const conflict = await first.turn('My name is Damek. My name is Petra. Who am I?');
    assert.equal(conflict.meta.status, 'ambiguous_request');
    assert.equal(stateDeltas(conflict).length, 0);

    const [corrected, isolated] = await Promise.all([first.turn('What is my name?'), second.turn('Who am I?')]);
    assert.equal(corrected.reply, 'Noor Alavi');
    assert.equal(isolated.reply, 'Eira Sen');
    assert.equal(attrFirst(selected(corrected, 'user_name'), 'origin'), 'session');
    const restored = synth.createSession({ initialSession: first.getMemory() });
    assert.equal((await restored.turn('Who am I?')).reply, 'Noor Alavi');
    assert.equal((await synth.createSession().turn('Who am I?')).meta.status, 'missing_knowledge');

    const combined = await second.turn('My name is Iona Venn. What is Petra?');
    assert.equal(combined.meta.status, 'answered');
    assert.equal(combined.circuit.byType('fact.query').length, 1);
    assert.equal(combined.circuit.byType('wire.state_query').length, 0);
    assert.equal(stateDeltas(combined).length, 1);
    assert.equal((await second.turn('Who am I?')).reply, 'Iona Venn');
  } finally {
    await synth.close();
  }
});

test('public fact realization uses turn overrides, session preferences, and defaults in order', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory' });
  try {
    const chat = synth.createSession();
    const independent = synth.createSession();
    const query = 'What is Petra?';
    const defaultTurn = await chat.turn(query);
    assert.equal(defaultTurn.meta.status, 'answered');
    const factualProof = turnWireProof(defaultTurn);
    assert.equal(factualProof.deliveredTaskResult, true);
    assert.equal(factualProof.selectedReply.status, 'attributed');
    assert.ok(factualProof.selectedReply.inputs.includes(defaultTurn.circuit.byType('fact.snapshot')[0].id));
    assert.equal(attrFirst(defaultTurn.circuit.byType('fact.result')[0], 'original'), 'k.cul.petra');
    assert.equal(attrFirst(selected(defaultTurn, 'fact_format'), 'origin'), 'default');
    const concise = defaultTurn.reply;
    const detailed = `The catalog records the following description for Petra. ${concise}`;

    const immediate = await chat.turn(`I prefer detailed answers. ${query}`);
    assert.equal(immediate.reply, detailed);
    assert.equal(attrFirst(selected(immediate, 'fact_format'), 'origin'), 'assertion');

    const sameTurn = await chat.turn(`I prefer detailed answers. Give brief answers. ${query}`);
    assert.equal(sameTurn.reply, concise);
    const turnSetting = selected(sameTurn, 'fact_format');
    assert.equal(attrFirst(turnSetting, 'origin'), 'turn');
    const publish = sameTurn.circuit.byType('fact.publish')[0];
    assert.ok(attrValues(publish, 'input').includes('cnl.definition'));
    assert.equal(stateDeltas(sameTurn).length, 1);
    assert.equal(chat.getMemory().wireState.fact_format.value, 'sentence');

    const [persisted, unaffected] = await Promise.all([chat.turn(query), independent.turn(query)]);
    assert.equal(persisted.reply, detailed);
    assert.equal(unaffected.reply, concise);
    assert.equal(attrFirst(selected(persisted, 'fact_format'), 'origin'), 'session');
    assert.ok(attrValues(persisted.circuit.byType('fact.publish')[0], 'input').includes('cnl.sentence'));

    const temporary = await chat.turn(`Give concise answers. ${query}`);
    assert.equal(temporary.reply, concise);
    assert.equal(stateDeltas(temporary).length, 0);
    assert.equal((await chat.turn(query)).reply, detailed);
    for (const text of ['I do not prefer brief answers.', '“I prefer brief answers.”',
      'Proofread this: I prefer brief answers.']) {
      assert.equal(stateDeltas(await chat.turn(text)).length, 0, text);
    }
    assert.equal((await chat.turn(query)).reply, detailed);
    const replaced = await chat.turn(`I prefer brief answers. ${query}`);
    assert.equal(replaced.reply, concise);
    assert.equal(attrFirst(selected(replaced, 'fact_format'), 'origin'), 'assertion');
    assert.equal((await chat.turn(query)).reply, concise);
    assert.ok(synth.validateCircuit(replaced.circuit).ok);

    const stateless = await admitWireTurn({
      text: `I prefer detailed answers. ${query}`,
      reader: { parse: (text) => synth.validateReplySyntax(text) },
      schemaValidator: synth.schemaValidator,
    });
    const evaluated = runWireTurn(stateless.circuit, { schemaValidator: synth.schemaValidator });
    assert.equal(attrFirst(evaluated.circuit.get('reply1'), 'text'), detailed);
    assert.equal(stateDeltas(evaluated).length, 1);
    assert.equal((await independent.turn(query)).reply, concise);
    assert.equal((await chat.turn(query)).reply, concise);
  } finally {
    await synth.close();
  }
});

test('a session query projects only its explicitly bound field into a proved reply', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory' });
  try {
    const chat = synth.createSession();
    await chat.turn('My name is Rue Taran. My name is Rue Taran.');
    const result = await chat.turn('Who am I?', { captureStages: true });
    assert.equal(result.reply, 'Rue Taran');
    const selection = selected(result, 'user_name');
    const [step] = result.circuit.byType('plan.step');
    const [projection] = result.circuit.byType('wire.project');
    const [finding] = result.circuit.byType('solve.finding');
    const artifact = result.circuit.get(attrFirst(finding, 'artifact'));
    assert.equal(attrFirst(step, 'cap'), 'evidence.project');
    assert.equal(attrFirst(step, 'inputs'), selection.id);
    assert.equal(attrFirst(projection, 'source'), selection.id);
    assert.equal(attrFirst(artifact, 'evidence'), selection.id);
    assert.equal(attrFirst(finding, 'source_wire'), selection.id);
    const proof = turnWireProof(result);
    assert.equal(proof.deliveredTaskResult, true);
    assert.equal(proof.selectedReply.status, 'attributed');
    assert.ok(proof.selectedReply.inputs.includes(attrFirst(selection, 'evidence')));

    const stage = result.stages.find(({ stage }) => stage.startsWith('invocation_to_result input'));
    const frozen = Circuit.fromSop(stage.sop);
    frozen.rewriteWire(selection.id, { value: [writeVal('Aster Qin', 'string')] }, { replace: false });
    frozen.addWire(frozen.makeWire('distractor', 'wire.state_selected', {
      key: 'user_name', value: 'Distractor', origin: 'session', evidence: attrFirst(selection, 'evidence'),
    }, { value: 'string', evidence: 'ref' }));
    const expectedPrograms = Object.fromEntries(result.meta.wireStages.map(({ name, program }) => [name, program.fingerprint]));
    const resumed = runWireTurn(frozen, {
      fromStage: 'invocation_to_result', schemaValidator: synth.schemaValidator, expectedPrograms,
    });
    assert.equal(attrFirst(resumed.circuit.get('reply1'), 'text'), 'Aster Qin');
    assert.equal(attrFirst(resumed.circuit.byType('solve.finding')[0], 'source_wire'), selection.id);
    assert.ok(resumed.stages.every(({ proof }) => proof.replayEqual));

    const source = 'fallbackEvidence';
    frozen.addWire(frozen.makeWire(source, 'syntax.nominal', { head: 'Maren Cato' }, { head: 'string' }));
    frozen.rewriteWire(step.id, { inputs: [`$${source}`] }, { replace: false });
    frozen.rewriteWire(projection.id, {
      source: [`$${source}`], input: [`$${step.id}`, `$${source}`], field: ['head'],
    }, { replace: false });
    const rebound = runWireTurn(frozen, {
      fromStage: 'invocation_to_result', schemaValidator: synth.schemaValidator, expectedPrograms,
    });
    assert.equal(attrFirst(rebound.circuit.get('reply1'), 'text'), 'Maren Cato');
    assert.equal(attrFirst(rebound.circuit.byType('solve.finding')[0], 'source_wire'), source);
    assert.equal(chat.getMemory().wireState.user_name.value, 'Rue Taran');
  } finally {
    await synth.close();
  }
});

for (const nluStrategy of ['hmm-rules', 'spacy']) {
  test(`${nluStrategy} allows pure greetings alongside a state assertion and question`, async () => {
    const synth = await createSynthesizer({ nluStrategy, storage: 'memory' });
    try {
      for (const greeting of ['Hello!', 'HI!!']) {
        const chat = synth.createSession();
        const mixed = await chat.turn(`${greeting} My name is Liora Venn! Who am I?`);
        assert.equal(mixed.reply, 'Liora Venn');
        assert.equal(turnWireProof(mixed).deliveredTaskResult, true);
        assert.equal(chat.getMemory().wireState.user_name.value, 'Liora Venn');
      }

      const chat = synth.createSession();
      for (const text of [
        'Hello! My name is Maren Cato! Open the door. Who am I?',
        'Hello! My name is Maren Cato! What is Petra? Who am I?',
      ]) {
        const unsupported = await chat.turn(text);
        assert.equal(unsupported.meta.status, 'unsupported', text);
        assert.equal(unsupported.circuit.byType('wire.project').length, 0);
        assert.equal(stateDeltas(unsupported).length, 0);
        assert.equal(chat.getMemory().wireState, undefined);
      }
    } finally {
      await synth.close();
    }
  });
}
