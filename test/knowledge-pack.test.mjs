import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { buildPack } from '../tools/knowledge/build.mjs';
import { openKnowledgeStore } from '../src/knowledge-pack/store.mjs';
import { parseSop } from '../src/core/sop.mjs';

test('SQLite and memory agree on exact lookup, ambiguity, ordering and limits', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sop-pack-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const lines = ['b', 'a'].map(id => `@test.${id} kb.record label="Test Place" relation=description value="${id}" source=simplewiki source_id="fixture:${id}"`);
  const shard = join(dir, 'rows.sop.gz'), path = join(dir, 'output.sqlite');
  writeFileSync(shard, gzipSync(lines.join('\n')));
  assert.deepEqual(await buildPack(path, [shard]), { simplewiki: 2 });
  const memory = openKnowledgeStore({storage: 'memory', records: parseSop(lines.join('\n'))});
  const sqlite = openKnowledgeStore({path});
  t.after(() => { sqlite.close(); memory.close(); });
  for (const options of [{}, { relation: 'unknown' }, { limit: 1 }]) {
    const results = memory.lookup('  TEST   PLACE  ', options);
    assert.deepEqual(results, sqlite.lookup('test place', options));
  }
  assert.deepEqual(sqlite.lookup('TEST PLACE').map(r => r.id), ['test.a','test.b']);
  assert.throws(() => sqlite.lookup('test', {limit: 0}), RangeError);
  const before = readFileSync(path);
  for (const bad of [lines[0] + '\n' + lines[0], lines[0].replace('source_id=', 'other='), '']) {
    writeFileSync(shard, gzipSync(bad));
    await assert.rejects(buildPack(path, [shard]));
    assert.deepEqual(readFileSync(path), before);
  }
});
