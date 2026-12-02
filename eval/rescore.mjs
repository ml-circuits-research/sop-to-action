import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checkFixedTurn, readFixedPool } from './fixed.mjs';
import { evaluateExternalTurn } from './external/indicators.mjs';
import { recordedStageOrder } from './external/stage-progress.mjs';
import { tally } from './external/run.mjs';

export function rescoreResults(run) {
  let cases;
  if (run.pool === 'fixed') {
    const fixed = readFixedPool();
    if (fixed.manifestDigest !== run.manifestDigest) throw new Error('Fixed-case definitions have changed since recording.');
    cases = new Map(fixed.cases.map(item => [item.id, item]));
  }
  const results = run.results.map(({ transcript, ...item }) => {
    const scored = [];
    for (const original of transcript) {
      const { n, user, assistant, outcome } = original;
      const { checks, signals } = evaluateExternalTurn({ user, reply: assistant, outcome, history: scored });
      if (cases) checks.push(...checkFixedTurn(cases.get(item.id), n, assistant, scored));
      scored.push({ ...original, checks, signals });
    }
    return { ...item, transcript: scored };
  });
  return results;
}

export function rescore(run) {
  return tally(rescoreResults(run), recordedStageOrder(run));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3) throw new Error('Usage: npm run eval:rescore -- REPORT.json');
  console.log(JSON.stringify(rescore(JSON.parse(readFileSync(process.argv[2], 'utf8'))), null, 2));
}
