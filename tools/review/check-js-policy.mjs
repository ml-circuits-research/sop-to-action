import { parseArgs } from 'node:util';
import { changedSnapshots, repositoryRoot } from './changed-js.mjs';
import { checkJavaScript } from './js-policy.mjs';
import { schemaIndex } from './js-policy-schema.mjs';

function run() {
  const { values } = parseArgs({ options: {
    base: { type: 'string' }, head: { type: 'string' }, staged: { type: 'boolean' }, help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log('Usage: node tools/review/check-js-policy.mjs [--staged | --base REF [--head REF]]');
    return;
  }
  const root = repositoryRoot(process.cwd());
  const snapshots = changedSnapshots(root, values);
  const findings = new Map();
  let checked = 0;
  for (const { tree, files, schema } of snapshots) {
    if (!files.length) continue;
    const declarations = schemaIndex(schema);
    for (const { name, text, ranges } of files) {
      checked++;
      for (const finding of checkJavaScript(text, declarations, ranges)) {
        const key = JSON.stringify([name, finding.line, finding.column, finding.code, finding.message]);
        if (!findings.has(key)) findings.set(key, { name, ...finding, trees: [] });
        findings.get(key).trees.push(tree);
      }
    }
  }
  for (const { name, line, column, code, message, trees } of findings.values()) {
    console.error(`${name}:${line}:${column} [${code}] (${trees.join(', ')}) ${message}`);
  }
  const violations = [...findings.values()].filter(finding => !finding.advisory).length;
  if (violations) {
    console.error(`SOP policy review found ${violations} decision(s). Check exact type and slot provenance and move language policy into SOP.`);
    process.exitCode = 1;
  } else {
    console.log(`SOP policy review checked ${checked} changed production JavaScript snapshot(s). Manual policy review is still required.`);
  }
}

try {
  run();
} catch (error) {
  console.error('SOP policy review could not complete: ' + (error.stderr?.trim() || error.message));
  process.exitCode = 2;
}
