import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateCases } from './validate.mjs';

const rows = JSON.parse(readFileSync(new URL('cases.json', import.meta.url), 'utf8'));

test('the frozen panel has authentic spans for every disposition and antecedent type', () => {
  assert.deepEqual(validateCases(rows), { bound: 10, ambiguous: 2, unknown: 3, nonreferential: 3 });
  assert.deepEqual(new Set(rows.flatMap(row => (row.targets ?? []).map(target => target.kind))),
    new Set(['artifact', 'preference', 'text']));
});

test('gold validator rejects offset corruption, duplicates and leak markers', () => {
  const corrupt = mutate => {
    const altered = structuredClone(rows);
    mutate(altered);
    return altered;
  };
  assert.throws(() => validateCases(corrupt(x => x[0].referring.start++)), /source mismatch/);
  assert.throws(() => validateCases(corrupt(x => x[4].targets[1] = x[4].targets[0])), /duplicate antecedent/);
  assert.throws(() => validateCases(corrupt(x => x[0].turns[0] += ' <gold>bound')), /annotated user text/);
  assert.throws(() => validateCases(corrupt(x => x[8].targets[0].artifact = 'unlisted-story')), /unknown or mixed artifact/);
  assert.throws(() => validateCases(corrupt(x => x[9].turns[1] += ' traveler-story')), /leaked artifact ID/);
});
