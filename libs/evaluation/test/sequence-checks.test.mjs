import assert from 'node:assert/strict';
import test from 'node:test';
import { sequenceChecks } from '../../../eval/external/sequence-checks.mjs';

test('finite difference checks retain order, signs, and repeated entries', () => {
  const prompt = 'rate of change [8, 4, 0, 3]';
  const score = reply => sequenceChecks(prompt, reply, 'answered')[0].ok;
  assert.equal(score('The differences are −4, −4, 3.'), true);
  assert.equal(score('3, −4, −4'), false);
  assert.equal(score('−4, 3'), false);
  assert.equal(score('Could you clarify the spacing?'), null);
  assert.deepEqual(sequenceChecks('Calculate annual growth from [8,4,0,3]', '', 'unsupported'), []);
});

test('extrapolation value and explicit model assumption have separate verdicts', () => {
  const q = "The original sequence [1 4 9 16 25] starts with x value of 1. What's the 100th value?";
  const score = reply => sequenceChecks(q, reply, 'answered').map(c => c.ok);
  assert.deepEqual(score('If the quadratic pattern continues, the formula gives 10000.'), [true,true]);
  assert.deepEqual(score('10000'), [true,false]);
  assert.deepEqual(score('If the linear pattern continues, the answer is 42.'), [false,true]);
  assert.deepEqual(sequenceChecks(q.replace('25]', '27]'), '42','answered'), []);
});
