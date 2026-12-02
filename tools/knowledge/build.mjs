import { createReadStream, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { parseSop, attrFirst } from '../../src/core/sop.mjs';
import { SchemaValidator } from '../../src/core/schema-validator.mjs';
import { normalizeLabel } from '../../src/knowledge-pack/store.mjs';

const schema = fileURLToPath(new URL('../../knowledge/schema/data/record.sop', import.meta.url));
const releases = JSON.parse(readFileSync(new URL('../../knowledge/sources/releases.json', import.meta.url)));

export async function buildPack(output, inputs) {
  if (!inputs.length) throw new Error('Supply the validated-source .sop.gz files to include in the pack.');
  const target = resolve(output);
  mkdirSync(dirname(target), { recursive: true });
  const temporary = target + '.part-' + randomUUID();
  const validator = new SchemaValidator([schema]);
  const db = new DatabaseSync(temporary);
  let closed = false;
  try {
    db.exec(`PRAGMA page_size=8192; PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; PRAGMA temp_store=FILE;
      PRAGMA cache_size=-65536;
      CREATE TABLE records(id TEXT PRIMARY KEY, label TEXT NOT NULL, relation TEXT NOT NULL, sop TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE sources(source TEXT PRIMARY KEY, release TEXT NOT NULL, records INTEGER NOT NULL, sop_sha256 TEXT NOT NULL);
      BEGIN;`);
    const put = db.prepare('INSERT INTO records VALUES (?,?,?,?)');
    const putSource = db.prepare('INSERT INTO sources VALUES (?,?,?,?)');
    const totals = {};
    for (const input of inputs) {
      const hash = createHash('sha256');
      let source, count = 0;
      const pending = [];
      const flush = () => {
        const valid = validator.validate(pending.map((item) => item.wire), { strictUnknownTypes: true });
        if (!valid.ok) throw new Error(`Invalid knowledge declaration in ${input}: ${JSON.stringify(valid.violations[0])}`);
        for (const { wire, line } of pending) {
          const label = normalizeLabel(attrFirst(wire, 'label'));
          const relation = attrFirst(wire, 'relation');
          const origin = attrFirst(wire, 'source');
          source ??= origin;
          if (wire.type !== 'kb.record' || !label || !relation || !attrFirst(wire, 'value').trim()
            || !attrFirst(wire, 'source_id').trim() || origin !== source || !Object.hasOwn(releases, origin)) {
            throw new Error(`Invalid knowledge identity or source: ${wire.id}`);
          }
          put.run(wire.id, label, relation, line);
          count++;
        }
        pending.length = 0;
      };
      const file = createReadStream(input);
      const uncompressed = createGunzip();
      file.on('error', err => uncompressed.destroy(err));
      const lines = createInterface({ input: file.pipe(uncompressed), crlfDelay: Infinity });
      try {
        for await (const line of lines) {
          hash.update(line + '\n');
          if (!line || line.startsWith('#')) continue;
          const wires = parseSop(line);
          if (wires.length !== 1) throw new Error(`Expected one declaration per line in ${input}`);
          pending.push({ wire: wires[0], line });
          if (pending.length === 2048) flush();
        }
        flush();
      } finally { lines.close(); file.destroy(); uncompressed.destroy(); }
      if (!count) throw new Error(`Empty source: ${input}`);
      const { archive, ...attribution } = releases[source];
      putSource.run(source, JSON.stringify(attribution), count, hash.digest('hex'));
      totals[source] = count;
      console.error(`Validated and indexed ${count} ${source} records.`);
    }
    db.exec('CREATE INDEX by_label ON records(label, id); CREATE INDEX by_relation ON records(label, relation, id); PRAGMA user_version=1; COMMIT;');
    if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw new Error('SQLite integrity check failed');
    db.close(); closed = true;
    renameSync(temporary, target);
    return totals;
  } finally {
    if (!closed) db.close();
    rmSync(temporary, { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , output, ...inputs] = process.argv;
  if (!output) throw new Error('Usage: node tools/knowledge/build.mjs OUTPUT.sqlite SOURCE.sop.gz ...');
  console.log(JSON.stringify(await buildPack(output, inputs)));
}
