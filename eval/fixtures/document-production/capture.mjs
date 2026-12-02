import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { panels, readPanel } from './panels.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const { values } = parseArgs({ options: {
  runtime: { type: 'string', default: root },
  sqlite: { type: 'string', default: resolve(root, 'knowledge/data/browser.sqlite') },
  nlu: { type: 'string', default: 'brainvss' },
  panel: { type: 'string', multiple: true },
} });
const selected = (values.panel ?? panels).map(readPanel);
const runtimePath = resolve(values.runtime);
const { createSynthesizer } = await import(pathToFileURL(resolve(runtimePath, 'src/index.mjs')));
const app = await createSynthesizer({ sqlitePath: resolve(values.sqlite), nluStrategy: values.nlu });

try {
  const observed = [];
  for (const { panel, digest, rows } of selected) {
    const cases = [];
    for (const { id, text } of rows) {
      try {
        const { circuit, reply, meta, stages } = await app.createSession().turn(text, { captureStages: true });
        cases.push({
          id, reply, status: meta.status, nluStatus: meta.nluStatus,
          circuit: circuit.activeWires(), stages: stages.map(({ name, output }) => ({ name, output })),
        });
      } catch (error) {
        cases.push({ id, error: error.message });
      }
    }
    observed.push({ panel, digest, cases });
  }
  console.log(JSON.stringify({ reader: app.nluEngine, panels: observed }));
} finally {
  await app.close();
}
