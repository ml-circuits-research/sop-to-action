import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { formatSop, parseSop, writeVal } from '../../../kernel/src/sop.mjs';
import { SchemaValidator } from '../../../kernel/src/schema-validator.mjs';

const root = new URL('../../../../', import.meta.url);
const pack = new URL('knowledge/data/browser.sqlite', root);
const catalog = new URL('knowledge/data/wikidata5m/property-names.sop', root);
const manifest = new URL('wikidata5m-properties.json', new URL('./', import.meta.url));
const sqliteSha256 = '1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84';
const options = process.argv.slice(2);
assert.ok(options.length === 0 || options.length === 1 && options[0] === '--write');
const hash = createHash('sha256');
for await (const chunk of createReadStream(pack)) hash.update(chunk);
assert.equal(hash.digest('hex'), sqliteSha256, 'SQLite pack digest does not match');
const namespace = 'http://www.wikidata.org/entity/';
const propertyNamespace = 'http://www.wikidata.org/prop/direct/';
const db = new DatabaseSync(fileURLToPath(pack), { readOnly: true });
let rows;
try {
  rows = db.prepare(`
    SELECT term.tail AS id, preferred_label.display AS head
    FROM (SELECT DISTINCT p FROM edge
          WHERE src = (SELECT id FROM graph_sources WHERE source = 'wikidata5m')) used
    JOIN term ON term.id = used.p
    JOIN namespace ON namespace.id = term.ns AND namespace.uri = ?
    LEFT JOIN preferred_label ON preferred_label.term = term.id
    ORDER BY CAST(substr(term.tail, 2) AS INTEGER), term.tail
  `).all(propertyNamespace);
} finally {
  db.close();
}
assert.equal(rows.length, 650);
const named = rows.filter(({ head }) => typeof head === 'string' && head.trim() !== '');
assert.equal(named.length, 642);
assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
const text = named.map(({ id, head }) => {
  assert.match(id, /^P[1-9][0-9]*$/u);
  return formatSop([{ id: 'wikidata5m.property.' + id, type: 'relation.lexeme', attrs: {
    head: [writeVal(head, 'string')], predicate: [writeVal(propertyNamespace + id, 'string')],
    namespace: [writeVal(namespace, 'string')], source: ['wikidata5m'],
  } }]);
}).join('\n') + '\n';
const validator = new SchemaValidator([new URL('knowledge/schema/semantic/relation-evidence.sop', root)]);
assert.ok(validator.validate(parseSop(text), { strictUnknownTypes: true }).ok);
const info = { format: 1, sqliteSha256, source: 'wikidata5m', table: 'preferred_label',
  propertyNamespace, predicateCount: rows.length, preferredLabelCount: named.length,
  unnamed: rows.filter(row => !named.includes(row)).map(row => row.id),
  catalogSha256: createHash('sha256').update(text).digest('hex') };
for (const [path, expected] of [[catalog, text], [manifest, JSON.stringify(info, null, 2) + '\n']]) {
  if (options[0] === '--write') writeFileSync(path, expected);
  else assert.equal(readFileSync(path, 'utf8'), expected, 'Frozen property catalog differs from pinned pack');
}
console.log(JSON.stringify(info));
