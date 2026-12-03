import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const snapshot = new URL('../../../../../../.cache/official-a2/ifeval-transfer-native-v2.json', import.meta.url);
const bytes = readFileSync(snapshot);
const { pool, binding, rows } = JSON.parse(bytes);
const labels = JSON.parse(readFileSync(new URL('labels.json', import.meta.url)));
assert.equal(pool, 'ifeval-transfer');
assert.equal(binding.source, labels.preparedSha256);
assert.equal(binding.format, 2);
assert.equal(rows.length, 321);
const archive = gzipSync(bytes, { level: 9 });
writeFileSync(new URL('native.json.gz', import.meta.url), archive);
writeFileSync(new URL('manifest.json', import.meta.url), JSON.stringify({
  compressedSha256: sha(archive), snapshotSha256: sha(bytes), ...binding,
}, null, 2) + '\n');
