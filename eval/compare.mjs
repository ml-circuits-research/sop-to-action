import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { rescoreResults } from './rescore.mjs';
import { recordedStageOrder } from './external/stage-progress.mjs';
import { tally } from './external/run.mjs';

function verdicts(checks) {
  const values = new Map();
  for (const check of checks) {
    const series = values.get(check.name) ?? [];
    series.push(check.ok);
    values.set(check.name, series);
  }
  return values;
}

export function compareRuns(before, after) {
  for (const key of ['pool', 'manifestDigest', 'sampleSeed', 'percent', 'storage', 'nlu']) {
    if (before[key] !== after[key]) throw new Error('Incompatible runs: ' + key);
  }
  const oldCases = rescoreResults(before);
  const newCases = rescoreResults(after);
  if (oldCases.length !== newCases.length) throw new Error('Different conversation counts');
  const changed = [];
  const transitions = {};
  for (const [i, current] of newCases.entries()) {
    const prior = oldCases[i];
    if (current.id !== prior.id || current.transcript.length !== prior.transcript.length) {
      throw new Error('Mismatched conversation: ' + current.id);
    }
    for (const [j, turn] of current.transcript.entries()) {
      const old = prior.transcript[j];
      if (turn.n !== old.n || turn.user !== old.user) throw new Error('Mismatched turn: ' + current.id);
      const from = verdicts(old.checks), to = verdicts(turn.checks);
      for (const name of new Set([...from.keys(), ...to.keys()])) {
        const left = from.get(name) ?? [], right = to.get(name) ?? [];
        for (let n = 0; n < Math.max(left.length, right.length); n++) {
          const transition = (left[n] ?? 'unscored') + ' -> ' + (right[n] ?? 'unscored');
          transitions[transition] = (transitions[transition] ?? 0) + 1;
        }
      }
      if (old.assistant !== turn.assistant || old.outcome !== turn.outcome) {
        changed.push({ case: current.id, turn: turn.n, before: old.outcome, after: turn.outcome });
      }
    }
  }
  return { pool: before.pool, manifestDigest: before.manifestDigest, sampleSeed: before.sampleSeed, percent: before.percent,
    conversations: oldCases.length, before: tally(oldCases, recordedStageOrder(before)), after: tally(newCases, recordedStageOrder(after)), transitions, changed };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 4) throw new Error('Usage: npm run eval:compare -- BEFORE.json AFTER.json');
  console.log(JSON.stringify(compareRuns(...process.argv.slice(2).map(path => JSON.parse(readFileSync(path, 'utf8')))), null, 2));
}
