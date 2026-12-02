import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { assessExtract, promptFor } from './oracle.mjs';

const raw = readFileSync(new URL('./cases.json', import.meta.url), 'utf8');
const cases = JSON.parse(raw);
const selected = cases.map((testCase) => ({ id: testCase.id, turns: [promptFor(testCase)] }));
const binding = {
  pool: 'authored-extractive-transfer', manifestDigest: digest(raw), percent: 100,
  sampleSeed: 'extractive-transfer-v1', nlu: 'brainvss',
};
const snapshot = fileURLToPath(new URL('./brainvss.json', import.meta.url));
const baselineSnapshot = fileURLToPath(new URL('./baseline-brainvss.json', import.meta.url));
const installed = fileURLToPath(new URL('../../../', import.meta.url));

export async function recordExtractiveSyntax(runtime = installed, snapshotPath = snapshot) {
  const { createNluReader } = await import(pathToFileURL(resolve(runtime, 'src/nlu/reader.mjs')).href);
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selected);
  try {
    for (const { turns: [prompt] } of selected) await reader.parse(prompt);
    reader.save(snapshotPath, binding);
  } finally {
    await reader.close();
  }
}

export async function runExtractiveTransfer(runtime = installed, snapshotPath = snapshot) {
  const captured = loadSyntaxSnapshot(snapshotPath);
  const reader = replaySyntaxReader(captured, selected, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const app = await createSynthesizer({ storage: 'memory', nluReader: reader });
  const rows = [];
  try {
    for (const testCase of cases) {
      const result = await app.createSession().turn(promptFor(testCase));
      const { status, nluStatus } = result.meta;
      const scorable = nluStatus === 'ok' || (testCase.control && nluStatus === 'no-match');
      const scored = scorable ? assessExtract(testCase, result.reply, status) : { matched: null };
      rows.push({
        id: testCase.id, family: testCase.family, nluStatus, status,
        stages: result.stages.map(({ name, outputCount }) => ({ name, outputCount })), ...scored,
      });
    }
    reader.finish();
  } finally {
    await app.close();
  }
  const count = (family) => {
    const group = rows.filter((row) => row.family === family);
    return [group.filter(({ matched }) => matched === true).length, group.length];
  };
  return {
    corpus: binding.manifestDigest, cases: rows.length, snapshot: captured.parseDigest,
    boundedInputs: captured.parses.filter(({ admission }) => admission?.type === 'source_envelope').length,
    readerNoMatch: rows.filter(({ nluStatus }) => nluStatus === 'no-match').length,
    readerUnscored: rows.filter(({ matched }) => matched === null).length,
    separateLine: count('separate-line'), inlineColon: count('inline-colon'), controls: count('control'), rows,
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  let runtime, snapshotPath, record = false;
  for (let i = 2; i < process.argv.length; i++) {
    const flag = process.argv[i];
    if (flag === '--record') record = true;
    else if (flag === '--baseline-syntax') snapshotPath = baselineSnapshot;
    else if (flag === '--runtime-dir' && process.argv[i + 1]) runtime = process.argv[++i];
    else throw new Error('Usage: node eval/fixtures/extractive-transfer/run.mjs [--record] [--runtime-dir DIRECTORY] [--baseline-syntax]');
  }
  if (record) await recordExtractiveSyntax(runtime, snapshotPath);
  else console.log(JSON.stringify(await runExtractiveTransfer(runtime, snapshotPath), null, 2));
}
