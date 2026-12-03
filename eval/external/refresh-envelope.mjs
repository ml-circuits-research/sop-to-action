import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFixedPool } from '../fixed.mjs';
import { readPool, sampleCases } from './sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader, recordingSyntaxReader } from './syntax-snapshot.mjs';
import { createNluReader } from '../../src/nlu/reader.mjs';
import { sourceEnvelopeProjection } from '../../src/nlu/source-envelope.mjs';

// Only refresh the source-boundary policy. An upstream reader/model or ordinary
// normalization change requires a full live recording.
export async function refreshEnvelope(beforePath, afterPath, createReader = createNluReader) {
  if (resolve(beforePath) === resolve(afterPath)) throw new Error('Use a separate output path for the refreshed snapshot');
  const snapshot = loadSyntaxSnapshot(beforePath);
  const { pool, manifestDigest, percent, sampleSeed, nlu } = snapshot;
  const corpus = pool === 'fixed' ? readFixedPool() : readPool(pool);
  if (manifestDigest !== corpus.manifestDigest) throw new Error('Recorded corpus has changed');
  const sample = sampleCases(corpus.cases, percent, sampleSeed);
  const binding = { pool, manifestDigest, percent, sampleSeed, nlu };
  const stored = replaySyntaxReader(snapshot, sample, binding);
  let live;
  let refreshed = 0;
  let reused = 0;
  const reader = recordingSyntaxReader({
    name: snapshot.reader,
    async parse(text) {
      const old = await stored.parse(text);
      const projected = sourceEnvelopeProjection(text);
      const sameBoundary = old.admission && projected.admission
        && JSON.stringify(Object.entries(old.admission).sort()) === JSON.stringify(Object.entries(projected.admission).sort());
      const sameQuarantine = !old.admission && projected.status === 'quarantined'
        && old.sop === null && old.status === 'no-match' && old.candidateCount === 0;
      if (sameBoundary || sameQuarantine || (!old.admission && projected.status === 'ordinary')) {
        reused++;
        return old;
      }
      live ??= await createReader({ strategy: nlu });
      if (live.name !== snapshot.reader) throw new Error('Live reader does not match the snapshot');
      refreshed++;
      return live.parse(text);
    },
    close() { return live?.close(); },
  }, sample);
  try {
    for (const item of sample) for (const turn of item.turns) await reader.parse(turn);
    stored.finish();
    const refresh = { policy: 'source_envelope', priorParseDigest: snapshot.parseDigest, reused, refreshed };
    reader.save(afterPath, { ...binding, refresh });
    return refresh;
  } finally { await reader.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 4) throw new Error('Usage: node eval/external/refresh-envelope.mjs BEFORE.json AFTER.json');
  console.log(JSON.stringify(await refreshEnvelope(...process.argv.slice(2)), null, 2));
}
