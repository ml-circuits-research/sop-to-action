import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { parseSop, attrFirst } from '../../src/core/sop.mjs';
import { SchemaValidator } from '../../src/core/schema-validator.mjs';
import { normalizeLabel } from '../../src/knowledge-pack/store.mjs';
import { splitTerm } from '../../src/knowledge-pack/graph.mjs';
import { buildPack } from './build.mjs';
import { ingestSopCatalog, readCatalogManifest } from './sop-catalog.mjs';
import { upgradeBrowserPack } from './upgrade-browser.mjs';

const knowledge = fileURLToPath(new URL('../../knowledge/', import.meta.url));
const catalog = JSON.parse(readFileSync(join(knowledge,'sources/graphs.json')));
const validator = new SchemaValidator([join(knowledge,'schema/data/edge.sop')]);
const labelReleases = JSON.parse(readFileSync(join(knowledge,'sources/label-releases.json')));
const labelsSchema = new SchemaValidator([join(knowledge,'schema/data/label.sop')]);
const GIB = 1024 ** 3;

async function readLines(path, visit) {
  const file = createReadStream(path);
  const unzip = createGunzip();
  file.on('error', error => unzip.destroy(error));
  const lines = createInterface({input: file.pipe(unzip), crlfDelay: Infinity});
  try { for await (const line of lines) visit(line); }
  finally { lines.close(); file.destroy(); unzip.destroy(); }
}

function terms(db) {
  const namespaces = new Map();
  const cache = new Map();
  const addNamespace = db.prepare('INSERT INTO namespace(uri) VALUES (?)');
  const find = db.prepare('SELECT id FROM term WHERE ns=? AND tail=?');
  const insert = db.prepare('INSERT INTO term(ns,tail) VALUES (?,?)');
  return (iri) => {
    if (cache.has(iri)) return cache.get(iri);
    const [base, tail] = splitTerm(iri);
    if (!namespaces.has(base)) namespaces.set(base, Number(addNamespace.run(base).lastInsertRowid));
    const ns = namespaces.get(base);
    const id = find.get(ns, tail)?.id ?? Number(insert.run(ns, tail).lastInsertRowid);
    if (cache.size >= 250000) cache.clear();
    cache.set(iri, id);
    return id;
  };
}

export async function buildBrowser({ path, inputs, articles, englishArticles, definitions, maxBytes = GIB, sources = Object.keys(catalog), sopManifest }) {
  const sopInput = sopManifest && readCatalogManifest(sopManifest);
  const tmp = path + '.part-' + randomUUID();
  mkdirSync(dirname(path), { recursive: true });
  let db;
  try {
    const records = await buildPack(tmp, [articles, ...[englishArticles, definitions].filter(Boolean)]);
    db = new DatabaseSync(tmp);
    if (englishArticles) {
      const { count } = db.prepare("SELECT count(*) AS count FROM records WHERE relation='article_text' AND id GLOB 'enwiki.*'").get();
      if (!count || count !== records.enwiki) throw new Error('Expected only English Wikipedia article text');
    }
    if (definitions) {
      const { count } = db.prepare("SELECT count(*) AS count FROM records WHERE relation='kind_definition' AND id GLOB 'wordnet31.*'").get();
      if (!count || count !== records.wordnet31) throw new Error('Expected only projected WordNet kind definitions');
    }
    const page = db.prepare('PRAGMA page_size').get().page_size;
    if (!Number.isSafeInteger(maxBytes) || maxBytes < statSync(tmp).size) throw new Error('Record pack exceeds byte budget');
    db.exec('PRAGMA max_page_count=' + Math.floor(maxBytes / page));
    db.exec(`PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; PRAGMA temp_store=FILE; BEGIN;
      CREATE TABLE namespace(id INTEGER PRIMARY KEY,uri TEXT NOT NULL UNIQUE);
      CREATE TABLE term(id INTEGER PRIMARY KEY,ns INTEGER NOT NULL,tail TEXT NOT NULL,UNIQUE(ns,tail));
      CREATE TABLE graph_sources(id INTEGER PRIMARY KEY,source TEXT NOT NULL UNIQUE,prefix TEXT NOT NULL,release TEXT NOT NULL,edges INTEGER,sha256 TEXT);
      CREATE TABLE edge(s INTEGER NOT NULL,p INTEGER NOT NULL,o INTEGER NOT NULL,src INTEGER NOT NULL,k TEXT NOT NULL,ev TEXT NOT NULL, UNIQUE(src,k));
      CREATE TABLE preferred_label(term INTEGER PRIMARY KEY,display TEXT NOT NULL);
      CREATE TABLE alias(label TEXT NOT NULL,term INTEGER NOT NULL,display TEXT NOT NULL,origin TEXT NOT NULL,PRIMARY KEY(label,term)) WITHOUT ROWID;
      CREATE TABLE label_sources(source TEXT PRIMARY KEY,release TEXT NOT NULL,rows INTEGER NOT NULL,sha256 TEXT NOT NULL);`);
    const intern = terms(db);
    const put = db.prepare('INSERT INTO edge VALUES (?,?,?,?,?,?)');
    const putPreferred = db.prepare('INSERT INTO preferred_label VALUES (?,?)');
    const putAlias = db.prepare('INSERT OR IGNORE INTO alias VALUES (?,?,?,?)');
    const lookup = db.prepare('SELECT t.id FROM term t JOIN namespace n ON n.id=t.ns WHERE n.uri=? AND t.tail=?');
    const putSource = db.prepare('INSERT INTO graph_sources(source,prefix,release) VALUES (?,?,?)');
    const finish = db.prepare('UPDATE graph_sources SET edges=?,sha256=? WHERE id=?');
    const totals = {};
    async function loadLabels(input, origin) {
      let rows = 0;
      const hash = createHash('sha256');
      await readLines(input,line => {
        hash.update(line+'\n');
        const wires = parseSop(line);
        const [w] = wires;
        if (wires.length !== 1 || w.type !== 'kb.label' || attrFirst(w,'source') !== origin ||
            !labelsSchema.validate(wires,{strictUnknownTypes:true}).ok) throw new Error('Invalid graph label');
        const iri = attrFirst(w,'term'), label = attrFirst(w,'text');
        if (!label.trim() || attrFirst(w,'source_id') !== iri) throw new Error('Invalid label evidence');
        const term = lookup.get(...splitTerm(iri));
        if (!term) throw new Error('Unbound label '+iri);
        putAlias.run(normalizeLabel(label),term.id,label,origin);
        if (attrFirst(w,'preferred') === 'true') putPreferred.run(term.id,label);
        rows++;
      });
      return {rows,sha256:hash.digest('hex')};
    }
    for (const source of sources) {
      const release = catalog[source];
      if (!release) throw new Error('Unknown graph release ' + source);
      let count = 0, prefix, src;
      const hash = createHash('sha256');
      await readLines(join(inputs,source+'.sop.gz'), line => {
        hash.update(line+'\n');
        const wires = parseSop(line);
        const check = validator.validate(wires, {strictUnknownTypes:true});
        const [w] = wires;
        if (wires.length !== 1 || !check.ok || w.type !== 'kb.edge' || !w.id.startsWith(source+'.') || attrFirst(w,'source') !== source) {
          throw new Error('Invalid edge in '+source+' at line '+(count+1));
        }
        const [s,p,o,ev] = ['subject','predicate','object','source_id'].map(key => attrFirst(w,key));
        if (![s,p,o,ev].every(v => v.trim())) throw new Error('Empty graph field in '+w.id);
        if (![s,p,o].every(iri => /^[a-z][a-z0-9+.-]*:[^\s]+$/iu.test(iri))) throw new Error('Invalid graph IRI in '+w.id);
        if (!count) {
          prefix = release.evidence_prefix ?? '';
          src = Number(putSource.run(source,prefix,JSON.stringify(release)).lastInsertRowid);
        }
        if (!ev.startsWith(prefix)) throw new Error('Inconsistent source evidence prefix in '+w.id);
        put.run(intern(s),intern(p),intern(o),src,w.id.slice(source.length+1),ev.slice(prefix.length));
        count++;
      });
      if (!count) throw new Error('Empty graph '+source);
      await loadLabels(join(inputs,source+'.labels.sop.gz'),source);
      finish.run(count,hash.digest('hex'),src); totals[source]=count;
      console.error(source+' validated and stored '+count+' edges');
    }
    if (sources.includes('wikidata5m')) {
      const origin = 'wikidata_english';
      const {rows,sha256} = await loadLabels(join(inputs,'wikidata_english.labels.sop.gz'),origin);
      db.prepare('INSERT INTO label_sources VALUES (?,?,?,?)').run(origin,JSON.stringify(labelReleases[origin]),rows,sha256);
    }
    db.exec('CREATE INDEX edge_out ON edge(s,p); CREATE INDEX edge_in ON edge(o,p); COMMIT;');
    if (sopInput) db.exec('PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;');
    const sop = sopInput && ingestSopCatalog(db, sopInput);
    if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw new Error('Portable index failed integrity check');
    db.close(); db = null;
    const bytes = statSync(tmp).size;
    if (bytes > maxBytes) throw new Error('Portable index exceeds byte budget');
    renameSync(tmp,path);
    return { bytes,maxBytes,records,edges:totals, ...(sop && { format: 2, catalog: sop }) };
  } finally { db?.close(); if (existsSync(tmp)) rmSync(tmp); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = join(knowledge,'data');
  const inputs = join(data, 'browser-inputs');
  const legacy = process.argv.slice(2).join(' ') === '--legacy';
  if (process.argv.length > 2 && !legacy) throw new Error('Supported option: --legacy');
  const archived = join(data, 'browser-v1.sqlite');
  if (existsSync(archived)) {
    console.log(JSON.stringify(await upgradeBrowserPack({ source: archived, archiveOnly: legacy }), null, 2));
  } else {
    const candidate = join(data, 'browser-v1.sqlite-part-' + randomUUID());
    try {
      await buildBrowser({
        path: candidate, inputs, articles: join(data, 'simplewiki.sop.gz'), englishArticles: join(data, 'enwiki.sop.gz'),
        definitions: join(inputs, 'wordnet31.kind-definitions.sop.gz'),
      });
      console.log(JSON.stringify(await upgradeBrowserPack({ source: candidate, archiveOnly: legacy }), null, 2));
    } finally {
      if (existsSync(candidate)) rmSync(candidate);
    }
  }
}
