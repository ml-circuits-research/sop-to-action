import test from 'node:test';
import assert from 'node:assert/strict';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst } from '../src/core/sop.mjs';

test('standalone standing preferences get a brief acknowledgment while mixed turns answer the request', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', nluStrategy: 'hmm-rules', seed: 101 });
  try {
    const chat = synth.createSession();
    for (const declaration of [
      'Keep it brief.',
      'From now on, answer in one word.',
      'From now on, answer normally.',
    ]) {
      const { reply } = await chat.turn(declaration);
      assert.match(reply, /^(?:Got it|Understood|Noted)[.!]?$/i);
    }

    const math = await chat.turn('Keep it brief. What is 20% of 250?');
    assert.match(math.reply, /\b50\b/);
    const proofread = await chat.turn('Keep it brief. Proofread: The grass is green.');
    assert.equal(proofread.reply, 'The grass is green.');
    for (const { circuit } of [math, proofread]) {
      assert.ok(!circuit.byType('solve.finding').some((finding) => attrFirst(finding, 'attr') === 'ack_preference'));
    }
  } finally {
    await synth.close();
  }
});
