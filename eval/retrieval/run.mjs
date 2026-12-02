import { readFileSync } from 'node:fs';
import { delimiter, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { attrFirst, parseSop } from '../../src/core/sop.mjs';
import { digest } from '../external/sample.mjs';

const { values } = parseArgs({ options: {
  cases: { type: 'string', default: fileURLToPath(new URL('../fixtures/capability-retrieval/cases.json', import.meta.url)) },
  cache: { type: 'string', default: fileURLToPath(new URL('../../.cache/capability-retrieval', import.meta.url)) },
  repeats: { type: 'string', default: '5' },
} });

const descriptors = readFileSync(new URL('./capabilities.sop', import.meta.url), 'utf8');
const catalog = parseSop(descriptors).map((wire) => {
  const title = attrFirst(wire, 'title');
  const text = attrFirst(wire, 'text');
  if (wire.type !== 'retrieval.capability' || !title?.trim() || !text?.trim()) {
    throw new Error('Invalid capability declaration ' + wire.id);
  }
  return { id: wire.id, title, text };
});
const corpus = readFileSync(values.cases, 'utf8');
const queries = JSON.parse(corpus).map(({ id, prompt }) => ({ id, prompt }));
for (const rows of [catalog, queries]) {
  if (!rows.length || rows.some(({ id }) => typeof id !== 'string' || !id)
      || new Set(rows.map(({ id }) => id)).size !== rows.length) throw new Error('Invalid or repeated retrieval ID');
}
if (queries.some(({ prompt }) => typeof prompt !== 'string' || !prompt.trim())) throw new Error('Invalid retrieval prompt');
const cache = resolve(values.cache);
const run = spawnSync('python3', [fileURLToPath(new URL('./offline.py', import.meta.url)), cache, values.repeats], {
  env: { ...process.env, PYTHONPATH: [resolve(cache, 'python'), process.env.PYTHONPATH].filter(Boolean).join(delimiter),
    HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1', TOKENIZERS_PARALLELISM: 'false', OPENBLAS_NUM_THREADS: '1' },
  input: JSON.stringify({ catalog, queries, descriptorDigest: digest(descriptors), corpusDigest: digest(corpus) }),
  encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
});
if (run.error) throw run.error;
if (run.stderr) process.stderr.write(run.stderr);
if (run.status !== 0) process.exitCode = run.status ?? 1;
else process.stdout.write(run.stdout);
