import test from 'node:test';
import assert from 'node:assert/strict';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst } from '../src/core/sop.mjs';
import { sessionNames } from '../src/core/session-identity.mjs';
import { createSpellBridge } from '../demo-chat/spell-bridge.mjs';

for (const nluStrategy of ['hmm-rules', 'spacy']) {
  test(`Chat remembers asserted identities across sentences and repeated recall (${nluStrategy})`, async () => {
    const synth = await createSynthesizer({ strategy: 'decision-table', nluStrategy, seed: 7 });
    try {
      const chat = synth.createSession();
      const intro = await chat.turn("Hello! I'm Narev Alcott-Saye! Who are you?");
      assert.match(intro.reply, /Olivaw/);
      assert.equal(chat.getMemory().userName, 'Narev Alcott-Saye');
      assert.deepEqual(intro.circuit.byType('turn.claim').map((claim) => attrFirst(claim, 'val')), ['Narev Alcott-Saye']);

      const correction = await chat.turn('what? i told you that I’m Maëlys O’Connell!');
      assert.deepEqual(correction.circuit.byType('turn.claim').map((claim) => attrFirst(claim, 'val')), ['Maëlys O’Connell']);
      assert.match(correction.reply, /Got it, Maëlys O’Connell/);
      for (let i = 0; i < 2; i++) {
        assert.match((await chat.turn('Who am I?')).reply, /You are Maëlys O’Connell/);
      }
      for (const restatement of [
        'what? i told you that I’m Maëlys O’Connell!',
        "i've already told you my name, my name is Maëlys O’Connell. Can you remember?",
      ]) {
        const result = await chat.turn(restatement);
        assert.match(result.reply, /^(Yes, )?I remember [^.]*Maëlys O’Connell\.$/);
      }

      for (const remark of [
        "I'm not Dario.",
        "I'm tired.",
        "I'm Tired.",
        "I'm a doctor.",
        "I'm a Paris resident.",
        "I'm Dario?",
        "'I'm Dario'",
        'She said, "Hello! I am Dario! Goodbye."',
        "She told you that I'm Dario.",
        'Her name is Dario.',
        "I never said that I'm Dario.",
        "If I'm Dario, who are you?",
      ]) {
        const result = await chat.turn(remark);
        assert.equal(result.circuit.byType('turn.claim').length, 0, remark);
        assert.equal(chat.getMemory().userName, 'Maëlys O’Connell', remark);
      }

      const question = await chat.turn('What is the capital of Romania?');
      assert.match(question.reply, /Bucharest/);
      await chat.turn('My name is "Ida von Aster".');
      assert.match((await chat.turn('What is my name?')).reply, /Ida von Aster/);
    } finally {
      await synth.close();
    }
  });
}

test('CLI spelling and identity clarification use the current and former names from the live session', async () => {
  const spelling = await createSpellBridge();
  const synth = await createSynthesizer({ strategy: 'ensemble', nluStrategy: 'spacy', seed: 7 });
  try {
    const chat = synth.createSession();
    const turn = async (raw) => {
      const { cleanText } = await spelling.check(raw, { names: sessionNames(chat.session) });
      return chat.turn(cleanText);
    };
    const introduction = await turn('Hello! My name is Bibi! Who am i?');
    assert.match(introduction.reply, /your name is Bibi\./);
    assert.equal(introduction.reply.match(/\bBibi\b/g)?.length, 1);
    await turn('Ok, now my name is Bibil');
    assert.deepEqual(sessionNames(chat.session), ['Bibil', 'Bibi']);
    assert.equal((await turn('WHo am i?')).reply, 'You are Bibil.');

    const objection = await turn('No bibi?');
    assert.equal(objection.text, 'No bibi?');
    assert.match(objection.reply, /introduced yourself as Bibi, then.*Bibil/);
    assert.ok(objection.circuit.byType('solve.finding').some((finding) =>
      attrFirst(finding, 'source_wire') === 'discourse:d.user.identity.prior'));
    assert.equal(objection.circuit.byType('turn.claim').length, 0);
    assert.deepEqual(sessionNames(chat.session), ['Bibil', 'Bibi']);

    const checked = await spelling.check('bibil and bibi tehre', { names: sessionNames(chat.session) });
    assert.equal(checked.cleanText, 'bibil and bibi there');
    assert.equal(checked.corrections[0].start, 'bibil and bibi '.length);
    assert.ok(checked.alternatives.every(({ cleanText }) => cleanText.startsWith('bibil and bibi ')));

    assert.match((await turn('What is the capital of Romania?')).reply, /Bucharest/);
    assert.doesNotMatch((await turn('No bibi?')).reply, /introduced yourself|Bibil/);
    assert.equal((await turn('Who am I?')).reply, 'You are Bibil.');

    await turn('My name is Bibi.');
    assert.deepEqual(sessionNames(chat.session), ['Bibi', 'Bibil']);
    assert.equal((await synth.createSession().turn('Who am I?')).circuit.byType('mem.fact').length, 0);
  } finally {
    await synth.close();
    await spelling.close();
  }
});
