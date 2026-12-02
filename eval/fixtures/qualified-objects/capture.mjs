import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { controlled } from './controlled.mjs';

const { values } = parseArgs({ options: {
  runtime: { type: 'string', default: '.' },
  sqlite: { type: 'string', default: 'knowledge/data/browser.sqlite' },
  controlled: { type: 'boolean' },
  nlu: { type: 'string', default: 'brainvss' },
} });
const panel = readFileSync(new URL('./panel.json', import.meta.url));
const digest = createHash('sha256').update(panel).digest('hex');
const { createSynthesizer } = await import(pathToFileURL(resolve(values.runtime, 'src/index.mjs')));
const app = await createSynthesizer(values.controlled
  ? { storage: 'memory', records: [], nluReader: { name: 'controlled-syntax' } }
  : { sqlitePath: resolve(values.sqlite), nluStrategy: values.nlu });

try {
  const cases = [];
  for (const { id, text } of JSON.parse(panel)) {
    if (values.controlled && !controlled.has(id)) continue;
    const syntaxSopOverride = values.controlled ? controlled.get(id) : undefined;
    try {
      const { circuit, reply, meta, stages } = await app.createSession().turn(text, { captureStages: true, syntaxSopOverride });
      cases.push({ id, reply, status: meta.status, nluStatus: meta.nluStatus,
        wires: circuit.activeWires(), stages: stages.map(({ name, output }) => ({ name, output })) });
    } catch (error) {
      cases.push({ id, error: error.message });
    }
  }
  console.log(JSON.stringify({ reader: app.nluEngine, digest, cases }));
} finally {
  await app.close();
}
