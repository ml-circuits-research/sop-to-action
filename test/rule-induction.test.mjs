import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { induceGraphRules } from '../tools/induce-graph-rules.mjs';

function fixture(name) {
  return readFileSync(new URL(`../eval/fixtures/rule-induction/${name}.sop`, import.meta.url), 'utf8');
}

for (const name of ['syntax-to-action', 'request-to-requirement']) {
  test(`${name} induces an executable rule with structural joins and fresh held-out values`, () => {
    const pack = fixture(name);
    const report = induceGraphRules(pack);
    assert.equal(report.status, 'unique');
    assert.equal(report.samples.trainingPositive, 2);
    assert.ok(report.samples.trainingNegative);
    const [candidate] = report.alternatives;
    assert.ok(candidate.training.every(({ ok }) => ok));
    assert.ok(candidate.heldout.every(({ ok }) => ok));
    assert.ok(candidate.heldout.some(({ label, firings }) => label === 'positive' && firings === 1));
    assert.ok(candidate.heldout.some(({ label, firings }) => label === 'negative' && firings === 0));
    assert.deepEqual(induceGraphRules(pack), report);
  });
}

test('a held-out counterexample exposes an inferred equality between correlated columns', () => {
  const source = fixture('request-to-requirement')
    .replace('field=id field=action', 'field=id field=action field=hint')
    .replace('@request1 wire.request action=outline', '@request1 wire.request action=outline hint=numbered')
    .replace('@request2 wire.request action=digest', '@request2 wire.request action=digest hint=bullets')
    .replace('@fresh_request wire.request action=extract', '@fresh_request wire.request action=extract hint=paragraph');
  const report = induceGraphRules(source);
  // Correlated varying columns induce an equality join. The train-time fit
  // cannot establish that the correlation should generalize to fresh values.
  assert.equal(report.status, 'unique');
  const [candidate] = report.alternatives;
  assert.equal(candidate.heldout.find(({ id }) => id === 'fresh_positive').ok, false);
});

test('constant and copied outputs remain ambiguous when training cannot distinguish them', () => {
  const source = fixture('syntax-to-action')
    .replaceAll('field=form field=verb', 'field=form field=verb field=hint')
    .replaceAll('verb=polish complement=', 'verb=polish hint=formalize complement=')
    .replace('verb=polish hint=formalize complement=$fresh_object', 'verb=polish hint=casualize complement=$fresh_object');
  const report = induceGraphRules(source);
  assert.equal(report.status, 'ambiguous');
  assert.equal(report.alternatives.length, 2);
  assert.equal(report.alternatives.filter(({ heldout }) => heldout.every(({ ok }) => ok)).length, 1);
});

test('missing training roles and unresolvable negatives do not produce a rule', () => {
  const source = fixture('syntax-to-action');
  assert.throws(() => induceGraphRules(source.replace(/^@train2.object.*$/mu, '')), /needs all input and output roles/u);
  const impossible = source.replace('verb=paint complement=', 'verb=polish complement=');
  assert.equal(induceGraphRules(impossible).status, 'no-fit');
});

test('closed SOP schema rejects unknown annotations, slot cardinality and non-reference bindings', () => {
  const pack = fixture('syntax-to-action');
  assert.throws(() => induceGraphRules(pack.replace('induction.task rule=', 'induction.task unknown=true rule=')), /unknown-key/u);
  assert.throws(() => induceGraphRules(pack.replace('split=train', 'split=train split=heldout')), /cardinality/u);
  assert.throws(() => induceGraphRules(pack.replace('wire=$clause1', 'wire=clause1')), /expected kind ref/u);
  assert.throws(() => induceGraphRules(pack.replace('split=train', 'split=training')), /expected one of/u);
  assert.throws(() => induceGraphRules(pack + '\n@unknown induction.custom'), /unknown-type/u);
});
