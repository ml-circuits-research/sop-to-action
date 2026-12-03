import assert from 'node:assert/strict';
import { inspectGraphPremises } from '../../src/graph-rule-diagnostics.mjs';
import { parseGraphRules } from '../../src/graph-rules.mjs';
import { parseSop } from '../../src/sop.mjs';

const cases = [
  {
    name: 'one rooted join, 2,000 off-key records',
    anchor: 'goal',
    maxChecks: 5000,
    input: ['@goal sample.goal key=$wanted', ...Array.from({ length: 2000 },
      (_, i) => '@item.' + i + ' sample.record key=$key.' + i + ' bridge=$subject.' + i)],
    rules: '@ask graph.rule when="sample.goal key=?key" when="sample.record key=?key bridge=?subject" emit="sample.value ref.subject=?subject"',
  },
  {
    name: 'three independent ambiguous selectors',
    input: Array.from({ length: 150 }, (_, i) => '@item.' + i + ' sample.record key=$key.' + i),
    rules: '@ask graph.rule when="sample.record key=?a" when="sample.record key=?b" when="sample.record key=?c" emit="sample.value ref.subject=?a"',
  },
];
for (const scenario of cases) {
  const input = parseSop(scenario.input.join('\n'));
  const rules = parseGraphRules(scenario.rules);
  const runs = [];
  for (let attempt = 0; attempt < 31; attempt++) {
    const start = performance.now();
    const result = inspectGraphPremises(input, rules, 'sample.value', { anchor: scenario.anchor, maxChecks: scenario.maxChecks ?? 1000, maxMilliseconds: 1000 });
    if (attempt) runs.push({ milliseconds: performance.now() - start, checks: result.checks, status: result.status });
  }
  assert.equal(new Set(runs.map(run => run.checks)).size, 1);
  assert.equal(new Set(runs.map(run => run.status)).size, 1);
  runs.sort((a, b) => a.milliseconds - b.milliseconds);
  console.log(JSON.stringify({ case: scenario.name, facts: input.length, runs: runs.length, ...runs[15] }));
}
