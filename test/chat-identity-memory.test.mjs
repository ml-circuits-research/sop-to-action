import test from 'node:test';
import assert from 'node:assert/strict';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst } from '../src/core/sop.mjs';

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
