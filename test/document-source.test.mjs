import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { sourceEnvelopeProjection } from '../src/nlu/source-envelope.mjs';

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
