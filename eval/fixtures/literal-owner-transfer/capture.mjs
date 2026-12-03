import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { recordingSyntaxReader } from '../../external/syntax-snapshot.mjs';
import { binding, rows } from './panel.mjs';

const [runtime, output] = process.argv.slice(2);
if (!runtime || !output) throw new Error('Usage: node capture.mjs runtime output.json');
const { createNluReader } = await import(pathToFileURL(resolve(runtime, 'src/nlu/reader.mjs')).href);

process.env.PYTHONDONTWRITEBYTECODE ??= '1';
const reader = recordingSyntaxReader(await createNluReader({ strategy: binding.nlu }), rows);
try {
  for (const { turns: [prompt] } of rows) {
    await reader.parse(prompt);
  }
  reader.save(output, binding);
} finally {
  await reader.close();
}
