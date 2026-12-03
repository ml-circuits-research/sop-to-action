import assert from 'node:assert/strict';

export function expectedFeature(tag, args) {
  if (tag === 'detectable_format:json_format') {
    assert.deepEqual(args, {});
    return { dimension: 'format', value: 'json' };
  }
  if (tag === 'length_constraints:number_paragraphs') {
    assert.deepEqual(Object.keys(args), ['num_paragraphs']);
    assert.ok(Number.isSafeInteger(args.num_paragraphs) && args.num_paragraphs > 0);
    return { dimension: 'exact_quantity', value: 'paragraph', amount: args.num_paragraphs };
  }
  return null;
}

const quantityTags = new Map([
  ['length_constraints:number_words', ['number_words', 'num_words', 'word']],
  ['length_constraints:number_sentences', ['number_sentences', 'num_sentences', 'sentence']],
]);
const comparators = new Map([
  ['at least', 'at_least'], ['more than', 'greater_than'], ['greater than', 'greater_than'],
  ['at most', 'at_most'], ['less than', 'less_than'], ['fewer than', 'less_than'],
]);
const exact = new Set(['equal to', 'exactly']);

export function expectedQuantityFeature(tag, args) {
  const declaration = quantityTags.get(tag);
  if (!declaration) return null;
  const [name, field, value] = declaration;
  assert.deepEqual(Object.keys(args).sort(), [field, 'relation'].sort());
  const amount = args[field];
  assert.ok(Number.isSafeInteger(amount) && amount >= 0, 'Expected an official nonnegative quantity');
  const comparator = comparators.get(args.relation);
  if (comparator) return { name, expected: { dimension: 'bounded_quantity', value, amount, comparator } };
  assert.ok(exact.has(args.relation), 'Unsupported official quantity relation: ' + args.relation);
  return { name, expected: { dimension: 'exact_quantity', value, amount } };
}
