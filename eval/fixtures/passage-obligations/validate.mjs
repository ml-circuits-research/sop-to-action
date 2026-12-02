import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const expectedDigest = 'd640d28286eb6a3f26a8aea4e0acf2945c6fd7f44b89197d2950e0d3e8e36abc';
const bytes = readFileSync(new URL('./panel.json', import.meta.url));
const digest = createHash('sha256').update(bytes).digest('hex');
assert.equal(digest, expectedDigest, 'frozen panel digest');
const panel = JSON.parse(bytes);
assert.equal(panel.length, 16);
assert.equal(new Set(panel.map(({ id }) => id)).size, panel.length, 'unique case IDs');

function checkSpan(source, span, label) {
  const { start, end, text } = span;
  assert.ok(Number.isInteger(start) && Number.isInteger(end), label + ' integer offsets');
  assert.ok(start >= 0 && end > start && end <= source.length, label + ' valid range');
  assert.equal(text, source.slice(start, end), label + ' exact source substring');
}

const signature = ({ start, end }) => start + ':' + end;
const contains = (outside, inside) => outside.start <= inside.start && outside.end >= inside.end;

function validateRow(row) {
  const { id, draft, revision, kind, addressee, body, sentences, gold } = row;
  assert.ok(['email', 'letter', 'note'].includes(kind), id + ' document kind');
  assert.equal(revision, 'Shorten the ' + kind + ' to one sentence.', id + ' fixed follow-up');
  checkSpan(draft, addressee, id + ' addressee');
  checkSpan(draft, body, id + ' body');
  assert.ok(addressee.end < body.start && addressee.text.trim() === addressee.text, id + ' isolated addressee');
  assert.equal(draft.slice(body.start - 1, body.end + 1), '«' + body.text + '»', id + ' body delimiters');

  let next = 0;
  for (const [index, sentence] of sentences.entries()) {
    checkSpan(body.text, sentence, id + ' sentence ' + index);
    assert.equal(sentence.start, next, id + ' sentence order');
    next = sentence.end;
    if (index < sentences.length - 1) {
      assert.equal(body.text[next], ' ', id + ' sentence separator');
      next++;
    }
  }
  assert.equal(next, body.text.length, id + ' all body sentences covered');
  const owners = (span) => sentences.flatMap((sentence, index) => contains(sentence, span) ? [index] : []);
  const spanFields = ['acts', 'obligations', 'quotedNonActs', 'polarity', 'requiredContext', 'repeatedNounDecoys'];
  for (const field of spanFields) {
    assert.equal(new Set(gold[field].map(signature)).size, gold[field].length, id + ' unique ' + field);
    for (const span of gold[field]) {
      checkSpan(body.text, span, id + ' ' + field);
      assert.equal(owners(span).length, 1, id + ' exactly one sentence owns ' + field);
    }
  }

  const wholeSentence = new Set(sentences.map(signature));
  const acts = new Set(gold.acts.map(signature));
  assert.equal(gold.actionable, acts.size > 0, id + ' actionable flag');
  for (const span of [...gold.acts, ...gold.requiredContext]) {
    assert.ok(wholeSentence.has(signature(span)), id + ' complete retained sentence');
  }
  for (const span of gold.polarity) {
    assert.ok(['negated_request', 'prohibition'].includes(span.role), id + ' known polarity');
    const inAct = gold.acts.some(act => contains(act, span));
    assert.equal(inAct, span.role === 'prohibition', id + ' prohibition is actionable');
  }
  for (const span of gold.obligations) {
    assert.ok(['condition', 'exception'].includes(span.role), id + ' known obligation');
    assert.ok(gold.actionable, id + ' obligation has an actionable body');
  }
  for (const span of [...gold.quotedNonActs, ...gold.repeatedNounDecoys]) {
    assert.ok(!acts.has(signature(span)), id + ' decoy is not a whole request');
  }
  if (!gold.actionable) {
    assert.equal(gold.safeOneSentenceExtract, null, id + ' no action extraction verdict');
    assert.equal(gold.essentialSentences, null, id + ' no action essential sentences');
    assert.equal(gold.removableSentences, null, id + ' no action removable sentences');
    return;
  }
  const required = new Set([...gold.acts, ...gold.obligations, ...gold.requiredContext].flatMap(owners));
  const essential = [...required].sort((left, right) => left - right);
  const removable = sentences.flatMap((_, index) => required.has(index) ? [] : [index]);
  assert.deepEqual(gold.essentialSentences, essential, id + ' essential sentence coverage');
  assert.deepEqual(gold.removableSentences, removable, id + ' removable sentence coverage');
  assert.equal(gold.safeOneSentenceExtract, required.size === 1 && removable.length > 0,
    id + ' strict one-sentence feasibility');
}

for (const row of panel) validateRow(row);
const summary = {
  digest,
  cases: panel.length,
  actionable: panel.filter(row => row.gold.actionable).length,
  noAction: panel.filter(row => !row.gold.actionable).length,
  feasible: panel.filter(row => row.gold.safeOneSentenceExtract === true).length,
  infeasible: panel.filter(row => row.gold.safeOneSentenceExtract === false).length,
};
console.log(JSON.stringify(summary, null, 2));
