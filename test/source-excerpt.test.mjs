import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { selectSourceExcerpt } from '../src/runtime/source-excerpt.mjs';

function excerpt(text, { limit = 2, bound = limit, field = 'value', maxChars = 50000,
  maxSentences = 256, maxLimit = 99, scope, extra = '', encoded = JSON.stringify(text) } = {}) {
  const [record, ...rest] = parseSop(`
@source kb.record value=${encoded} ${extra}
@lookup tool.result
@bound fixture.bound unit=sentence min=${limit} max=${bound}
@policy cnl.excerpt_policy method=first_distinct field=${field} max_chars=${maxChars} max_sentences=${maxSentences} max_limit=${maxLimit} ${scope ? 'scope=' + scope : ''}
@excerpt cnl.source_excerpt input=$lookup input=$source input=$bound input=$policy lookup=$lookup source=$source bound=$bound policy=$policy
`);
  const { add } = selectSourceExcerpt([...rest.slice(0, -1), record], rest.at(-1));
  const result = add.at(-1);
  assert.equal(attrFirst(result, 'lookup'), 'lookup');
  assert.equal(attrFirst(result, 'source'), 'source');
  assert.equal(attrFirst(result, 'bound'), 'bound');
  assert.deepEqual(attrValues(result, 'span'), add.slice(0, -1).map(({ id }) => id));
  return { result, spans: add.slice(0, -1) };
}

test('literal duplicates retain only the earliest occurrence, in source order with exact offsets', () => {
  const source = ' \tDr. Jean saw 🔬 material.\nDr. Jean saw 🔬 material. “It measured 1.5 mm.” A clipped fragment';
  const { result, spans } = excerpt(source);
  assert.equal(attrFirst(result, 'status'), 'excerpt_found');
  assert.equal(attrFirst(result, 'text'), 'Dr. Jean saw 🔬 material. “It measured 1.5 mm.”');
  for (const span of spans) {
    const text = attrFirst(span, 'text');
    assert.equal(attrFirst(span, 'source'), 'source');
    assert.equal(attrFirst(span, 'start'), String(source.indexOf(text)));
    assert.equal(attrFirst(span, 'end'), String(source.indexOf(text) + text.length));
  }
  const variant = excerpt('The reading fell. THE READING FELL.');
  assert.equal(attrFirst(variant.result, 'status'), 'excerpt_found');
});

test('incomplete terminal material cannot fill a budget and earlier unpunctuated qualifiers invalidate', () => {
  for (const [source, status] of [
    ['Only once. Only once. Incomplete terminal', 'excerpt_short'],
    ['Only once', 'excerpt_short'],
    ['', 'excerpt_short'],
    ['Only during the trial\nThe device worked. The log was saved.', 'excerpt_invalid'],
    ['The device worked.\nUnless interrupted\nThe log was saved.', 'excerpt_invalid'],
    ['The device worked. \u0000 The log was saved.', 'excerpt_invalid'],
  ]) {
    const { result, spans } = excerpt(source);
    assert.equal(attrFirst(result, 'status'), status, source);
    assert.deepEqual(spans, []);
    assert.equal(attrFirst(result, 'text'), undefined);
  }
});

test('field policies and caps are explicit and malformed range or source fields cannot authorize text', () => {
  const source = 'First report. Second report.';
  for (const [options, status] of [
    [{ maxChars: 8 }, 'excerpt_limit'],
    [{ maxSentences: 1 }, 'excerpt_limit'],
    [{ maxLimit: 1 }, 'excerpt_limit'],
    [{ limit: 100 }, 'excerpt_invalid'],
    [{ bound: 1 }, 'excerpt_invalid'],
    [{ field: 'missing' }, 'excerpt_invalid'],
    [{ extra: 'value="A second field value."' }, 'excerpt_invalid'],
    [{ encoded: '$other' }, 'excerpt_invalid'],
    [{ extra: 'summary="A different claim. A second claim."' , field: 'summary' }, 'excerpt_found'],
  ]) {
    const { result, spans } = excerpt(source, options);
    assert.equal(attrFirst(result, 'status'), status, JSON.stringify(options));
    if (status === 'excerpt_found') {
      assert.equal(attrFirst(result, 'text'), 'A different claim. A second claim.');
    } else {
      assert.deepEqual(spans, []);
      assert.equal(attrFirst(result, 'text'), undefined);
    }
  }
});

test('a sentence interval uses available distinct complete spans within source and method limits', () => {
  const input = 'First report. First report. Second report. Third report.';
  for (const [options, output] of [
    [{ limit: 1, bound: 2 }, 'First report. Second report.'],
    [{ limit: 1, bound: 4 }, 'First report. Second report. Third report.'],
    [{ limit: 1, bound: 4, maxLimit: 1 }, 'First report.'],
  ]) {
    const { result, spans } = excerpt(input, options);
    assert.equal(attrFirst(result, 'text'), output);
    assert.equal(spans.length, output.split('.').length - 1);
  }
  assert.equal(attrFirst(excerpt(input, { limit: 4, bound: 5 }).result, 'status'), 'excerpt_short');
});

test('first-paragraph policy applies its budget only to the lead and retains exact record offsets', () => {
  const lead = 'First report. Second report.';
  const text = ' \r\n\r\n\t' + lead + '\r\n   \r\n' + 'Section heading\nIncomplete text\n'.repeat(300);
  const { result, spans } = excerpt(text, { scope: 'first_paragraph', maxChars: lead.length, maxSentences: 2 });
  assert.equal(attrFirst(result, 'status'), 'excerpt_found');
  assert.equal(attrFirst(result, 'text'), lead);
  assert.deepEqual(spans.map(span => text.slice(Number(attrFirst(span, 'start')), Number(attrFirst(span, 'end')))),
    ['First report.', 'Second report.']);
  assert.equal(attrFirst(spans[0], 'start'), String(text.indexOf('First report.')));
  assert.equal(attrFirst(excerpt(text, { scope: 'first_paragraph', maxChars: lead.length - 1 }).result, 'status'), 'excerpt_limit');
});

test('first-paragraph policy rejects unpunctuated headings and partial leading material', () => {
  for (const text of [
    'Opening heading\n\nFirst report. Second report.',
    'Opening heading\nFirst report. Second report.',
    'First report. Incomplete lead\n\nSecond report.',
    '\u000BFirst report. Second report.\n\nA later paragraph.',
  ]) {
    const { result, spans } = excerpt(text, { scope: 'first_paragraph', limit: 1, bound: 2 });
    assert.equal(attrFirst(result, 'status'), 'excerpt_invalid');
    assert.deepEqual(spans, []);
  }
});
