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
