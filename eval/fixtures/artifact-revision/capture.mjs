import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  runtime: { type: 'string' }, sqlite: { type: 'string' }, nlu: { type: 'string', default: 'brainvss' },
} });
const here = fileURLToPath(new URL('../../../', import.meta.url));
const runtimePath = values.runtime ? resolve(values.runtime) : here;
const runtimeModule = pathToFileURL(resolve(runtimePath, 'src/index.mjs'));
const { createSynthesizer } = await import(runtimeModule);
const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
cases.push(...JSON.parse(readFileSync(new URL("./bounded.json", import.meta.url), "utf8")));
const runtime = await createSynthesizer({ nluStrategy: values.nlu,
  sqlitePath: resolve(values.sqlite ?? resolve(here, 'knowledge/data/browser.sqlite')) });
const observed = [];

try {
  for (const { id, turns } of cases) {
    const session = runtime.createSession();
    const results = [];
    for (const { text, interrupt } of turns) {
      try {
        const turn = await session.turn(text, { captureStages: true,
          ...(interrupt && { syntaxSopOverride: '@injected chat.reply text="never delivered"' }),
        });
        results.push({
          reply: turn.reply, syntax: turn.syntax, status: turn.meta.status, nluStatus: turn.meta.nluStatus,
          stages: turn.stages.map(({ name, input, output }) => ({ name, input, output })),
        });
      } catch (error) {
        results.push({ error: error.message });
      }
    }
    observed.push({ id, turns: results });
  }
  console.log(JSON.stringify({ reader: runtime.nluEngine, cases: observed }));
} finally {
  await runtime.close();
}
