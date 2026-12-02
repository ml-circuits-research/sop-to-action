import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst } from '../src/core/sop.mjs';
import { AVAILABLE_STRATEGIES, createSynthesizer } from '../src/index.mjs';
import { trySolveMath } from '../src/rewriters/utility-solvers.mjs';

const calculations = [
  ['how much sis 9 plus 12001', '9 + 12001 equals 12,010', '12010'],
  ['but 8 plus 3000 ?', '8 + 3000 equals 3,008', '3008'],
  ['how much is exponential of -1', 'The natural exponential of -1 is 0.3679', '0.3679'],
  ['enumerate the powers of 3 until 81', 'The powers of 3 up to 81 are 1, 3, 9, 27, 81', '1, 3, 9, 27, 81'],
];

test('Arithmetic resolves full expressions, natural exponentials and inclusive powers', () => {
  for (const [query, answer] of calculations) {
    assert.equal(trySolveMath(query), answer, query);
  }
  assert.equal(trySolveMath('What is 1,200 - 2 * (9 minus three)?'), '1,200 - 2 * (9 - 3) equals 1,188');
  assert.equal(trySolveMath('Evaluate -2^2 + 2^-3'), '-2^2 + 2^-3 equals -3.875');
  assert.equal(trySolveMath('How much is the exponential of 5 - 2?'), 'The natural exponential of 5 - 2 is 20.0855');
  assert.equal(trySolveMath('How much is expoential of 3?'), 'The natural exponential of 3 is 20.0855');
  assert.equal(trySolveMath('What is 1% of 6e3?'), '1% of 6,000 is 60');
  assert.equal(trySolveMath('List powers of five up to 70'), 'The powers of 5 up to 70 are 1, 5, 25');
});

test('The arithmetic solver declines invalid operands, overflow and unrelated prose', () => {
  for (const query of [
    '2 plus',
    '2 + 4..',
    '2 + 4..5',
    '4 + 12,00',
    '2 / (3 - 3)',
    '(2^9999)^0',
    'square root of -2',
    'exponential of 10000',
    'enumerate the powers of 1 until 100',
    'list powers of 3 until -10',
    'list powers of 2 until 2^9999',
    'what is an exponential?',
    'I wrote down 4 plus 2 ideas',
    'the powers of 3 until 81 are interesting',
  ]) {
    assert.equal(trySolveMath(query), null, query);
  }
});

test('Chat strategies select the arithmetic finding ahead of generic language interpretations', async (t) => {
  for (const strategy of AVAILABLE_STRATEGIES) {
    await t.test(strategy, async () => {
      const synth = await createSynthesizer({ strategy, nluStrategy: 'hmm-rules', storage: 'memory', seed: 101 });
      try {
        for (const [query, answer, value] of calculations) {
          const result = await synth.createSession().turn(query);
          assert.equal(result.reply, `${answer}.`, query);
          const finding = result.circuit.byType('solve.finding')
            .find((wire) => attrFirst(wire, 'source_shard') === 'utility:math');
          assert.equal(attrFirst(finding, 'val'), value, query);
        }
      } finally {
        await synth.close();
      }
    });
  }
});
