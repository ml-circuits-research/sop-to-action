import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { binding as originalBinding, rows as originalRows } from '../supplied-text-transfer/panel.mjs';
import { binding, rows } from './panel.mjs';

const [baselineRuntime, candidateRuntime] = process.argv.slice(2).map(path => resolve(path));
const baseline = fileURLToPath(new URL('./brainvss.json', import.meta.url));
const original = fileURLToPath(new URL('../supplied-text-transfer/brainvss.json', import.meta.url));
const load = (runtime, file) => import(pathToFileURL(resolve(runtime, 'src/nlu', file)).href);
const { sourceEnvelopeProjection: beforeProjection } = await load(baselineRuntime, 'source-envelope.mjs');
const { sourceEnvelopeProjection: afterProjection } = await load(candidateRuntime, 'source-envelope.mjs');
const signature = value => JSON.stringify(Object.entries(value ?? {}).sort());

let liveReader;
const panels = [
  { name: 'heldOut', path: baseline, cases: rows, binding },
  { name: 'original', path: original, cases: originalRows, binding: originalBinding },
];

async function refresh({ name, path, cases, binding: sampleBinding }) {
  const snapshot = loadSyntaxSnapshot(path);
  const oldReader = replaySyntaxReader(snapshot, cases, sampleBinding);
  const changed = [];
  const capture = recordingSyntaxReader({
    name: snapshot.reader,
    async parse(text) {
      const saved = await oldReader.parse(text);
      const before = beforeProjection(text);
      const after = afterProjection(text);
      if (signature(before.admission) !== signature(saved.admission)) {
        throw new Error('Baseline capture does not match admission policy');
      }
      if (before.status === after.status && signature(before.admission) === signature(after.admission)) return saved;
      if (!liveReader) {
        const { createNluReader } = await load(candidateRuntime, 'reader.mjs');
        liveReader = await createNluReader({ strategy: snapshot.nlu });
        if (liveReader.name !== snapshot.reader) throw new Error('Candidate uses a different reader');
      }
      changed.push(cases[readIndex].id);
      return liveReader.parse(text);
    },
  }, cases);

  let readIndex = 0;
  for (const { turns: [text] } of cases) {
    await capture.parse(text);
    readIndex++;
  }
  oldReader.finish();
  const metadata = { refreshed: changed.length, reused: cases.length - changed.length, changed };
  capture.save('.cache/reshape-transfer/' + name + '.candidate.brainvss.json', sampleBinding);
  return metadata;
}

const refreshed = {};
try {
  for (const panel of panels) {
    refreshed[panel.name] = await refresh(panel);
  }
  console.log(JSON.stringify(refreshed, null, 2));
} finally {
  await liveReader?.close();
}
