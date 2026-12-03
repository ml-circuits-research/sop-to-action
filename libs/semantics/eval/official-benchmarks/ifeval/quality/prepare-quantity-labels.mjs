import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { expectedQuantityFeature } from './expected-feature.mjs';

const cache = new URL('../../../../../../.cache/official-a2/', import.meta.url);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const sourceSha256 = '6a85310ca8ce15eff755aa08a3a4ff931c7e273e7515ebb3c492ea85fd8288f2';
const developmentSha256 = '3a7f055feebdddb30178b2d83ee65fc7b6944f6c38f849a45614a2bdb9abea4d';

const { values } = parseArgs({ options: { pool: { type: 'string' } } });
assert.ok(!values.pool || ['development', 'transfer'].includes(values.pool));
const source = readFileSync(new URL('ifeval-input-release.jsonl', cache));
assert.equal(digest(source), sourceSha256);
const release = source.toString('utf8').trimEnd().split('\n').map(line => JSON.parse(line));
const byId = new Map(release.map(row => ['ifeval-' + row.key, row]));
assert.equal(release.length, 541);
assert.equal(byId.size, release.length);
const transfer = JSON.parse(readFileSync(new URL('../transfer/manifest.json', import.meta.url)));
const cohorts = [
  { pool: 'development', input: 'ifeval.json', output: 'quantity-labels.json',
    expected: developmentSha256, count: 220 },
  { pool: 'transfer', input: 'ifeval-transfer.json', output: '../transfer/quantity-labels.json',
    expected: transfer.source, count: 321 },
];

for (const { pool, input, output, expected, count } of cohorts) {
  if (values.pool && values.pool !== pool) continue;
  const bytes = readFileSync(new URL(input, cache));
  assert.equal(digest(bytes), expected, 'Prepared prompt-only membership differs');
  const selected = JSON.parse(bytes);
  assert.equal(selected.length, count);
  assert.equal(new Set(selected.map(row => row.id)).size, count);
  const labels = [];
  for (const { id, turns } of selected) {
    const row = byId.get(id);
    assert.ok(row && turns.length === 1 && digest(turns[0]) === digest(row.prompt));
    assert.equal(row.instruction_id_list.length, row.kwargs.length);
    for (const [index, tag] of row.instruction_id_list.entries()) {
      const label = expectedQuantityFeature(tag, row.kwargs[index]);
      if (label) labels.push({ id, promptDigest: digest(turns[0]), ...label });
    }
  }
  labels.sort((a, b) => a.id.localeCompare(b.id) || a.name.localeCompare(b.name));
  const packed = JSON.stringify({ sourceSha256, preparedSha256: expected, labels }, null, 2) + '\n';
  writeFileSync(new URL(output, import.meta.url), packed);
  console.log(JSON.stringify({ pool, labelSha256: digest(packed) }));
}
