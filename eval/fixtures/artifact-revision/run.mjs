import { readFileSync } from 'node:fs';
import { inspectCase } from './oracle.mjs';

const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
cases.push(...JSON.parse(readFileSync(new URL("./bounded.json", import.meta.url), "utf8")));
const paths = process.argv.slice(2);
if (!paths.length) throw new Error('Provide one or more capture JSON paths');
const reports = paths.map((path) => {
  const observed = JSON.parse(readFileSync(path, 'utf8'));
  if (observed.cases.length !== cases.length) throw new Error('Capture does not cover all authored cases');
  const items = cases.map((testCase, i) => ({
    id: testCase.id,
    turns: inspectCase(testCase, observed.cases[i]),
  }));
  const dimensions = ['priorDelivered', 'stored', 'reference', 'recognizedOperation',
    'executablePlan', 'delivery', 'fidelity', 'control'];
  const rows = items.flatMap(({ turns }) => turns);
  const score = (data, key) => ({
    pass: data.filter((row) => row[key] === true).length,
    scored: data.filter((row) => typeof row[key] === 'boolean').length,
  });
  const revisionRows = rows.filter(({ target }) => target);
  const summary = Object.fromEntries(dimensions.map((key) => [key,
    score(key === 'control' ? rows : revisionRows, key),
  ]));
  summary.wrongReferences = {
    count: revisionRows.filter(({ wrongReference }) => wrongReference).length,
    scored: revisionRows.length,
  };
  summary.initialDelivered = score(rows.filter(({ target }) => !target), 'priorDelivered');
  const firstLoss = {};
  for (const row of revisionRows) {
    const boundary = row.firstLoss ?? 'none';
    firstLoss[boundary] = (firstLoss[boundary] ?? 0) + 1;
  }
  return { path, reader: observed.reader, summary, firstLoss, items };
});
console.log(JSON.stringify(reports, null, 2));
