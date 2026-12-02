import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { composePrompt, inspectClaimOpposition } from './oracle.mjs';

const { values } = parseArgs({ options: { record: { type: 'boolean' }, runtime: { type: 'string' } } });
const base = fileURLToPath(new URL('../../../', import.meta.url));
const runtime = resolve(values.runtime ?? base);
const snapshot = fileURLToPath(new URL('brainvss.json', import.meta.url));
const manifest = readFileSync(new URL('cases.json', import.meta.url), 'utf8');
const rows = JSON.parse(manifest).map(row => ({ ...row, prompt: composePrompt(row) }));
const selection = rows.map(({ id, prompt }) => ({ id, turns: [prompt] }));
const binding = {
  pool: 'authored-claim-opposition', manifestDigest: digest(manifest), percent: 100,
  sampleSeed: 'claim-opposition-v1', nlu: 'brainvss',
};

if (values.record) {
  const { createNluReader } = await import(pathToFileURL(resolve(runtime, 'src/nlu/reader.mjs')).href);
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selection);
  try {
    for (const { prompt } of rows) await reader.parse(prompt);
    reader.save(snapshot, binding);
  } finally {
    await reader.close();
  }
} else {
  const reader = replaySyntaxReader(loadSyntaxSnapshot(snapshot), selection, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const app = await createSynthesizer({ storage: 'memory', nluReader: reader });
  const results = [];
  try {
    for (const row of rows) {
      try {
        const turn = await app.createSession().turn(row.prompt);
        results.push({ id: row.id, cohort: row.cohort, nlu: turn.meta.nluStatus, ...inspectClaimOpposition(row, turn) });
      } catch (error) {
        results.push({ id: row.id, cohort: row.cohort, status: 'runtime_error', error: error.message, passed: false });
      }
    }
    reader.finish();
  } finally {
    await app.close();
  }
  const summary = {};
  for (const { cohort, passed, semanticCredit, verifiedAbstention } of results) {
    const counts = summary[cohort] ??= { passed: 0, semanticCredit: 0, verifiedAbstention: 0, total: 0 };
    counts.passed += Number(passed);
    counts.semanticCredit += Number(Boolean(semanticCredit));
    counts.verifiedAbstention += Number(Boolean(verifiedAbstention));
    counts.total++;
  }
  console.log(JSON.stringify({ binding, summary, results }, null, 2));
}
