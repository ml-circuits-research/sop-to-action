import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readPool } from './sample.mjs';
import { recognizeExactArithmetic, scoreExactArithmetic, summarizeObjectiveArithmetic } from './arithmetic-oracle.mjs';

export function rescoreArithmetic(report) {
  const results = report.results.map(entry => ({
    ...entry,
    transcript: entry.transcript.map(({ objectiveArithmetic: prior, ...turn }) => {
      const evidence = scoreExactArithmetic({ user: turn.user, reply: turn.assistant, outcome: turn.outcome });
      return evidence ? { ...turn, objectiveArithmetic: evidence } : turn;
    }),
  }));
  return {
    ...report,
    results,
    summary: {
      ...report.summary,
      objectiveArithmetic: summarizeObjectiveArithmetic(results.flatMap(entry => entry.transcript)),
    },
  };
}

function auditPools() {
  return Object.fromEntries(['wildchat-1m', 'wildbench-100'].map(pool => {
    const { cases, manifestDigest } = readPool(pool);
    const turns = cases.flatMap(entry => entry.turns);
    const eligible = turns.map(recognizeExactArithmetic).filter(Boolean);
    const domainError = eligible.filter(item => item.status === 'division_by_zero').length;
    return [pool, {
      manifestDigest, conversations: cases.length, turns: turns.length, eligible: eligible.length,
      finite: eligible.length - domainError, domainError,
    }];
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [option, ...paths] = process.argv.slice(2);
  let output;
  const read = path => rescoreArithmetic(JSON.parse(readFileSync(path, 'utf8')));
  if (option === '--audit-pools' && paths.length === 0) {
    output = auditPools();
  } else if (option === '--summary' && paths.length > 0) {
    const reports = paths.map(read);
    const turns = reports.flatMap(report => report.results.flatMap(entry => entry.transcript));
    output = {
      turns: turns.length,
      objectiveArithmetic: summarizeObjectiveArithmetic(turns),
      reports: reports.map((report, index) => ({
        path: paths[index], pool: report.pool, turns: report.summary.turns,
        objectiveArithmetic: report.summary.objectiveArithmetic,
      })),
    };
  } else if (option && paths.length === 0 && !option.startsWith('--')) {
    output = read(option);
  } else {
    throw new Error('Usage: node eval/external/rescore-arithmetic.mjs report.json | --summary report.json ... | --audit-pools');
  }
  console.log(JSON.stringify(output, null, 2));
}
