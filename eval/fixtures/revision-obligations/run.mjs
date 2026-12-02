import { readFileSync } from 'node:fs';
import { panel, digest } from './panel.mjs';
import { inspect } from './oracle.mjs';

const files = process.argv.slice(2);
if (files.length === 0) throw new Error('Provide capture JSON paths');
const results = files.map(path => {
  const captured = JSON.parse(readFileSync(path));
  if (captured.digest !== digest || captured.cases.length !== panel.length) throw new Error('Unexpected panel: ' + path);
  const cases = panel.map((spec, i) => inspect(spec, captured.cases[i]));
  const summary = Object.fromEntries([['primary', false], ['pronoun diagnostics', true]].map(([name, diagnostic]) => {
    const rows = cases.filter(row => row.diagnostic === diagnostic);
    const documentRows = rows.filter(row => panel.find(spec => spec.id === row.id).recipient);
    const revisions = rows.flatMap(row => row.revisions);
    const controls = revisions.filter(revision => revision.controlPass !== undefined);
    const positives = revisions.filter(revision => revision.useful !== undefined);
    const count = (rows, pass) => rows.filter(row => row[pass]).length + '/' + rows.length;
    return [name, {
      draftUseful: count(documentRows, 'draftUseful'),
      carriedSource: count(positives, 'priorArtifact'),
      exactReference: count(positives, 'exactReference'),
      verifiedReduction: count(positives, 'verifiedReduction'),
      preservedActObject: count(positives, 'preservesActObject'),
      usefulReduction: count(positives, 'useful'),
      refusedMinimalSource: count(positives.filter(row => row.refusedMinimalSource !== undefined), 'refusedMinimalSource'),
      refusedConflictingBound: count(positives.filter(row => row.refusedConflictingBound !== undefined), 'refusedConflictingBound'),
      controls: count(controls, 'controlPass'),
    }];
  }));
  return { path, reader: captured.reader, summary, cases };
});
console.log(JSON.stringify(results, null, 2));
