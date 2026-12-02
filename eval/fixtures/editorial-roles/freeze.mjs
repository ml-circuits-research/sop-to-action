// Project the unchanged archived reads for the 24 selected dialogues.
import { resolve } from 'node:path';
import { selectEditorialRoles } from './select.mjs';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';

const { rows, selectionDigest, manifestDigest } = selectEditorialRoles();
const { cases } = readPool('wildchat-1m');
const sources = process.argv.slice(2);
if (sources.length !== 2) throw new Error('Provide the two archived WildChat syntax snapshots');
const captured = new Map();
const provenance = [];
for (const path of sources) {
  const snapshot = loadSyntaxSnapshot(resolve(path));
  const { pool, sampleSeed, percent, nlu, parseDigest } = snapshot;
  if (pool !== 'wildchat-1m' || percent !== 1 || snapshot.manifestDigest !== manifestDigest) throw new Error('Unexpected snapshot corpus');
  const selected = sampleCases(cases, percent, sampleSeed);
  const replay = replaySyntaxReader(snapshot, selected, { pool, manifestDigest, percent, sampleSeed, nlu });
  provenance.push({ sampleSeed, parseDigest });
  for (const item of selected) {
    const focus = rows.find(row => row.conversation === item.id);
    const parses = [];
    for (const [index, text] of item.turns.entries()) {
      const parsed = await replay.parse(text);
      if (focus && index < focus.turn) {
        parses.push({ sop: parsed.sop, status: parsed.status, candidates: parsed.candidateCount,
          ...(parsed.admission !== undefined ? { admission: parsed.admission } : {}) });
      }
    }
    if (focus) {
      if (captured.has(focus.id)) throw new Error('Overlapping snapshot conversations');
      captured.set(focus.id, parses);
    }
  }
  replay.finish();
}
if (captured.size !== rows.length) throw new Error('Missing frozen reads');
const prefixReads = rows.map(({ id, turn }) => {
  const parses = captured.get(id);
  if (parses.length !== turn) throw new Error('Incomplete frozen prefix');
  return { id, parses };
});
console.log(JSON.stringify({ manifestDigest, selectionDigest, provenance, parseDigest: digest(JSON.stringify(prefixReads)), prefixReads }));
