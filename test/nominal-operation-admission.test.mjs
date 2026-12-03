import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { sourceEnvelopeProjection, verifySourceEnvelope } from '../src/nlu/source-envelope.mjs';

const payload = 'The 🛰️ launched at 12:30. Give the team the log.\r\n';

test('declared nominal result and source selectors preserve the whole directive and exact payload', () => {
  for (const [directive, separator] of [
    ['Give me a one-sentence summary of the notice below', ': '],
    ['Please give a summary of the following passage in two sentences', '\n'],
    ['Could you provide me with a summary of this text', '?\r\n'],
    ['Provide a two-bullet list of this passage', ':\r\n'],
    ['Give me a 23-sentence summary of this text', ':\t'],
    ['Provide a 99-bullet list of the report below', ': '],
    ['Give me a summary of the following', ': '],
    ['Give me a summary of the report', ': '],
    ['Give me a summary of this', ': '],
    ['Give me a summary of this in two sentences', ': '],
    ['Could you give me a summary of the note that follows in a single sentence', '?\r\n'],
  ]) {
    const text = directive + separator + payload;
    const expected = {
      type: 'source_envelope', boundary: 'nlu.envelope.nominal_operation',
      directiveEnd: directive.length, passageStart: directive.length + separator.length, passageEnd: text.length,
    };
    assert.deepEqual(sourceEnvelopeProjection(text), { status: 'bounded', admission: expected });
    assert.deepEqual(verifySourceEnvelope(text, expected), expected);
    assert.equal(text.slice(expected.passageStart, expected.passageEnd), payload);
    assert.equal(verifySourceEnvelope(text, { ...expected, passageStart: expected.passageStart + 1 }), null);
  }
});

test('unrelated give and provide requests do not claim the supplied-source boundary', () => {
  for (const text of [
    'Give me a summary of World War II: causes and effects.',
    'Give me an example of this phrase: break the ice.',
    'Give me a list of this passage: ' + payload,
    'Give me a summary about this text: ' + payload,
    'Provide me with a list of cities below: Lisbon, Oslo.',
    'Give me a summary of the second report: ' + payload,
    'Give me a summary of thisism: ' + payload,
    'Provide a five-bullet list of countries: ' + payload,
    'Explain what “give me a summary of this article” means.',
    'Give me a summary of this message.',
    'I would like you to provide a summary of the following passage: ' + payload,
  ]) {
    assert.deepEqual(sourceEnvelopeProjection(text), { status: 'ordinary' }, text);
  }
  assert.deepEqual(sourceEnvelopeProjection('Give me a summary of this report:Missing separator whitespace.'), {
    status: 'quarantined',
  });
});

test('measured bullet-list frames admit compound and separate quantities without consuming the header', () => {
  for (const [directive, separator] of [
    ['Give me a two-item bullet list of the notice', ': '],
    ['Provide me with a two-point bullet list from this text', '\n'],
    ['Can you provide a 71-point bullet list of the following report', '?\r\n'],
    ['Please give a bullet list of exactly three points from the following notice', ':\r\n'],
    ['Give me a bullet list of 23 items from the report below', ': '],
    ['Give me a bullet list of three bullets from this', ':\t'],
  ]) {
    const text = directive + separator + payload;
    const { status, admission } = sourceEnvelopeProjection(text);
    assert.equal(status, 'bounded', directive);
    assert.equal(admission.boundary, 'nlu.envelope.nominal_operation');
    assert.equal(text.slice(0, admission.directiveEnd), directive);
    assert.equal(text.slice(admission.passageStart, admission.passageEnd), payload);
    assert.deepEqual(verifySourceEnvelope(text, admission), admission);
  }
});

test('quantity words and a delimiter alone do not establish the bullet-list source frame', () => {
  for (const directive of [
    'Give me a two-item list of the report',
    'Give me a two-point list of the report',
    'Give me a two-sentence bullet list of this report',
    'Give me a bullet list of exactly three quotations from the following',
    'Give me a bullet list of exactly three points about France',
    'Give me a bullet list of exactly three points from Europe',
    'Give me a bullet list of at most three points from this report',
    'Give me a bullet list of 0 points from this report',
    'Give me a 100-point bullet list of this report',
  ]) {
    assert.deepEqual(sourceEnvelopeProjection(directive + ': ' + payload), { status: 'ordinary' }, directive);
  }
});

test('an exact quantity after the supplied source admits the full directive across forward selectors', () => {
  for (const [directive, separator] of [
    ['Give me a bullet list of this with two points', ': '],
    ['Give a bullet list of this note in exactly 3 lines', ':\r\n'],
    ['Provide a bullet list of the following with two items', '\n'],
    ['Can you provide me with a bullet list of the following report in three bullets', '?\r\n'],
    ['Give me a bullet list from the report below with two points', ':\t'],
    ['Provide a bullet list of the report in two points without changing the wording', ': '],
  ]) {
    const text = directive + separator + payload;
    const expected = {
      type: 'source_envelope', boundary: 'nlu.envelope.nominal_operation',
      directiveEnd: directive.length, passageStart: directive.length + separator.length, passageEnd: text.length,
    };
    assert.deepEqual(sourceEnvelopeProjection(text), { status: 'bounded', admission: expected }, directive);
    assert.deepEqual(verifySourceEnvelope(text, expected), expected);
    assert.equal(text.slice(expected.passageStart, expected.passageEnd), payload);
  }
});

test('an uncounted list or an unrelated qualifier cannot enable the after-source admission gate', () => {
  for (const directive of [
    'Give me a bullet list of this',
    'Give me a bullet list of the following report',
    'Give me a list of this note in two points',
    'Give me a bullet list of this note about the launch with two points',
    'Give me a bullet list of the report above with two points',
    'Give me a bullet list of this note with wording unchanged',
    'Give me a bullet list of this note with at most two points',
    'Give me a bullet list of this note with two paragraphs',
    'Give me a bullet list of reports from Europe with two points',
  ]) {
    assert.deepEqual(sourceEnvelopeProjection(directive + ': ' + payload), { status: 'ordinary' }, directive);
  }
});

test('existing summary, editing, reshape and document snapshots preserve their source bounds', () => {
  for (const [directive, sourceDirective, boundary] of [
    ['Summarize this passage', 'Summarize this passage', 'extract'],
    ['Rewrite this passage in a formal style', 'Rewrite this passage in a formal style', 'edit'],
    ['Format this passage as two bullets', 'Format this passage as two bullets', 'reshape'],
    ['Write an email using this text', 'Write an email', 'document'],
  ]) {
    const text = directive + ': ' + payload;
    const expected = {
      type: 'source_envelope', boundary: 'nlu.envelope.' + boundary, directiveEnd: sourceDirective.length,
      passageStart: directive.length + 2, passageEnd: text.length,
      ...(boundary === 'document' && { markerStart: sourceDirective.length + 1, markerEnd: directive.length }),
    };
    assert.deepEqual(verifySourceEnvelope(text, expected), expected);
  }
});

test('admitting a deictic prefix leaves actual source and count authorization to planning', async (t) => {
  const body = 'First, check the lights. Then report the result.';
  const cases = [
    ['Give me a summary of this in two sentences', [
      '@source syntax.nominal head="this"',
      '@budget syntax.relation from=$directive to=$count marker="in"',
      '@count syntax.nominal dependent="two" head="sentences"',
    ], true],
    ['Give me a summary of this rumor', [
      '@source syntax.nominal dependent="this" head="rumor"',
    ], false],
  ];
  const frame = [
    '@directive syntax.clause form=imperative verb="Give" complement=$recipient complement=$operation',
    '@recipient syntax.nominal head="me"',
    '@operation syntax.nominal dependent="a" head="summary"',
    '@of syntax.relation from=$operation to=$source marker="of"',
  ];
  const syntaxes = new Map(cases.map(([header, syntax]) => [header + ': ' + body, [...frame, ...syntax].join('\n')]));
  const app = await createSynthesizer({
    storage: 'memory',
    nluReader: {
      async parse(text) {
        return { status: 'ok', sop: syntaxes.get(text), admission: sourceEnvelopeProjection(text).admission };
      },
      async close() {},
    },
  });
  t.after(() => app.close());
  for (const [header, , expected] of cases) {
    const text = header + ': ' + body;
    assert.equal(sourceEnvelopeProjection(text).status, 'bounded');
    const turn = await app.createSession().turn(text, { captureOutputTypes: true });
    const execution = turn.stages.find(({ name }) => name === 'tool_execution');
    assert.equal(execution.outputTypes.includes('tool.extract_result'), expected);
    if (expected) assert.equal(turn.reply, body);
  }
});
