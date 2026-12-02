import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { verify } from './oracle.mjs';
import { rows, binding, goldDigest } from './panel.mjs';

const target = resolve(process.argv[2] ?? fileURLToPath(new URL('../../../', import.meta.url)));
const { createSynthesizer } = await import(pathToFileURL(resolve(target, 'src/index.mjs')).href);
const snapshot = loadSyntaxSnapshot(process.argv[3] ?? fileURLToPath(new URL('./brainvss.json', import.meta.url)));
const reader = replaySyntaxReader(snapshot, rows, binding);
const app = await createSynthesizer({ nluReader: reader, storage: 'memory' });
const results = [];
try {
  for (const row of rows) {
    const result = await app.createSession().turn(row.turns[0]);
    results.push(verify(row, result));
  }
  reader.finish();
} finally {
  await app.close();
}

const counts = {};
for (const row of results) {
  const bucket = counts[row.origin + '/' + row.family] ??= { total: 0, unscored: 0, complete: 0, content: 0 };
  bucket.total++;
  bucket.unscored += Number(row.complete === null);
  bucket.complete += Number(row.complete === true);
  bucket.content += Number(row.contentPass === true);
}
console.log(JSON.stringify({ goldDigest, parseDigest: snapshot.parseDigest, counts, results }, null, 2));
