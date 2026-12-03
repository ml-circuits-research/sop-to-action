import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { before: { type: 'string' }, after: { type: 'string' } } });
const directory = new URL('../../../../../.cache/official-a2/', import.meta.url);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function loadPacket(id) {
  assert.match(id ?? '', /^[a-f0-9]{64}$/u, 'Pass the SHA-256 printed by packet.mjs --fixed');
  const bytes = readFileSync(new URL('review-' + id + '.json', directory));
  assert.equal(digest(bytes), id);
  return JSON.parse(bytes).cases;
}
const before = loadPacket(values.before);
const after = loadPacket(values.after);
assert.equal(before.length, 9);
assert.equal(after.length, before.length);
const sample = [];
const order = {};
const outcomes = item => ({ semantic: item.semanticProjection, witnesses: item.referencedWitnesses });
for (let i = 0; i < before.length; i++) {
  const a = before[i];
  const b = after[i];
  assert.equal(a.case, b.case);
  assert.deepEqual(a.currentNative, b.currentNative);
  assert.deepEqual(a.earlierNative, b.earlierNative);
  const old = outcomes(a);
  const fresh = outcomes(b);
  if (JSON.stringify(old) === JSON.stringify(fresh)) continue;
  const firstIsFresh = parseInt(digest(values.before + values.after + a.case).slice(-2), 16) % 2 === 0;
  const pair = 'P' + (sample.length + 1);
  sample.push({ pair, current: a.currentNative, prior: a.earlierNative,
    variants: firstIsFresh ? { A: fresh, B: old } : { A: old, B: fresh } });
  order[pair] = { originalCase: a.case, after: firstIsFresh ? 'A' : 'B' };
}
const bytes = JSON.stringify(sample, null, 2) + '\n';
const sha256 = digest(bytes);
writeFileSync(new URL('comparison-' + sha256 + '.json', directory), bytes, { mode: 0o600 });
writeFileSync(new URL('key-' + sha256 + '.json', directory), JSON.stringify(order), { mode: 0o600 });
console.log(JSON.stringify({ sha256, compared: before.length, changed: sample.length }));
