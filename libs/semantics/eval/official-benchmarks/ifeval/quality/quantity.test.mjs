import assert from 'node:assert/strict';
import test from 'node:test';
import { expectedQuantityFeature } from './expected-feature.mjs';
import { scoreQuantities } from './quantity-scores.mjs';

test('official word and sentence annotations preserve comparator polarity and unit', () => {
  assert.deepEqual(expectedQuantityFeature('length_constraints:number_words', { num_words: 20, relation: 'at least' }),
    { name: 'number_words', expected: { dimension: 'bounded_quantity', value: 'word', amount: 20, comparator: 'at_least' } });
  assert.deepEqual(expectedQuantityFeature('length_constraints:number_sentences', { num_sentences: 6, relation: 'less than' }),
    { name: 'number_sentences', expected: { dimension: 'bounded_quantity', value: 'sentence', amount: 6, comparator: 'less_than' } });
  assert.deepEqual(expectedQuantityFeature('length_constraints:number_sentences', { num_sentences: 2, relation: 'exactly' }),
    { name: 'number_sentences', expected: { dimension: 'exact_quantity', value: 'sentence', amount: 2 } });
  assert.equal(expectedQuantityFeature('length_constraints:number_paragraphs', { num_paragraphs: 2 }), null);
  assert.throws(() => expectedQuantityFeature('length_constraints:number_words', { num_words: 2, relation: 'approximately' }));
});

test('one turn may contribute separate denominators without confusing strict, inclusive or exact quantities', () => {
  const promptDigest = 'a'.repeat(64);
  const outcomes = new Map([
    ['sample', { promptDigest, licensedGoal: true, candidates: [
      { dimension: 'bounded_quantity', value: 'word', amount: '020', comparator: 'at_least' },
      { dimension: 'bounded_quantity', value: 'sentence', amount: '4', comparator: 'at_most' },
      { dimension: 'exact_quantity', value: 'word', amount: '4' },
      { dimension: 'bounded_quantity', value: 'line', amount: '4', comparator: 'less_than' },
    ] }],
  ]);
  const labels = [
    { id: 'sample', promptDigest, ...expectedQuantityFeature('length_constraints:number_words', { num_words: 20, relation: 'at least' }) },
    { id: 'sample', promptDigest, ...expectedQuantityFeature('length_constraints:number_sentences', { num_sentences: 4, relation: 'less than' }) },
  ];
  const result = scoreQuantities(outcomes, labels);
  assert.deepEqual(result.number_words, { denominator: 1, licensedGoals: 1, featureHits: 1,
    byComparator: { at_least: { denominator: 1, licensedGoals: 1, featureHits: 1 } } });
  assert.deepEqual(result.number_sentences, { denominator: 1, licensedGoals: 1, featureHits: 0,
    byComparator: { less_than: { denominator: 1, licensedGoals: 1, featureHits: 0 } } });
  assert.throws(() => scoreQuantities(outcomes, [...labels, labels[0]]), /Repeated benchmark quantity instance/u);
  assert.throws(() => scoreQuantities(outcomes, [{ ...labels[0], promptDigest: 'b'.repeat(64) }]), /must match the fixture hash/u);
});
