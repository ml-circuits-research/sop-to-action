import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { inspect } from './oracle.mjs';
import { binding, goldDigest, rows } from './panel.mjs';

const runtime = resolve(process.argv[2] ?? fileURLToPath(new URL('../../../', import.meta.url)));
const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
const snapshotPath = process.argv[3] ?? fileURLToPath(new URL('./brainvss.json', import.meta.url));
const snapshot = loadSyntaxSnapshot(snapshotPath);
const reader = replaySyntaxReader(snapshot, rows, binding);
const app = await createSynthesizer({ nluReader: reader, storage: 'memory' });
const results = [];
try {
  for (const row of rows) {
    const turn = await app.createSession().turn(row.turns[0], { captureOutputTypes: true });
    const stages = turn.stages.map(({ name, outputCount, outputTypes }) => ({ name, outputCount, outputTypes }));
    results.push({ ...inspect(row, turn), stages });
  }
  reader.finish();
} finally {
  await app.close();
}

const counts = {};
for (const row of results) {
  const count = counts[row.family] ??= { turns: 0, readerUnscored: 0, source: 0, planned: 0, complete: 0 };
  count.turns++;
  count.readerUnscored += Number(row.complete === null);
  count.source += Number(row.admitted === true);
  count.planned += Number(row.planned === true);
  count.complete += Number(row.complete === true);
}
console.log(JSON.stringify({ goldDigest, parseDigest: snapshot.parseDigest, counts, results }, null, 2));
