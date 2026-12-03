import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { binding as reshapeBinding, rows as reshapeRows } from '../reshape-transfer/panel.mjs';
import { binding as selectorBinding, rows as selectorRows } from '../source-selector-transfer/panel.mjs';
import { binding as relativeBinding, rows as relativeRows } from '../relative-source-transfer/panel.mjs';
import { binding as nominalBinding, rows as nominalRows } from '../nominal-request-transfer/panel.mjs';
import { binding as quantityBinding, rows as quantityRows } from '../quantity-request-transfer/panel.mjs';
import { binding as authorityBinding, rows as authorityRows } from '../local-authority-transfer/panel.mjs';
import { binding as outputBinding, rows as outputRows } from '../output-role-transfer/panel.mjs';
import { binding, rows } from './panel.mjs';

const [baselineRuntime, candidateRuntime] = process.argv.slice(2).map(path => resolve(path));
const load = (runtime, filename) => import(pathToFileURL(resolve(runtime, 'src/nlu', filename)).href);
const { sourceEnvelopeProjection: baseline } = await load(baselineRuntime, 'source-envelope.mjs');
const { sourceEnvelopeProjection: candidate } = await load(candidateRuntime, 'source-envelope.mjs');
const signature = value => JSON.stringify(Object.entries(value ?? {}).sort());
const panels = [
  { name: 'heldOut', file: './brainvss.json', cases: rows, binding },
  { name: 'authority', file: '../local-authority-transfer/brainvss.json', cases: authorityRows, binding: authorityBinding },
  { name: 'output', file: '../output-role-transfer/candidate.brainvss.json', cases: outputRows, binding: outputBinding },
  { name: 'nominal', file: '../quantity-request-transfer/nominal.candidate.brainvss.json', cases: nominalRows, binding: nominalBinding },
  { name: 'quantity', file: '../output-role-transfer/quantity.candidate.brainvss.json', cases: quantityRows, binding: quantityBinding },
  { name: 'relative', file: '../relative-source-transfer/brainvss.json', cases: relativeRows, binding: relativeBinding },
  { name: 'reshape', file: '../source-selector-transfer/reshape.candidate.brainvss.json', cases: reshapeRows, binding: reshapeBinding },
  { name: 'selector', file: '../nominal-request-transfer/selector.candidate.brainvss.json', cases: selectorRows, binding: selectorBinding },
];

process.env.PYTHONDONTWRITEBYTECODE ??= '1';
let live;
async function refresh({ name, file, cases, binding: panelBinding }) {
  const path = fileURLToPath(new URL(file, import.meta.url));
  const snapshot = loadSyntaxSnapshot(path);
  const replay = replaySyntaxReader(snapshot, cases, panelBinding);
  const changed = [];
  let index = 0;
  const recording = recordingSyntaxReader({
    name: snapshot.reader,
    async parse(text) {
      const previous = await replay.parse(text);
      const before = baseline(text);
      const after = candidate(text);
      if (signature(before.admission) !== signature(previous.admission)) {
        throw new Error('Frozen snapshot disagrees with baseline policy: ' + cases[index].id);
      }
      if (before.status === after.status && signature(before.admission) === signature(after.admission)) {
        return previous;
      }
      if (!live) {
        const { createNluReader } = await load(candidateRuntime, 'reader.mjs');
        live = await createNluReader({ strategy: snapshot.nlu });
      }
      if (live.name !== snapshot.reader) throw new Error('Candidate uses a different reader');
      changed.push(cases[index].id);
      return live.parse(text);
    },
  }, cases);
  for (const { turns: [text] } of cases) {
    await recording.parse(text);
    index++;
  }
  replay.finish();
  if (changed.length) {
    recording.save('.cache/effect-scope-transfer/' + name + '.candidate.brainvss.json', panelBinding);
  }
  return { changed, refreshed: changed.length, reused: cases.length - changed.length };
}

try {
  const results = {};
  for (const panel of panels) {
    results[panel.name] = await refresh(panel);
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  await live?.close();
}
