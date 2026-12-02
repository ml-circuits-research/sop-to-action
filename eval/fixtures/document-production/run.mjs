import { readFileSync } from 'node:fs';
import { readPanel } from './panels.mjs';
import { inspect } from './oracle.mjs';

const paths = process.argv.slice(2);
if (!paths.length) throw new Error('Provide one or more capture JSON paths');

const dimensions = ['goal', 'compositionBoundary', 'sourceAdmission', 'suppliedBoundary', 'delivered',
  'fidelity', 'utility', 'isolated', 'malformedOpaque', 'blocked', 'hole', 'control', 'effectFree'];
const score = values => ({ pass: values.filter(value => value === true).length,
  total: values.filter(value => typeof value === 'boolean').length });

const reports = paths.map(path => {
  const { reader, panels } = JSON.parse(readFileSync(path, 'utf8'));
  return { path, reader, panels: panels.map(({ panel, digest, cases }) => {
    const expected = readPanel(panel);
    if (digest !== expected.digest || cases.length !== expected.rows.length) throw new Error('Wrong capture for ' + panel);
    const items = expected.rows.map((row, i) => {
      if (row.id !== cases[i].id) throw new Error('Unexpected capture case at index ' + i);
      return { id: row.id, ...inspect(row, cases[i]) };
    });
    const summary = Object.fromEntries(dimensions.map(key => [key, score(items.map(item => item[key]))]));
    summary.roles = score(items.flatMap(item => Object.values(item.roles ?? {}).flat()));
    summary.roleByType = Object.fromEntries(['audience', 'register', 'obligation', 'body'].map(role =>
      [role, score(items.flatMap(item => item.roles?.[role] ?? []))]));
    summary.deliveryByMode = Object.fromEntries(['compose', 'supplied'].map(mode => [mode,
      score(items.filter((_, i) => expected.rows[i].goal?.mode === mode).map(row => row.delivered))]));
    summary.utilityByMode = Object.fromEntries(['compose', 'supplied'].map(mode => [mode,
      score(items.filter((_, i) => expected.rows[i].goal?.mode === mode).map(row => row.utility))]));
    summary.errors = items.filter(item => item.error || item.nluStatus === 'error' || item.nluStatus === 'unavailable').length;
    return { panel, summary, items };
  }) };
});
console.log(JSON.stringify(reports, null, 2));
