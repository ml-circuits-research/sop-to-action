import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const sourceSha256 = '6a85310ca8ce15eff755aa08a3a4ff931c7e273e7515ebb3c492ea85fd8288f2';
const selectionSha256 = '3a7f055feebdddb30178b2d83ee65fc7b6944f6c38f849a45614a2bdb9abea4d';
const cache = new URL('../../../../../../.cache/official-a2/', import.meta.url);
const fixture = new URL('labels.json', import.meta.url);
const digest = data => createHash('sha256').update(data).digest('hex');

function pinned(name, expected) {
  const bytes = readFileSync(new URL(name, cache));
  assert.equal(digest(bytes), expected, 'Pinned IFEval digest for ' + name);
  return bytes;
}

function expectedFeature(tag, args) {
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

assert.deepEqual(process.argv.slice(2), []);
const source = pinned('ifeval-input-release.jsonl', sourceSha256).toString('utf8').trimEnd().split('\n').map(line => JSON.parse(line));
const byId = new Map(source.map(row => ['ifeval-' + row.key, row]));
assert.equal(source.length, 541);
assert.equal(byId.size, source.length);
const selected = JSON.parse(pinned('ifeval.json', selectionSha256));
assert.equal(selected.length, 220);
assert.equal(new Set(selected.map(({ id }) => id)).size, selected.length);
const labels = [];
for (const { id, turns } of selected) {
  const official = byId.get(id);
  assert.ok(official);
  assert.deepEqual(turns, [official.prompt]);
  assert.equal(official.instruction_id_list.length, official.kwargs.length);
  for (const [index, tag] of official.instruction_id_list.entries()) {
    const expected = expectedFeature(tag, official.kwargs[index]);
    if (expected) labels.push({ id, promptSha256: digest(official.prompt), expected });
  }
}
labels.sort((a, b) => a.id.localeCompare(b.id));
assert.equal(labels.filter(label => label.expected.value === 'json').length, 10);
assert.equal(labels.filter(label => label.expected.value === 'paragraph').length, 9);
assert.equal(new Set(labels.map(({ id }) => id)).size, labels.length);
writeFileSync(fixture, JSON.stringify({ sourceSha256, selectionSha256, labels }, null, 2) + '\n');
