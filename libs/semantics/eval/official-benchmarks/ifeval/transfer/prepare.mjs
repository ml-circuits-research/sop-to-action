import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { expectedFeature } from '../quality/expected-feature.mjs';

const cache = new URL('../../../../../../.cache/official-a2/', import.meta.url);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = (name, hash) => {
  const bytes = readFileSync(new URL(name, cache));
  assert.equal(sha(bytes), hash);
  return bytes.toString('utf8');
};
const release = read('ifeval-input-release.jsonl', '6a85310ca8ce15eff755aa08a3a4ff931c7e273e7515ebb3c492ea85fd8288f2');
const development = JSON.parse(read('ifeval.json', '3a7f055feebdddb30178b2d83ee65fc7b6944f6c38f849a45614a2bdb9abea4d'));
const normalize = prompt => prompt.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ');
const seen = new Set(development.flatMap(row => row.turns.map(normalize)));
const inputs = [];
const labels = [];
const rows = release.trimEnd().split('\n').map(line => JSON.parse(line)).sort((a, b) => a.key - b.key);
for (const row of rows) {
  if (seen.has(normalize(row.prompt))) continue;
  seen.add(normalize(row.prompt));
  const id = 'ifeval-' + row.key;
  inputs.push({ id, category: 'held-out', turns: [row.prompt] });
  assert.equal(row.instruction_id_list.length, row.kwargs.length);
  for (const [i, tag] of row.instruction_id_list.entries()) {
    const expected = expectedFeature(tag, row.kwargs[i]);
    if (expected) labels.push({ id, promptDigest: sha(row.prompt), expected });
  }
}
const bytes = JSON.stringify(inputs, null, 2) + '\n';
writeFileSync(new URL('ifeval-transfer.json', cache), bytes, { mode: 0o600 });
writeFileSync(new URL('labels.json', import.meta.url), JSON.stringify({ preparedSha256: sha(bytes), labels }, null, 2) + '\n');
console.log(JSON.stringify({ prompts: inputs.length, releasedRows: rows.length, development: development.length, featureInstances: labels.length, sha256: sha(bytes) }));
