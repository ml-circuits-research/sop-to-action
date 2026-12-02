import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { recordingSyntaxReader } from '../../external/syntax-snapshot.mjs';
import { rows, binding, goldDigest } from './panel.mjs';

const runtime = resolve(process.argv[2] ?? '.');
const { createNluReader } = await import(pathToFileURL(resolve(runtime, 'src/nlu/reader.mjs')).href);
const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), rows);
try {
  for (const { turns: [prompt] } of rows) {
    await reader.parse(prompt);
  }
  reader.save('.cache/supplied-text-transfer/brainvss.json', binding);
  console.log(JSON.stringify({ cases: rows.length, goldDigest }));
} finally {
  await reader.close();
}
