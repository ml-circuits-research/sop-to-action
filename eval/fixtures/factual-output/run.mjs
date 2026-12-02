import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { inspect, installedSource } from './oracle.mjs';

const { values } = parseArgs({ options: {
  record: { type: 'boolean' },
  articles: { type: 'boolean' },
  runtime: { type: 'string' },
  db: { type: 'string' },
} });
const filenames = values.articles ? ['articles.json'] : ['cases.json', 'source-controls.json'];
const inputs = filenames.map((name) => readFileSync(new URL(name, import.meta.url), 'utf8'));
const cases = inputs.flatMap((text) => JSON.parse(text));
const selection = cases.map(({ id, prompt }) => ({ id, turns: [prompt] }));
const binding = {
  pool: values.articles ? 'authored-factual-output-articles' : 'authored-factual-output', manifestDigest: digest(inputs.join('\n')), percent: 100,
  sampleSeed: 'factual-output-v1', nlu: 'brainvss',
};
const snapshot = fileURLToPath(new URL(values.articles ? 'articles.brainvss.json' : 'brainvss.json', import.meta.url));
const installed = fileURLToPath(new URL('../../../knowledge/data/browser.sqlite', import.meta.url));
const defaultRuntime = fileURLToPath(new URL('../../../', import.meta.url));

async function record() {
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selection);
  try {
    for (const { prompt } of cases) await reader.parse(prompt);
    reader.save(snapshot, binding);
  } finally {
    await reader.close();
  }
}

async function run(runtime, sqlitePath) {
  const captured = loadSyntaxSnapshot(snapshot);
  const reader = replaySyntaxReader(captured, selection, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const db = new DatabaseSync(sqlitePath, { readOnly: true });
  const app = await createSynthesizer({ storage: 'sqlite', sqlitePath, nluReader: reader });
  const rows = [];
  const evidenceInputs = [];
  try {
    for (const test of cases) {
      const source = test.label ? installedSource(db, test) : {};
      if (source.records) evidenceInputs.push([test.label, source.records]);
      let turn;
      try {
        turn = await app.createSession().turn(test.prompt, { captureStages: true });
      } catch (error) {
        rows.push({ id: test.id, group: test.group, status: 'runtime_error', error: error.message });
        continue;
      }
      rows.push({ id: test.id, group: test.group, reader: turn.meta.nluStatus, ...inspect(test, turn, source) });
    }
    reader.finish();
  } finally {
    db.close();
    await app.close();
  }
  const group = (name) => {
    const members = rows.filter(({ group }) => group === name);
    return {
      cases: members.length,
      correctBound: members.filter(({ correctBound }) => correctBound).length,
      successful: members.filter(({ successful }) => successful).length,
      verifiedUnavailable: members.filter(({ verifiedUnavailable }) => verifiedUnavailable).length,
      verifiedLimit: members.filter(({ verifiedLimit }) => verifiedLimit).length,
      falseActivations: members.filter(({ falseActivation }) => falseActivation).length,
    };
  };
  return { inputDigest: binding.manifestDigest, syntaxDigest: captured.parseDigest,
    sourceDigest: digest(JSON.stringify(evidenceInputs)),
    readerUnscored: rows.filter(({ reader }) => reader && reader !== 'ok').length,
    runtimeErrors: rows.filter(({ status }) => status === 'runtime_error').length,
    exact: group('exact'), maximum: group('maximum'), control: group('control'), rows };
}

if (values.record) await record();
else console.log(JSON.stringify(await run(values.runtime ?? defaultRuntime, resolve(values.db ?? installed)), null, 2));
