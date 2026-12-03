import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { chmodSync, mkdtempSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { readPool, sampleCases } from '../../../../eval/external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../../../eval/external/syntax-snapshot.mjs';
import { createNluReader } from '../../../../src/nlu/reader.mjs';
import { loadNativeDialogues } from './native-inputs.mjs';

const pool = 'wildchat-1m';
const root = new URL('../../../../.cache/semantic-holdouts/', import.meta.url);

async function selection(percent, sampleSeed) {
  assert.match(sampleSeed, /^[a-zA-Z0-9_.-]{1,80}$/u);
  const { cases, manifestDigest } = readPool(pool);
  const frozen = await loadNativeDialogues();
  const excluded = new Set(frozen.conversations.filter(c => c.pool === pool).map(c => c.id));
  const eligible = cases.filter(c => !excluded.has(c.id));
  const selected = sampleCases(eligible, percent, sampleSeed);
  return { selected, binding: { pool, manifestDigest, percent, sampleSeed, nlu: 'brainvss' },
    poolSize: cases.length, eligible: eligible.length, excluded: cases.length - eligible.length };
}

async function prepare(percent, seed) {
  const { selected, binding } = await selection(percent, seed);
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const directory = mkdtempSync(join(fileURLToPath(root), 'capture-'));
  const path = join(directory, 'syntax.json');
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selected);
  let valid = 0;
  try {
    for (const item of selected) for (const text of item.turns) {
      const parse = await reader.parse(text);
      if (parse.status === 'unavailable') throw new Error('BrainVSS is unavailable');
      if (parse.status === 'ok') valid++;
    }
    if (!valid) throw new Error('No valid syntax obtained for this sample');
    reader.save(path, binding);
    chmodSync(path, 0o600);
  } finally { await reader.close(); }
  console.log(JSON.stringify({ seed, percent, conversations: selected.length, path }));
}

export async function loadSemanticHoldout(path) {
  const snapshot = loadSyntaxSnapshot(path);
  const { selected, binding, poolSize, eligible, excluded } = await selection(snapshot.percent, snapshot.sampleSeed);
  assert.equal(snapshot.reader, 'brainvss');
  const reader = replaySyntaxReader(snapshot, selected, binding);
  const conversations = [];
  const readerStatus = {};
  const readerModels = new Set();
  for (const item of selected) {
    const rows = [];
    for (const text of item.turns) {
      const parse = await reader.parse(text);
      readerStatus[parse.status] = (readerStatus[parse.status] ?? 0) + 1;
      if (parse.readerModel) readerModels.add(parse.readerModel.sha256);
      rows.push({ parse });
    }
    conversations.push({ pool, rows });
  }
  reader.finish();
  return { conversations, metadata: { ...binding, poolSize, eligible, excludedFrozenConversations: excluded,
    readerStatus, readerModels: [...readerModels].sort(), digests: { sample: snapshot.sample, parses: snapshot.parseDigest } } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { percent: { type: 'string', default: '1' }, seed: { type: 'string' } } });
  await prepare(Number(values.percent), values.seed ?? randomBytes(8).toString('hex'));
}
