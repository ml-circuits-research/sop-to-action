import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { formatSop, parseSop } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../src/index.mjs';
import { prepareSopCatalog } from '../src/sop-catalog.mjs';
import { buildBrowser } from '../../../tools/knowledge/build-browser.mjs';
import { stageBrowserCatalog, upgradeBrowserPack } from '../../../tools/knowledge/upgrade-browser.mjs';
import { ingestSopCatalog, readCatalogManifest } from '../../../tools/knowledge/sop-catalog.mjs';

const generated = new URL('../../../knowledge/data/wikidata5m/property-names.sop', import.meta.url);
const manifest = new URL('../../../knowledge/sources/sop-catalog.json', import.meta.url);
const sources = [
  { world: 'types', source: 'fixture-schema', path: 'schema.sop', text: `@entity core.type of=world.person closed=true
@label core.slot of=world.person key=label kind=string type=one.type type=two.type many=true` },
  { world: 'alpha', source: 'fixture-alpha', imports: ['types', 'beta'], text: `# comment omitted from canonical output
@local world.person label="Ægir" label="\\u00c6gir" code=ready peer=$local peer=$remote peer=$absent peer=$?placeholder number=?v
@template world.template field="name" field="trait" text="A {name} with a {trait}."` },
  { world: 'beta', source: 'fixture-beta', text: '@local world.person label="Other world"\n@remote world.person label="Remote"' },
  { world: 'gamma', source: 'fixture-gamma', imports: ['alpha', 'beta'], text: '@root world.person ambiguous=$local hidden=$entity' },
];

test('base SQLite SOP roundtrip and indexed queries agree with memory on world and typed slots', () => {
  const directory = mkdtempSync(join(tmpdir(), 'sop-catalog-'));
  const path = join(directory, 'browser.sqlite');
  try {
    const db = new DatabaseSync(path, { enableForeignKeyConstraints: true });
    db.exec('CREATE TABLE records(id TEXT, label TEXT, relation TEXT, sop TEXT); PRAGMA user_version=1');
    const installed = ingestSopCatalog(db, prepareSopCatalog(sources));
    assert.deepEqual([installed.wires, installed.references, installed.declarations], [7, 6, 2]);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, 2);
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
    assert.deepEqual({ ...db.prepare(`SELECT kind, raw, value, ordinal FROM sop_slot
      WHERE world='alpha' AND wire_id='local' AND key='label' AND ordinal=1`).get() },
    { kind: 'string', raw: '"\\u00c6gir"', value: 'Ægir', ordinal: 1 });
    assert.equal(db.prepare(`SELECT count(*) AS n FROM sop_wire_declared_type WHERE world='alpha' AND wire_id='local'
      AND declaring_world='types' AND declaration_id='entity'`).get().n, 1);
    assert.equal(db.prepare(`SELECT count(*) AS n FROM sop_slot WHERE world='types' AND wire_id='label'
      AND key='type'`).get().n, 2);
    assert.match(db.prepare(`EXPLAIN QUERY PLAN SELECT wire_id FROM sop_slot
      WHERE world='alpha' AND key='label' AND folded='ægir'`).get().detail, /sop_slot_folded/);
    db.close();

    const sqlite = openKnowledgeStore({ path });
    const memory = openKnowledgeStore({ storage: 'memory', sopSources: sources });
    try {
      const stores = [memory.sopCatalog, sqlite.sopCatalog];
      const same = (method, ...args) => {
        const [left, right] = stores.map(store => store[method](...args));
        assert.deepEqual(left, right);
        return right;
      };
      assert.equal(stores[1].available, true);
      assert.equal(formatSop([same('get', 'alpha', 'local')]), formatSop(parseSop(sources[1].text).slice(0, 1)));
      assert.equal(same('find', { world: 'alpha', whereFolded: { label: { kind: 'string', value: 'ÆGIR' } } }).length, 1);
      assert.equal(same('find', { world: 'beta', where: { label: 'Ægir' } }).length, 0);
      assert.equal(same('find', { world: 'alpha', where: { number: { kind: 'var', value: 'v' } } }).length, 1);
      assert.equal(same('find', { world: 'alpha', after: 'local', limit: 1 })[0].id, 'template');
      assert.equal(same('source', 'alpha', 'local').sha256, createHash('sha256').update(sources[1].text).digest('hex'));
      assert.deepEqual(same('references', 'alpha', 'local').map(ref => [ref.status, ref.targetWorld]), [
        ['resolved', 'alpha'], ['resolved', 'beta'], ['unresolved', null], ['variable', null],
      ]);
      assert.deepEqual(same('references', 'gamma', 'root').map(ref => ref.status), ['ambiguous', 'unresolved']);
      assert.equal(same('declarations', 'alpha', 'world.person').length, 2);
      assert.equal(same('declarations', 'gamma', 'world.person').length, 0);
    } finally {
      sqlite.close();
      memory.close();
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('manifest loads the 642 exact declarations and exposes their schema closure', () => {
  const catalog = readCatalogManifest(manifest);
  const expected = parseSop(readFileSync(generated, 'utf8'));
  const db = new DatabaseSync(':memory:');
  try {
    ingestSopCatalog(db, catalog);
    const actual = db.prepare("SELECT sop FROM sop_wire WHERE world='wikidata5m' AND type='relation.lexeme' ORDER BY ordinal").all();
    assert.equal(actual.length, 642);
    assert.deepEqual(actual.flatMap(row => parseSop(row.sop)), expected);
    assert.equal(db.prepare(`SELECT count(*) AS n FROM sop_wire_declared_type WHERE world='wikidata5m' AND type='relation.lexeme'
      AND declaration_id='relation.lexeme'`).get().n, 642);
    assert.equal(db.prepare(`SELECT count(*) AS n FROM sop_declaration
      WHERE declared_type='relation.lexeme' AND world='schema.a2'`).get().n, 5);
    assert.equal(db.prepare(`SELECT count(*) AS n FROM sop_wire WHERE id='information.oblique'`).get().n, 2);
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
  } finally { db.close(); }
});

test('bad source identity and transactional ingestion failures do not change an existing database', () => {
  assert.throws(() => prepareSopCatalog([sources[0], { ...sources[0], source: 'other' }]), /Duplicate SOP wire/);
  const directory = mkdtempSync(join(tmpdir(), 'sop-catalog-manifest-'));
  try {
    writeFileSync(join(directory, 'catalog.sop'), sources[0].text);
    writeFileSync(join(directory, 'manifest.json'), JSON.stringify({
      format: 1, sources: [{ world: 'w', source: 's', path: 'catalog.sop', sha256: 'bad' }],
    }));
    assert.throws(() => readCatalogManifest(join(directory, 'manifest.json')), /digest pin/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA user_version=1');
    const catalog = prepareSopCatalog(sources);
    catalog.resolve = () => { throw new Error('Abort row ingestion'); };
    assert.throws(() => ingestSopCatalog(db, catalog), /Abort row ingestion/);
    assert.equal(db.prepare("SELECT count(*) AS n FROM sqlite_schema WHERE name LIKE 'sop_%'").get().n, 0);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, 1);
  } finally { db.close(); }
});

test('browser build and upgrade preserve original records and produce the same SOP inventory', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'sop-catalog-build-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const manifestPath = join(directory, 'manifest.json');
  const database = name => join(directory, name + '.sqlite');
  const input = join(directory, 'articles.sop.gz');
  writeFileSync(input, gzipSync('@simplewiki.test kb.record label="Example" relation=description value="A record" source=simplewiki source_id="example:original"'));
  writeFileSync(join(directory, 'catalog.sop'), sources[0].text);
  writeFileSync(manifestPath, JSON.stringify({ format: 1, strict: true,
    sources: [{ world: 'types', source: 'schema', path: 'catalog.sop' }] }));
  const options = { inputs: directory, articles: input, sources: [] };
  await buildBrowser({ ...options, path: database('v1') });
  const original = readFileSync(database('v1'));
  const direct = await buildBrowser({ ...options, path: database('direct'), sopManifest: manifestPath });
  const pinned = createHash('sha256').update(original).digest('hex');
  const staged = await stageBrowserCatalog({ base: database('v1'), path: database('staged'), baseSha256: pinned, sopManifest: manifestPath });
  assert.deepEqual(staged.catalog, direct.catalog);
  assert.deepEqual(readFileSync(database('v1')), original);
  await assert.rejects(stageBrowserCatalog({ base: database('v1'), path: database('staged'), baseSha256: pinned, sopManifest: manifestPath }),
    /unused staged/u);
  for (const name of ['v1', 'staged', 'direct']) {
    const store = openKnowledgeStore({ path: database(name) });
    try {
      assert.equal(store.lookup('example').length, 1);
      assert.equal(store.sopCatalog.available, name !== 'v1');
      assert.equal(store.sopCatalog.declarations('types', 'world.person').length, name === 'v1' ? 0 : 2);
    } finally { store.close(); }
  }
});

test('interrupted publication recovers a committed manifest or rejects unexplained bytes', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'sop-catalog-recovery-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const active = join(directory, 'browser.sqlite');
  const manifestPath = join(directory, 'browser-manifest.json');
  const pending = active + '-manifest.pending';
  const base = join(directory, 'base.sqlite');
  const historical = JSON.stringify({
    sqliteSha256: '1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84',
  });
  writeFileSync(join(directory, 'browser-v1-manifest.json'), historical);
  writeFileSync(manifestPath, historical);
  writeFileSync(active, 'new bytes');
  writeFileSync(base, 'wrong base');
  const nextManifest = JSON.stringify({ sqliteSha256: createHash('sha256').update('new bytes').digest('hex') });
  writeFileSync(pending, nextManifest);
  await assert.rejects(upgradeBrowserPack({ directory, source: base }), /not the exact pinned/);
  assert.equal(readFileSync(manifestPath, 'utf8'), nextManifest);
  assert.equal(existsSync(pending), false);
  writeFileSync(active, 'unknown bytes');
  await assert.rejects(upgradeBrowserPack({ directory, source: base }), /does not match its manifest/);
  assert.equal(readFileSync(active, 'utf8'), 'unknown bytes');
});
