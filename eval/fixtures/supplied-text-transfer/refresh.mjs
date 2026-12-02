import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { rows, binding } from './panel.mjs';

const [baseDir, candidateDir] = process.argv.slice(2).map(path => resolve(path));
const directory = '.cache/supplied-text-transfer/';
const baseline = loadSyntaxSnapshot(fileURLToPath(new URL('./brainvss.json', import.meta.url)));
const old = replaySyntaxReader(baseline, rows, binding);
const load = (runtime, file) => import(pathToFileURL(resolve(runtime, 'src/nlu', file)).href);
const { sourceEnvelopeProjection: baselineProjection } = await load(baseDir, 'source-envelope.mjs');
const { sourceEnvelopeProjection: candidateProjection } = await load(candidateDir, 'source-envelope.mjs');
const signature = value => JSON.stringify(Object.entries(value ?? {}).sort());

let reader;
let refreshed = 0;
const capture = recordingSyntaxReader({
  name: baseline.reader,
  async parse(text) {
    const saved = await old.parse(text);
    const before = baselineProjection(text);
    const after = candidateProjection(text);
    if (signature(before.admission) !== signature(saved.admission)) {
      throw new Error('Frozen baseline admission differs from snapshot geometry');
    }
    if (before.status === after.status && signature(before.admission) === signature(after.admission)) {
      return saved;
    }
    if (!reader) {
      const { createNluReader } = await load(candidateDir, 'reader.mjs');
      reader = await createNluReader({ strategy: baseline.nlu });
      if (reader.name !== baseline.reader) throw new Error('Candidate uses a different reader');
    }
    refreshed++;
    return reader.parse(text);
  },
  close() { return reader?.close(); },
}, rows);
try {
  for (const { turns: [text] } of rows) await capture.parse(text);
  old.finish();
  capture.save(directory + 'candidate.brainvss.json', binding);
  console.log(JSON.stringify({ refreshed, reused: rows.length - refreshed }));
} finally { await capture.close(); }
