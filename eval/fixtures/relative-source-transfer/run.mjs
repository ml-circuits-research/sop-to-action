import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { binding, goldDigest, rows } from './panel.mjs';
import { inspect } from '../source-selector-transfer/oracle.mjs';

const runtime = resolve(process.argv[2] ?? fileURLToPath(new URL('../../../', import.meta.url)));
const path = process.argv[3] ?? fileURLToPath(new URL('./brainvss.json', import.meta.url));
const snapshot = loadSyntaxSnapshot(path);
const reader = replaySyntaxReader(snapshot, rows, binding);
const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
const app = await createSynthesizer({ nluReader: reader, storage: 'memory' });
const results = [];
try {
  for (const row of rows) {
    const turn = await app.createSession().turn(row.turns[0], { captureStages: true, captureOutputTypes: true });
    const stages = turn.stages.map(({ name, outputCount, outputTypes }) => ({ name, outputCount, outputTypes }));
    results.push({ ...inspect(row, turn), stages });
  }
  reader.finish();
} finally {
  await app.close();
}

const counts = {};
for (const row of results) {
  const bucket = counts[row.mode] ??= {
    turns: 0, readerUnscored: 0, source: 0, semantic: 0, goal: 0, tool: 0, publicEffect: 0, complete: 0,
  };
  bucket.turns++;
  bucket.readerUnscored += Number(row.complete === null);
  for (const key of ['source', 'semantic', 'goal', 'tool', 'publicEffect', 'complete']) {
    bucket[key] += Number(row[key] === true);
  }
}
console.log(JSON.stringify({ goldDigest, parseDigest: snapshot.parseDigest, counts, results }, null, 2));
