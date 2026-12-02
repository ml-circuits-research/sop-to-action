import { fileURLToPath } from 'node:url';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { recordingSyntaxReader } from '../../external/syntax-snapshot.mjs';
import { seed, select } from './select.mjs';

const { rows, manifestDigest } = select();
const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), rows);
try {
  for (const { turns: [prompt] } of rows) await reader.parse(prompt);
  reader.save(fileURLToPath(new URL('./brainvss.json', import.meta.url)), {
    pool: 'wildchat-1m', manifestDigest, percent: 100, sampleSeed: seed, nlu: 'brainvss',
  });
} finally { await reader.close(); }
