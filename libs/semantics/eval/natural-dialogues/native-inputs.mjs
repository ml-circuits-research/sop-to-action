import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { sampleCases } from '../../../../eval/external/sample.mjs';
import { parseSop } from '../../../kernel/src/sop.mjs';
import { SchemaValidator } from '../../../kernel/src/schema-validator.mjs';

const digest = data => createHash('sha256').update(data).digest('hex');
const file = name => new URL(name, import.meta.url);
const pack = file('native-frames.json.gz');
const manifest = file('native-frames.json');
const pools = new Set(['fixed', 'wildbench-100', 'wildchat-1m']);
const nativeTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const nativeSchema = new SchemaValidator([new URL('../../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url)]);

function checkNative(sop) {
  assert.ok(sop === null || typeof sop === 'string', 'Expected a saved native reading or null');
  const wires = parseSop(sop ?? '');
  assert.equal(new Set(wires.map(wire => wire.id)).size, wires.length, 'Duplicate native syntax address');
  assert.ok(wires.every(({ type, attrs }) => nativeTypes.has(type)
    && Object.keys(attrs).every(key => nativeSchema.declaresSlot(type, key))), 'Only declared native syntax is allowed');
  assert.ok(nativeSchema.validate(wires, { strictUnknownTypes: true }).ok, 'Invalid saved native SOP');
}

function readConversations(bytes) {
  const keys = new Set();
  return JSON.parse(gunzipSync(bytes)).map(item => {
    assert.ok(Array.isArray(item) && item.length === 3, 'Unexpected native conversation fields');
    const [pool, id, frames] = item;
    assert.ok(pools.has(pool) && typeof id === 'string' && id.length, 'Expected a native pool and conversation ID');
    const key = pool + '/' + id;
    assert.ok(!keys.has(key), 'Duplicate native conversation');
    keys.add(key);
    assert.ok(Array.isArray(frames) && frames.length, 'Expected native frames');
    let earlier = 0;
    const rows = frames.map(frame => {
      assert.ok(Array.isArray(frame) && frame.length === 2, 'Unexpected native frame fields');
      const [position, sop] = frame;
      assert.ok(Number.isSafeInteger(position) && position > earlier, 'Native frame positions must increase');
      earlier = position;
      checkNative(sop);
      return { position, parse: { sop } };
    });
    return { key, pool, id, rows };
  });
}


function projectArchive() {
  const bytes = readFileSync(file('inputs.json.gz'));
  const content = gunzipSync(bytes);
  const checksums = readFileSync(file('inputs.sha256'), 'utf8').trim().split('\n');
  assert.deepEqual([digest(bytes), digest(content)], checksums);
  const { version, captures } = JSON.parse(content);
  assert.equal(version, 1);
  assert.deepEqual(Object.keys(captures), ['fixed', 'wb', 'wildchat1', 'wildchat2', 'fresh']);
  const selected = new Map();
  for (const { snapshot, results } of Object.values(captures)) {
    assert.equal(digest(JSON.stringify(snapshot.parses)), snapshot.parseDigest);
    let index = 0;
    for (const [id, turns] of results) {
      const frames = [];
      let position = 1;
      for (const [reply] of turns) {
        const { sop } = snapshot.parses[index++];
        checkNative(sop ?? null);
        frames.push([position, sop ?? null]);
        position += reply === null ? 1 : 2;
      }
      const key = snapshot.pool + '/' + id;
      if (!selected.has(key)) selected.set(key, [snapshot.pool, id, frames]);
    }
    assert.equal(index, snapshot.parses.length);
  }
  const packed = gzipSync(JSON.stringify([...selected.values()]), { level: 9 });
  return { packed, provenance: { version: 1, sha256: digest(packed), source: checksums,
    conversations: selected.size, turns: [...selected.values()].reduce((sum, row) => sum + row[2].length, 0) } };
}

export function loadNativeDialogues({ percent = 100, seed } = {}) {
  if (!Number.isFinite(percent) || percent <= 0 || percent > 100) throw new RangeError('Percent must be in (0,100]');
  const packed = readFileSync(pack);
  const provenance = JSON.parse(readFileSync(manifest, 'utf8'));
  assert.equal(provenance.version, 1);
  assert.equal(digest(packed), provenance.sha256);
  assert.ok(Array.isArray(provenance.source) && provenance.source.length === 2
    && provenance.source.every(value => typeof value === 'string' && /^[0-9a-f]{64}$/u.test(value)), 'Invalid archive source digests');
  const all = readConversations(packed);
  assert.equal(all.length, provenance.conversations);
  assert.equal(all.reduce((sum, c) => sum + c.rows.length, 0), provenance.turns);
  if (percent === 100) return { conversations: all, provenance };
  const sampleSeed = seed ?? randomBytes(8).toString('hex');
  const selected = sampleCases(all.map(c => ({ id: c.key, category: c.pool, turns: c.rows, conversation: c })), percent, sampleSeed);
  const conversations = selected.map(item => item.conversation);
  return { conversations, provenance, metadata: { percent, sampleSeed, eligibleConversations: all.length,
    strata: 'pool and single/multi-turn', selectionDigest: digest(JSON.stringify(conversations.map(c => c.key))) } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, ...extra] = process.argv.slice(2);
  assert.ok(!extra.length && ['--build', '--verify'].includes(mode), 'Usage: node native-inputs.mjs --build | --verify');
  const { packed, provenance } = projectArchive();
  if (mode === '--build') {
    writeFileSync(pack, packed);
    writeFileSync(manifest, JSON.stringify(provenance, null, 2) + '\n');
  } else {
    assert.deepEqual(readFileSync(pack), packed, 'Native archive differs from the pinned source capture');
    assert.deepEqual(JSON.parse(readFileSync(manifest, 'utf8')), provenance, 'Native archive provenance differs');
    loadNativeDialogues();
    console.log(`Verified ${provenance.conversations} conversations and ${provenance.turns} frames (${provenance.sha256}).`);
  }
}
