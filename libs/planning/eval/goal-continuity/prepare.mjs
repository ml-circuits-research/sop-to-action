import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { casesDirectory, digest, features, name, perPool, pools, render, seed } from './fixtures.mjs';
import { semanticInput, sourceCases, sourceIdentity } from './source.mjs';

const { values } = parseArgs({ options: { write: { type: 'boolean' } } });
assert.equal(values.write, true, 'Run with --write to regenerate the bounded sample');
const targeted = ['composite', 'multiple roots', 'unresolved group', 'owned constraint', 'constraint alternative', 'goal role alternative',
  'information demand', 'conversation role', 'possessive', 'participant:history', 'participant:local', 'linked local context'];
const targetedWeights = new Set(targeted);
const sparsity = new Map();

function choose(pool) {
  const rows = sourceCases(pool).map(({ filename, item }) => {
    const input = semanticInput(item).circuit.wires;
    const tags = features(input);
    tags.add('category:' + item.category);
    tags.add(item.prior.length ? 'follow-up' : 'initial turn');
    return { source: sourceIdentity(item, filename), conversation: item.id, input, tags,
      rank: digest(JSON.stringify([seed, pool, item.id, item.current.position])) };
  });
  const selected = [];
  const seen = new Set();
  const coverage = new Map();
  const weight = tag => targetedWeights.has(tag) ? 6 : tag.startsWith('category:') ? 2 : 1;
  const score = candidate => [...candidate.tags].reduce((sum, tag) =>
    sum + weight(tag) / (1 + (coverage.get(tag) ?? 0)) ** 2 / (1 + (sparsity.get(tag) ?? 0)) ** 0.5, 0);
  function take(predicate) {
    const options = rows.filter(row => !seen.has(row.conversation) && predicate(row));
    options.sort((a, b) => score(b) - score(a) || a.rank.localeCompare(b.rank));
    if (!options.length) return;
    const [chosen] = options;
    selected.push(chosen);
    seen.add(chosen.conversation);
    for (const tag of chosen.tags) coverage.set(tag, (coverage.get(tag) ?? 0) + 1);
  }
  for (const status of ['missing_syntax', 'no_licensed_goal']) {
    for (let count = 0; count < 2; count++) take(row => row.tags.has('outcome:' + status));
  }
  for (const tag of targeted) {
    if (!coverage.has(tag)) take(row => row.tags.has(tag));
  }
  while (selected.length < perPool) {
    const before = selected.length;
    take(() => true);
    assert.ok(selected.length > before, 'Source pool lacks distinct tasks');
  }
  for (const tag of coverage.keys()) sparsity.set(tag, (sparsity.get(tag) ?? 0) + 1);
  return selected;
}

const rows = pools.flatMap(choose);
assert.equal(rows.length, perPool * pools.length);
mkdirSync(casesDirectory, { recursive: true });
const expected = new Set(rows.map(({ source }) => name(source)));
assert.ok(readdirSync(casesDirectory).every(filename => expected.has(filename)), 'Refusing to remove cases from an earlier sample');
for (const { source, input } of rows) writeFileSync(new URL(name(source), casesDirectory), render(source, input));
console.log(JSON.stringify({ cases: rows.length, perPool, seed }));
