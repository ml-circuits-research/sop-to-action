import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { binding, goldDigest, rows } from './panel.mjs';
import { inspect } from './oracle.mjs';

const runtime = resolve(process.argv[2] ?? fileURLToPath(new URL('../../../', import.meta.url)));
const path = process.argv[3] ?? fileURLToPath(new URL('./candidate.brainvss.json', import.meta.url));
const snapshot = loadSyntaxSnapshot(path);
const reader = replaySyntaxReader(snapshot, rows, binding);
const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
const app = await createSynthesizer({ nluReader: reader, storage: 'memory' });
const results = [];

try {
  for (const row of rows) {
    const turn = await app.createSession().turn(row.turns[0], { captureOutputTypes: true });
    const stages = turn.stages.map(({ name, outputTypes }) => ({ name, outputTypes }));
    results.push({ ...inspect(row, turn), stages });
  }
  reader.finish();
} finally {
  await app.close();
}

const summarize = selected => ({
  total: selected.length,
  readerUnscored: selected.filter(row => row.complete === null).length,
  source: selected.filter(row => row.source).length,
  planned: selected.filter(row => row.planned).length,
  complete: selected.filter(row => row.complete === true).length,
});
const positiveIds = new Set(rows.filter(row => !row.reason).map(row => row.id));
console.log(JSON.stringify({
  goldDigest, parseDigest: snapshot.parseDigest,
  positive: summarize(results.filter(row => positiveIds.has(row.id))),
  controls: summarize(results.filter(row => !positiveIds.has(row.id))),
  results,
}, null, 2));
