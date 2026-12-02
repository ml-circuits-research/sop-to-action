import test from 'node:test';
import assert from 'node:assert/strict';
import { createSynthesizer } from '../src/index.mjs';
import { resolvedConstraints } from '../src/knowledge/preferences.mjs';

test('ordinary chat carries resolved session preferences to the strategy and keeps sessions isolated', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', nluStrategy: 'hmm-rules', seed: 101 });
  try {
    const chat = synth.createSession();
    await chat.turn('No more questions, please.');
    await chat.turn('Keep it brief.');
    const first = await chat.turn('Can ducks swim?');
    const before = resolvedConstraints(first.circuit);
    assert.equal(before.get('max_sentences')?.val, '2');
    assert.equal(before.get('max_sentences')?.sourceLayer, 'session');
    assert.equal(before.get('pref.followups')?.val, 'false');

    await chat.turn('Answer in more detail from now on.');
    const second = await chat.turn('Can penguins fly?');
    const after = resolvedConstraints(second.circuit);
    assert.equal(after.get('max_sentences')?.val, '6');
    assert.equal(after.get('pref.followups')?.val, 'false');
    assert.equal(chat.getMemory().prefs['pref.followups'], 'false');

    await chat.turn('You can ask follow-up questions again.');
    const enabled = await chat.turn('Can ducks swim?');
    assert.equal(resolvedConstraints(enabled.circuit).get('pref.followups')?.val, 'true');
    assert.equal(resolvedConstraints(enabled.circuit).get('max_sentences')?.val, '6');

    const fresh = await synth.createSession().turn('Can ducks swim?');
    assert.equal(resolvedConstraints(fresh.circuit).get('max_sentences')?.sourceLayer, 'global');
    assert.notEqual(resolvedConstraints(fresh.circuit).get('pref.followups')?.val, 'false');
  } finally {
    await synth.close();
  }
});

test('a leading preference sentence leaves the following question available to every strategy', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', seed: 101 });
  try {
    const scoped = 'For this reply, answer in one word. Can penguins fly?';
    const { results } = await synth.compareTurn(scoped);
    for (const result of results) assert.equal(result.reply.toLowerCase(), 'no', result.strategy);

    const chat = synth.createSession();
    const mixed = await chat.turn('From now on answer in one word. For this question, answer normally: Can penguins fly?');
    assert.match(mixed.reply, /penguins? cannot fly/i);
    assert.equal(resolvedConstraints(mixed.circuit).get('pref.answer_format')?.val, 'normal');
    assert.equal(chat.getMemory().prefs['pref.answer_format'], 'one_word');
    assert.equal((await chat.turn('Can ducks swim?')).reply.toLowerCase(), 'yes');
  } finally {
    await synth.close();
  }
});
