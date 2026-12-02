import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { parseSop } from '../../../src/core/sop.mjs';
import { inspectPercentageReply } from './oracle.mjs';

const target = { cohort: 'bare', value: '-7.2' };

function turn(reply, { numerator = -36, denominator = 5, replySource = 'root', status = 'found' } = {}) {
  return {
    reply, meta: { status },
    circuit: new Circuit(parseSop([
      '@node tool.arithmetic op=multiply output=$root root=true',
      '@root tool.arithmetic_value status=found root=true source=$node numerator=' + numerator + ' denominator=' + denominator,
      '@reply chat.reply text=' + JSON.stringify(reply) + ' source=$' + replySource + ' result=found',
    ].join('\n'))),
  };
}

test('numeric score uses exact rational equality on a single bare decimal', () => {
  for (const reply of ['-7.2', '−7.2', '-7.200']) assert.equal(inspectPercentageReply(target, turn(reply)).passed, true);
  for (const reply of ['-7.19', ' -7.2', '-7.2\n', '-7.2%', '-7.2.', '`-7.2`', 'The result is -7.2']) {
    assert.equal(inspectPercentageReply(target, turn(reply)).passed, false);
  }
});

test('a matching displayed number requires a matching linked arithmetic result', () => {
  assert.equal(inspectPercentageReply(target, turn('-7.2', { numerator: -35 })).passed, false);
  assert.equal(inspectPercentageReply(target, turn('-7.2', { replySource: 'node' })).passed, false);
  assert.equal(inspectPercentageReply(target, turn('-7.2', { denominator: 0 })).passed, false);
  assert.equal(inspectPercentageReply(target, turn('-7.2', { status: 'unsupported' })).passed, false);
});

test('an abstention fails when an arithmetic or lookup tool activates', () => {
  const control = { cohort: 'abstain' };
  assert.equal(inspectPercentageReply(control, {
    meta: { status: 'unsupported' }, circuit: new Circuit(),
  }).passed, true);
  for (const observed of ['@call tool.lookup input=$step', '@call tool.arithmetic op=multiply output=$root']) {
    assert.equal(inspectPercentageReply(control, {
      meta: { status: 'unsupported' }, circuit: new Circuit(parseSop(observed)),
    }).passed, false);
  }
});
