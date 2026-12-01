import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseSop } from '../src/core/sop.mjs';
import {
  CHAT_TABLES,
  readTableShards,
  shardFileName,
  writeTableShards,
} from '../src/ingest/import-chat-knowledge.mjs';
import { REPO_ROOT, exportDomainToSkw, parseExportArgs } from '../tools/export-to-skw.mjs';

const FIXTURE_SCHEMA = `# Closed test schema for the SKW exporter fixture.
@w.s2a.fixture core.module name=w.s2a.fixture version=1 exports=k.fixture.note

@k.fixture.note core.type of=k.fixture.note closed=true
@k.fixture.note.name core.slot of=k.fixture.note key=name id=true required=true present=true kind=atom kind=string
@k.fixture.note.summary core.slot of=k.fixture.note key=summary kind=string
@k.fixture.note.keywords core.slot of=k.fixture.note key=keywords many=true kind=atom kind=string
@k.fixture.note.question core.slot of=k.fixture.note key=question kind=string
@k.fixture.note.core.source core.slot of=k.fixture.note key=core.source kind=atom kind=string
`;

const FIXTURE_SHARDS = {
  'alpha.sop': `# k.fixture/shards/alpha: two fixture notes
# sources: fixture 1
# license: CC0-1.0
# script: none (hand-written)

@fx.one k.fixture.note name="First Note" summary="unicorn tale" keywords=zebra keywords=first question="What is a zebra?" named=model core.source="fixture 1"
@fx.two k.fixture.note name="Second Note" keywords=beta question="Why is the second note here?" core.source="fixture 1"
@fx.alias.one core.word text="Note One" means="First Note" of="k.fixture.note.name" core.source="fixture 1"
`,
  'beta.sop': `@fx.three k.fixture.note name=Third keywords=gamma core.source="fixture 1"
`,
};

function makeFixtureRoot() {
  const root = mkdtempSync(join(tmpdir(), 's2a-skw-'));
  mkdirSync(join(root, 'schemas'), { recursive: true });
  mkdirSync(join(root, 'knowledge/knowledge/fixture'), { recursive: true });
  writeFileSync(join(root, 'schemas/w.s2a.fixture.schema.sop'), FIXTURE_SCHEMA, 'utf8');
  for (const [file, text] of Object.entries(FIXTURE_SHARDS)) {
    writeFileSync(join(root, 'knowledge/knowledge/fixture', file), text, 'utf8');
  }
  return root;
}

test('export-to-skw writes an SKW-style world from a fixture domain', () => {
  const root = makeFixtureRoot();
  try {
    const summary = exportDomainToSkw({ domain: 'fixture', root, outDir: 'build/skw' });
    const worldDir = join(root, 'build/skw/k.fixture');

    assert.equal(summary.world, 'k.fixture');
    assert.equal(summary.factWires, 3);
    assert.equal(summary.wordWires, 1);
    assert.deepEqual(summary.types, ['k.fixture.note']);
    assert.ok(existsSync(join(worldDir, 'WORLD.md')), 'WORLD.md is written');
    assert.ok(existsSync(join(worldDir, 'schema.sop')), 'schema.sop is written');
    assert.ok(existsSync(join(worldDir, 'catalog.json')), 'catalog.json is written');
    assert.ok(existsSync(join(worldDir, 'vocab.json')), 'vocab.json is written');

    const world = readFileSync(join(worldDir, 'WORLD.md'), 'utf8');
    assert.match(world, /^# k\.fixture$/m);
    assert.match(world, /## Shards/);
    assert.match(world, /licences: CC0-1\.0/);

    // schema.sop: SKW module grammar, slot wires preserved
    const schemaText = readFileSync(join(worldDir, 'schema.sop'), 'utf8');
    const schemaWires = parseSop(schemaText);
    const moduleWire = schemaWires.find((w) => w.type === 'core.module');
    assert.ok(moduleWire, 'the schema declares a module');
    assert.equal(moduleWire.id, 'k.fixture');
    assert.match(schemaText, /core\.module name=k\.fixture .*imports=k\.named exports=k\.fixture\.note/);
    const typeWire = schemaWires.find((w) => w.type === 'core.type');
    assert.equal(typeWire.id, 'k.fixture.note');
    assert.match(schemaText, /@k\.fixture\.note core\.type of=k\.fixture\.note extends=k\.named\.labelled shared=true closed=true/);
    const slotKeys = schemaWires.filter((w) => w.type === 'core.slot').map((w) => w.attrs.key[0]);
    assert.deepEqual(slotKeys, ['name', 'summary', 'keywords', 'question', 'core.source']);
    assert.match(schemaText, /@k\.fixture\.note\.keywords core\.slot of=k\.fixture\.note key=keywords many=true kind=atom kind=string/);

    // shards: one per input file plus the owned words shard, SKW wire-id format
    const shardFiles = readdirSync(join(worldDir, 'shards')).sort();
    assert.deepEqual(shardFiles, ['alpha.sop', 'beta.sop', 'words.sop']);
    const alpha = readFileSync(join(worldDir, 'shards/alpha.sop'), 'utf8');
    assert.match(alpha, /^# k\.fixture\/shards\/alpha: /m);
    assert.match(alpha, /^# sources: fixture 1$/m);
    assert.match(alpha, /^# license: CC0-1\.0$/m);
    assert.match(alpha, /^# script: none \(hand-written\)$/m);
    const alphaWires = parseSop(alpha);
    assert.deepEqual(alphaWires.map((w) => w.id), ['k.fixture.note.one', 'k.fixture.note.two']);
    for (const wire of alphaWires) {
      assert.match(wire.id, /^k\.fixture\.note\.[A-Za-z0-9_-]+$/);
      assert.equal(wire.type, 'k.fixture.note');
    }
    // the payload travels unchanged, `named=model` included
    assert.deepEqual(alphaWires[0].attrs.name, ['"First Note"']);
    assert.deepEqual(alphaWires[0].attrs.keywords, ['zebra', 'first']);
    assert.deepEqual(alphaWires[0].attrs.named, ['model']);
    const words = parseSop(readFileSync(join(worldDir, 'shards/words.sop'), 'utf8'));
    assert.deepEqual(words.map((w) => w.id), ['k.fixture.word.one']);
    assert.equal(words[0].type, 'core.word');
    assert.deepEqual(words[0].attrs.of, ['k.fixture.note.name'], 'a slot id travels bare, as SKW writes it');
    assert.deepEqual(words[0].attrs.text, ['"Note One"']);

    // catalog.json: an SKW world entry
    const catalog = JSON.parse(readFileSync(join(worldDir, 'catalog.json'), 'utf8'));
    assert.equal(catalog.id, 'k.fixture');
    assert.equal(catalog.schema, 'k.fixture/schema.sop');
    assert.equal(catalog.vocabulary, 'k.fixture/shards/words.sop');
    assert.deepEqual(catalog.exports, ['k.fixture.note']);
    assert.deepEqual(catalog.depends, ['k.named']);
    assert.deepEqual(catalog.indexedFields, { 'k.fixture.note': ['name'] });
    assert.deepEqual(catalog.sources, ['fixture']);
    assert.deepEqual(catalog.shards[0].sources, ['fixture']);
    assert.deepEqual(catalog.licenses, ['CC0-1.0']);
    assert.deepEqual(catalog.shards.map((s) => s.id), [
      'k.fixture/shards/alpha',
      'k.fixture/shards/beta',
      'k.fixture/shards/words',
    ]);
    for (const shard of catalog.shards) {
      assert.match(shard.path, /^k\.fixture\/shards\/[a-z]+\.sop$/);
      assert.equal(typeof shard.wires, 'number');
      assert.equal(typeof shard.bytes, 'number');
      assert.deepEqual(shard.warnings, []);
    }
    assert.deepEqual(catalog.shards[0].keys, ['first note', 'second note']);

    // vocab.json: word -> shard ids, from the schema's slot shapes
    const vocab = JSON.parse(readFileSync(join(worldDir, 'vocab.json'), 'utf8'));
    assert.ok(Object.keys(vocab).length > 5);
    for (const [word, shards] of Object.entries(vocab)) {
      assert.equal(typeof word, 'string');
      assert.ok(Array.isArray(shards) && shards.length, `vocab entry ${word} has shards`);
      for (const shard of shards) assert.match(shard, /^k\.fixture\/shards\/(alpha|beta|words)$/);
    }
    // the identity slot, the many/atom keywords slot, the question tokens and the word texts are indexed
    assert.deepEqual(vocab['first note'], ['k.fixture/shards/alpha']);
    assert.deepEqual(vocab['zebra'], ['k.fixture/shards/alpha']);
    assert.deepEqual(vocab['gamma'], ['k.fixture/shards/beta']);
    assert.deepEqual(vocab['note one'], ['k.fixture/shards/alpha']);
    // a prose slot (summary) is not indexed, and stop words of the question are dropped
    assert.equal(vocab['unicorn'], undefined);
    assert.equal(vocab['why'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('export-to-skw fails loudly when an exported wire drifts from the exported schema', () => {
  const root = makeFixtureRoot();
  try {
    writeFileSync(
      join(root, 'knowledge/knowledge/fixture/beta.sop'),
      '@fx.three k.fixture.note name=Third keywords=gamma unsupported_key=1 core.source="fixture 1"\n',
      'utf8',
    );
    assert.throws(
      () => exportDomainToSkw({ domain: 'fixture', root, outDir: 'build/skw' }),
      /violate the exported schema.*unknown-key/s,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('export-to-skw parses its CLI arguments and rejects unknown flags', () => {
  assert.deepEqual(parseExportArgs(['practical', '--out', 'build/x']), {
    domain: 'practical',
    outDir: 'build/x',
    root: REPO_ROOT,
  });
  assert.equal(parseExportArgs(['culture']).outDir, 'build/skw');
  assert.throws(() => parseExportArgs(['culture', '--nope']), /unknown argument/);
});

test('the shard writer splits a table at --shard-size into numbered files of a nested shard dir', () => {
  const dir = mkdtempSync(join(tmpdir(), 's2a-shards-'));
  try {
    const table = { segments: ['fixture-source', 'fixture-category'], idPrefix: 'k.prac.dopen', license: 'CC0-1.0', notes: [] };
    const items = Array.from({ length: 7 }, (_, i) => ({
      type: 'k.practical.qa',
      attrs: {
        topic: [`"question ${i + 1}"`],
        category: ['open_qa'],
        qtype: ['general'],
        keywords: [`word${i + 1}`],
        answer: ['"an answer."'],
        'core.source': ['"fixture/table"'],
      },
    }));

    const first = writeTableShards({ dir, table, items, shardSize: 3 });
    assert.equal(first.written, 7);
    assert.deepEqual(first.files.map((f) => f.split('/').slice(-3).join('/')), [
      'fixture-source/fixture-category/0001.sop',
      'fixture-source/fixture-category/0002.sop',
      'fixture-source/fixture-category/0003.sop',
    ]);

    const shards = readTableShards(dir, table);
    assert.deepEqual(shards.map((s) => s.wires.length), [3, 3, 1]);
    const ids = shards.flatMap((s) => s.wires.map((w) => w.id));
    assert.equal(new Set(ids).size, 7, 'ids are unique across the shards');
    assert.deepEqual(ids, [
      'k.prac.dopen_1', 'k.prac.dopen_2', 'k.prac.dopen_3',
      'k.prac.dopen_4', 'k.prac.dopen_5', 'k.prac.dopen_6',
      'k.prac.dopen_7',
    ], 'the sequence counts across shards instead of restarting per shard');
    const header = readFileSync(join(first.dir, shardFileName(table, 2)), 'utf8');
    assert.match(header.split('\n')[0], /^# k\.practical\/shards\/fixture-source\/fixture-category\/0002: 3 k\.practical\.qa wires/);
    assert.match(header, /^# license: CC0-1\.0$/m);

    // --append resumes from the last wire already on disk and keeps the numbering going
    const more = items.concat(
      [7, 8, 9].map((n) => ({ type: 'k.practical.qa', attrs: { ...items[0].attrs, topic: [`"question ${n + 1}"`] } })),
    );
    const resumed = writeTableShards({ dir, table, items: more, shardSize: 3, append: true });
    assert.equal(resumed.resumed, 7);
    assert.equal(resumed.written, 3);
    const grown = readTableShards(dir, table);
    assert.deepEqual(grown.map((s) => s.wires.length), [3, 3, 3, 1], 'the last shard fills first, then a new one opens');
    const grownIds = grown.flatMap((s) => s.wires.map((w) => w.id));
    assert.equal(new Set(grownIds).size, 10);
    assert.deepEqual(grownIds.slice(6), ['k.prac.dopen_7', 'k.prac.dopen_8', 'k.prac.dopen_9', 'k.prac.dopen_10']);

    // a shorter run drops the shard files it no longer fills, so the tree matches the items
    const shrunk = writeTableShards({ dir, table, items: items.slice(0, 2), shardSize: 3 });
    assert.equal(shrunk.files.length, 1);
    assert.deepEqual(readTableShards(dir, table).map((s) => s.wires.length), [2]);

    // a flat table (the curated guides) keeps its single named shard
    const smallDir = join(dir, 'small');
    mkdirSync(smallDir, { recursive: true });
    const flat = { ...CHAT_TABLES.guides, baseName: 'fixture-table', idPrefix: 'k.prac.dopen' };
    const one = writeTableShards({ dir: smallDir, table: flat, items: items.slice(0, 2) });
    assert.deepEqual(one.files.map((f) => f.split('/').pop()), ['fixture-table.sop']);
    assert.deepEqual(readTableShards(smallDir, flat).map((s) => s.wires.map((w) => w.id)), [
      ['k.prac.dopen_1', 'k.prac.dopen_2'],
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('export-to-skw exports the real culture domain into an SKW world', () => {
  const out = mkdtempSync(join(tmpdir(), 's2a-culture-skw-'));
  try {
    const summary = exportDomainToSkw({ domain: 'culture', root: REPO_ROOT, outDir: out });
    assert.equal(summary.world, 'k.culture');
    assert.deepEqual(summary.types, ['k.culture.item']);
    assert.equal(summary.factWires, 317);
    assert.equal(summary.shards.length, 9);
    assert.ok(summary.vocabEntries > 1000);

    const worldDir = join(out, 'k.culture');
    for (const file of summary.shards.map((s) => `${s.id.split('/').pop()}.sop`)) {
      const wires = parseSop(readFileSync(join(worldDir, 'shards', file), 'utf8'));
      for (const wire of wires) {
        assert.match(wire.id, /^k\.culture\.(item|word)\.[A-Za-z0-9_-]+$/, `wire id ${wire.id} in ${file}`);
      }
    }
    const catalog = JSON.parse(readFileSync(join(worldDir, 'catalog.json'), 'utf8'));
    assert.equal(catalog.id, 'k.culture');
    assert.equal(catalog.shards.reduce((n, s) => n + s.wires, 0), summary.factWires + summary.wordWires);
    assert.deepEqual(catalog.sources, ['wikidata+culture-alias', 'wikipedia+wikidata']);
    assert.match(readFileSync(join(worldDir, 'WORLD.md'), 'utf8'), /^# k\.culture$/m);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
