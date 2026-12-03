import assert from 'node:assert/strict';
import test from 'node:test';
import { attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { readFileSync } from 'node:fs';
import { sourceEnvelopeProjection } from '../../../src/nlu/source-envelope.mjs';

test('transformation openers share a family with one source boundary owner', () => {
  const world = new URL('../../../knowledge/stages/admission/source-envelope.sop', import.meta.url);
  const members = parseSop(readFileSync(world, 'utf8')).filter(wire =>
    wire.type === 'nlu.source_envelope' && attrValues(wire, 'family').includes('transform'));
  assert.deepEqual(members.map(({ id }) => id), ['nlu.envelope.edit', 'nlu.envelope.reshape']);
  const openers = members.flatMap(member => attrValues(member, 'verb'));
  assert.equal(openers.length, new Set(openers).size);
  assert.ok(openers.includes('format'));
  assert.ok(openers.includes('rewrite'));
});

test('format and rewrite preserve directive and passage offsets across layouts', () => {
  const payload = 'Launch 🛰️ at 12:30. Log the event.\r\n';
  for (const [directive, separator, boundary] of [
    ['Can you format this passage as bullet points', '?\r\n', 'reshape'],
    ['Format this list into one paragraph', ':\r\n', 'reshape'],
    ['Reformat these lines into a paragraph', '\n', 'reshape'],
    ['Turn these sentences into bullet points', ': ', 'reshape'],
    ['Rewrite the passage as bullet points', ': ', 'edit'],
    ['Rewrite the following in a formal tone', ': ', 'edit'],
  ]) {
    const text = directive + separator + payload;
    assert.deepEqual(sourceEnvelopeProjection(text), {
      status: 'bounded',
      admission: {
        type: 'source_envelope',
        boundary: 'nlu.envelope.' + boundary,
        directiveEnd: directive.length,
        passageStart: directive.length + separator.length,
        passageEnd: text.length,
      },
    });
  }
});

test('opening vocabulary alone cannot assign a passage', () => {
  for (const text of [
    'Format this list into one paragraph.',
    'Explain what “Format this list into one paragraph” means.',
    'Rewrite the following in a formal tone.',
    'Reformat it.',
  ]) {
    assert.deepEqual(sourceEnvelopeProjection(text), { status: 'ordinary' });
  }
  assert.deepEqual(sourceEnvelopeProjection('Format this list:Close the valve.'), { status: 'quarantined' });
});
