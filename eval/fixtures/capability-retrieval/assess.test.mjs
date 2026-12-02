import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assessCapabilityRankings } from './assess.mjs';

const panel = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const rows = (rank) => panel.map((item) => ({ id: item.id, ranks: rank(item) }));
const evaluate = (inputRows) => assessCapabilityRankings({ methods: { dense: { scale: 'cosine', rows: inputRows } } }).methods.dense;

test('recall remains independent of the acceptance gate and runnable operands', () => {
  const result = evaluate(rows(({ gold }) => gold.length === 1 ? [{ id: gold[0], score: 0.39 }] : []));
  assert.deepEqual(result.overall.recallAt1, [35, 35]);
  assert.deepEqual(result.overall.recallAt3, [35, 35]);
  assert.deepEqual(result.overall.acceptedCorrect, [0, 35]);
  assert.deepEqual(result.overall.executableEligibility, 28);
  assert.deepEqual(result.overall.observedBindings, [0, 49]);
  assert.deepEqual(result.byFamily.property.recallAt1, [5, 5]);
  assert.deepEqual(result.byKind.unbound.recallAt3, [6, 6]);
});

test('controls, near ties, and missing runners-up have distinct outcomes', () => {
  const result = evaluate(rows(({ gold, kind }) => {
    if (kind === 'ambiguous') return [{ id: gold[0], score: 0.6 }, { id: gold[1], score: 0.55 }];
    if (kind === 'unknown') return [{ id: 'arithmetic', score: 0.75 }];
    if (kind === 'unbound') return [{ id: gold[0], score: 0.75 }];
    return [];
  }));
  assert.deepEqual(result.overall.controlFalsePositives, [5, 14]);
  assert.deepEqual(result.overall.singleCandidateOnUnexecutable, [11, 21]);
  assert.deepEqual(result.noOperationControls, [5, 10]);
  assert.deepEqual(result.multipleOperationControls, [4, 4]);
  assert.deepEqual(result.allMultipleGoldAt3, [2, 4]);
  assert.equal(result.rows.find(({ kind }) => kind === 'ambiguous').abstention, 'margin');
});

test('binding observations and malformed rankings do not get hidden in retrieval metrics', () => {
  const supplied = rows(() => []);
  const bound = panel.findIndex(({ executable }) => executable);
  const unknown = panel.findIndex(({ kind }) => kind === 'unknown');
  supplied[bound].binding = { id: panel[bound].gold[0], valid: true };
  supplied[unknown].binding = { id: 'arithmetic', valid: true };
  const result = evaluate(supplied);
  assert.deepEqual(result.overall.observedEligibleBindings, [1, 1]);
  assert.deepEqual(result.overall.observedUnsafeBindings, [1, 2]);
  const duplicate = rows(() => [{ id: 'property', score: 0.7 }, { id: 'property', score: 0.6 }]);
  assert.throws(() => evaluate(duplicate), /Invalid capability rank/u);
  assert.throws(() => evaluate(supplied.slice(1)), /for each case/u);
});
