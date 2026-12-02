import assert from 'node:assert/strict';
import test from 'node:test';
import { applySpans, matchesIndependentEdit, ownsPassage } from './oracle.mjs';
import { detectHoldout } from './holdout.mjs';
import { detectRegisterEdit } from './selection.mjs';

test('independently replays exact source edits and rejects overlap or stale originals', () => {
  const source = "We can't attend.";
  const span = { start: 3, end: 8, original: "can't", replacement: 'cannot' };
  assert.equal(applySpans(source, [span]), 'We cannot attend.');
  assert.equal(applySpans(source, [span, span]), null);
  assert.equal(applySpans(source, [{ ...span, original: 'cant' }]), null);
  assert.equal(applySpans(source, [{ ...span, end: 19 }]), null);
});

test('independent gold does not reward whitespace, negation loss, or omitted facts', () => {
  const expand = { operation: 'expand', source: "We can't attend.", answers: ['We cannot attend.'] };
  assert.equal(matchesIndependentEdit(expand, 'We cannot attend.'), true);
  assert.equal(matchesIndependentEdit(expand, '  We can\'t attend.'), false);
  assert.equal(matchesIndependentEdit(expand, 'We can attend.'), false);
  const formal = { operation: 'register', source: 'Hey, send the signed form on Friday.', required: [['signed form'], ['Friday']],
    remove: ['hey'], professionalMarkers: ['please'] };
  assert.equal(matchesIndependentEdit(formal, 'Please send the signed form on Friday.'), true);
  assert.equal(matchesIndependentEdit(formal, 'Please send the document on Friday.'), false);
});

test('selection separates explicit contraction expansion from other modes and checks tight source bounds', () => {
  assert.deepEqual(detectRegisterEdit("Please expand all contractions:\nWe won't start before noon.")?.kinds, ['contractions']);
  assert.equal(detectRegisterEdit("Please expand all contractions:\nWe won't start before noon.")?.explicitExpansion, true);
  assert.deepEqual(detectRegisterEdit('Rewrite this in a formal tone: Please return tomorrow.')?.kinds, ['register']);
  assert.equal(detectRegisterEdit('Write a new letter in a formal tone.'), null);
  assert.equal(detectRegisterEdit("Don't expand contractions: We won't start tomorrow."), null);
  assert.equal(detectRegisterEdit('The note says “Expand the contractions: We will return tomorrow.”'), null);
});

test('natural source ownership ignores only exterior whitespace and requires exact offsets', () => {
  const prompt = 'Rewrite this formally:  We cannot attend.  ';
  const start = prompt.indexOf('  We');
  const passage = prompt.slice(start);
  assert.equal(ownsPassage('We cannot attend.', prompt, passage, start, prompt.length, true), true);
  assert.equal(ownsPassage('We cannot attend.', prompt, passage, start, prompt.length), false);
  assert.equal(ownsPassage('We cannot attend.', prompt, passage, start + 1, prompt.length, true), false);
  assert.equal(ownsPassage('We   cannot attend.', prompt, passage, start, prompt.length, true), false);
});

test('broader holdout admits genuine edit screening from both source orders', () => {
  const top = detectHoldout('Could you reword this for a professional tone?\nWe should return the keys on Thursday.');
  assert.deepEqual(top?.kinds, ['register']);
  assert.equal(top?.form, 'directive_first');
  const bottom = detectHoldout('We should return the keys on Thursday.\n\nPlease reword this to make it more concise.');
  assert.deepEqual(bottom?.kinds, ['concise']);
  assert.equal(bottom?.form, 'directive_last');
  assert.equal(detectHoldout('Write a new memo in a professional tone.'), null);
});
