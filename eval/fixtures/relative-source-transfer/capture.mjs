import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { recordingSyntaxReader } from '../../external/syntax-snapshot.mjs';
import { binding, rows } from './panel.mjs';

const runtime = resolve(process.argv[2] ?? fileURLToPath(new URL('../../../', import.meta.url)));
const output = process.argv[3] ?? '.cache/relative-source-transfer/captured.brainvss.json';
process.env.PYTHONDONTWRITEBYTECODE ??= '1';
const { createNluReader } = await import(pathToFileURL(resolve(runtime, 'src/nlu/reader.mjs')).href);
const reader = recordingSyntaxReader(await createNluReader({ strategy: binding.nlu }), rows);
try {
  for (const { turns: [prompt] } of rows) {
    await reader.parse(prompt);
  }
  reader.save(output, binding);
} finally {
  await reader.close();
}
