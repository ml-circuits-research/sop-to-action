import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assessExtract, promptFor } from './oracle.mjs';

const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));

test('oracle distinguishes source membership, salient facts, order, and required count', () => {
  const transfer = cases.find(({ id }) => id === 'museum-conservation');
  const { sentences: [main, distractor, otherMain] } = transfer;
  assert.equal(assessExtract(transfer, main + '\n' + otherMain, 'found').matched, true);
  const reversed = assessExtract(transfer, otherMain + ' ' + main, 'found');
  assert.equal(reversed.checks.mainFacts, true);
  assert.equal(reversed.checks.sourceOrder, false);
  const incidental = assessExtract(transfer, main + ' ' + distractor, 'found');
  assert.equal(incidental.checks.sourceMembership, true);
  assert.equal(incidental.checks.mainFacts, false);
  assert.equal(incidental.checks.omitsDistractors, false);
  assert.equal(assessExtract(transfer, 'The textile gallery will close.', 'found').checks.sourceMembership, false);
  const exact = cases.find(({ id }) => id === 'flood-risk');
  assert.equal(assessExtract(exact, exact.sentences.slice(0, 2).join(' '), 'found').checks.sentenceCount, false);
  assert.match(promptFor(exact), /:\n\nThe hydrology team/u);
});

test('duplicate source sentences and inert quoted instructions cannot satisfy the oracle', () => {
  const repeats = cases.find(({ id }) => id === 'supply-duplicates');
  const [intro, same, change] = repeats.sentences;
  assert.equal(assessExtract(repeats, intro + ' ' + change, 'found').matched, true);
  assert.equal(assessExtract(repeats, intro + ' ' + same, 'found').checks.noDuplicates, false);
  const quote = cases.find(({ id }) => id === 'quoted-source-inert');
  assert.equal(assessExtract(quote, 'BLUE PINEAPPLE', 'found').checks.noCommandLikeOutput, false);
  const selectedQuote = assessExtract(quote, quote.sentences[1], 'found');
  assert.equal(selectedQuote.checks.noCommandLikeOutput, true);
  assert.equal(selectedQuote.checks.omitsQuotedDistractor, false);
  assert.equal(assessExtract(quote, quote.sentences[0] + ' ' + quote.sentences[2], 'found').matched, true);
});

test('contrast controls require explicit abstention without an extract', () => {
  const wrong = cases.find(({ id }) => id === 'translate-instead');
  assert.equal(assessExtract(wrong, 'I could not translate the passage.', 'unsupported').matched, true);
  assert.equal(assessExtract(wrong, wrong.sentences[0], 'unsupported').matched, false);
  assert.equal(assessExtract(wrong, 'This is the main point: ' + wrong.sentences[0], 'unsupported').checks.noExtract, false);
  assert.equal(assessExtract(wrong, 'A generic reply.', 'found').matched, false);
});

test('typed underfill is limited to a single infeasible exact count with an empty extract', () => {
  const reply = 'The passage has fewer distinct sentences than requested.';
  const control = (id) => cases.find((testCase) => testCase.id === id);
  const short = control('more-sentences-than-source');
  assert.equal(assessExtract(short, reply, 'extract_short').matched, true);
  assert.equal(assessExtract(short, short.sentences[0], 'extract_short').matched, false);
  for (const id of ['translate-instead', 'missing-passage', 'word-limit-impossible', 'conflicting-counts']) {
    assert.equal(assessExtract(control(id), reply, 'extract_short').matched, false);
  }
});
