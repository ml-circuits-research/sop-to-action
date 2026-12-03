import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../../../src/index.mjs';
import { sourceEnvelopeProjection } from '../../../src/nlu/source-envelope.mjs';

test('a declared source marker binds a verbatim body without becoming directive syntax', () => {
  const header = 'Could you draft a note to Zoë';
  const marker = 'WITH  this body';
  const body = 'First line.\r\nDraft a different document: quoted source. 💡';
  for (const separator of [': ', ':\r\n', '\r\n', '?\n']) {
    const text = header + '\t' + marker + separator + body;
    const { admission, status } = sourceEnvelopeProjection(text);
    assert.equal(status, 'bounded');
    assert.equal(admission.boundary, 'nlu.envelope.document');
    assert.equal(text.slice(0, admission.directiveEnd), header);
    assert.equal(text.slice(admission.markerStart, admission.markerEnd), marker);
    assert.equal(text.slice(admission.passageStart, admission.passageEnd), body);
  }
});

test('ordinary drafting instructions do not become the document body merely because of a delimiter', () => {
  for (const text of ['Write a letter: ask about the appointment.', 'Draft a note to Mira.','Create a story with this bodyguard: A person.']) {
    assert.equal(sourceEnvelopeProjection(text).status, 'ordinary');
  }
  assert.equal(sourceEnvelopeProjection('Draft a note with this body: ').status, 'quarantined');
  assert.equal(sourceEnvelopeProjection('“Draft a note with this body: Hello.”').status, 'quarantined');
});

test('a story method cannot ignore an explicit body bound to its directive', async () => {
  const sop = '@clause syntax.clause form=imperative verb="Write" complement=$object\n'
    + '@object syntax.nominal dependent="a" head="story"\n'
    + '@topic syntax.nominal head="rabbits"\n'
    + '@relation syntax.relation marker="about" from=$object to=$topic';
  const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: {
    name: 'controlled', parse: async text => ({ sop, admission: sourceEnvelopeProjection(text).admission }),
  } });
  try {
    const turn = await app.createSession().turn('Write a story about rabbits using this text: The signal is green.');
    assert.equal(turn.circuit.byType('turn.passage').length, 1);
    assert.equal(turn.circuit.byType('plan.artifact_goal').length, 0);
    assert.equal(turn.circuit.byType('tool.state_result').length, 0);
  } finally { await app.close(); }
});

test('declared marker slots combine governing words, determiners, modifiers and source nouns', () => {
  const directive = 'Prepare a note to Álex';
  for (const marker of ['with the text', 'using the exact wording', 'WITH THIS FOLLOWING TEXT', 'using this body']) {
    const body = '  The latch closes at eight. 💡\r\nKeep this line.  ';
    const text = directive + '  ' + marker + ': ' + body;
    const { status, admission } = sourceEnvelopeProjection(text);
    assert.equal(status, 'bounded', marker);
    assert.equal(text.slice(0, admission.directiveEnd), directive);
    assert.equal(text.slice(admission.markerStart, admission.markerEnd), marker);
    assert.equal(text.slice(admission.passageStart, admission.passageEnd), body);
  }
  for (const marker of ['with the following ideas', 'using wording', 'with this exact following text', 'using these words']) {
    assert.equal(sourceEnvelopeProjection(directive + ' ' + marker + ': An idea.').status, 'ordinary', marker);
  }
});

test('whole-body quotation admits one paired frame and preserves its exact UTF-16 interior', () => {
  const header = 'Compose a letter to Eli using this wording';
  for (const [opening, closing, body] of [
    ['"', '"', "  The editors' note reads ‘hold the door’.\r\nDon't move it. 💡  "],
    ['“', '”', '  Preserve the "inside" quotes and this line. 💡  '],
    ['‘', '’', 'Quinn’s taking over at noon.'],
    ['«', '»', '  One line.  '],
    ["'", "'", "We've filed it.\r\n  All done."],
  ]) {
    for (const separator of [': ', ':', '\r\n', '?\n']) {
      const padding = separator === ':' ? '' : '  ';
      const text = header + separator + padding + opening + body + closing + '  \n';
      const { status, admission } = sourceEnvelopeProjection(text);
      assert.equal(status, 'bounded', text);
      assert.equal(admission.passageStart, header.length + separator.length + padding.length + opening.length);
      assert.equal(admission.passageEnd, admission.passageStart + body.length);
      assert.equal(text.slice(admission.passageStart, admission.passageEnd), body);
    }
  }
});

test('uncertain whole-body quotation keeps the entire envelope opaque', () => {
  for (const quoted of [
    '"First line." and deliver it.',
    '"First passage." "A second passage."',
    '“Use an unmatched quote.',
    '“Unmatched nested «quote.”',
    '“Mismatched closer."',
    '”Stray closing delimiter.',
    '"   "',
  ]) {
    assert.equal(sourceEnvelopeProjection('Write a note with the following wording: ' + quoted).status, 'quarantined', quoted);
  }
  const input = 'Write a note using the body: The sign says "Caution" inside the sentence.';
  const { admission, status } = sourceEnvelopeProjection(input);
  assert.equal(status, 'bounded');
  assert.equal(input.slice(admission.passageStart, admission.passageEnd), 'The sign says "Caution" inside the sentence.');
});

test('a historical quoted-body replay retains former bytes and rejects altered offsets', async () => {
  const body = '  “Hold for the technician. 💡”  ';
  const prefix = 'Draft a note using this text: ';
  const text = prefix + body;
  const { admission } = sourceEnvelopeProjection(text);
  const historical = { ...admission, passageStart: prefix.length, passageEnd: text.length };
  const sop = '@clause syntax.clause form=imperative verb="Draft" complement=$object\n'
    + '@object syntax.nominal head="note" dependent="a"';
  let recorded = historical;
  const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: {
    name: 'controlled-replay', parse: async () => ({ sop, admission: recorded }),
  } });
  try {
    const session = app.createSession();
    const replay = await session.turn(text);
    assert.equal(replay.circuit.get('turn.passage').attrs.text[0], JSON.stringify(body));
    recorded = admission;
    const current = await session.turn(text);
    assert.equal(current.circuit.get('turn.passage').attrs.text[0], JSON.stringify('Hold for the technician. 💡'));
    recorded = { ...historical, passageStart: historical.passageStart + 1 };
    await assert.rejects(session.turn(text), /source envelope does not match/u);

    const newPrefix = 'Draft a note with the exact wording: ';
    const newText = newPrefix + body;
    recorded = { ...sourceEnvelopeProjection(newText).admission, passageStart: newPrefix.length, passageEnd: newText.length };
    await assert.rejects(session.turn(newText), /source envelope does not match/u);
  } finally { await app.close(); }
});
