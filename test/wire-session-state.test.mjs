import test from 'node:test';
import assert from 'node:assert/strict';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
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
