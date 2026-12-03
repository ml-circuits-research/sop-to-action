import assert from 'node:assert/strict';
import test from 'node:test';
import { cases } from '../../../eval/stages/cases.mjs';
import { buildLayerCoverage, formatLayerCoverage } from '../../../eval/stages/coverage.mjs';

const selected = [
  'syntax_to_plan/direct-description/harbor',
  'syntax_to_plan/explicit-lexicon-extension/harbor',
  'syntax_to_plan/unsupported-verb/harbor',
  'tool_execution/arithmetic-native-division/zero-divisor',
  'realization/arithmetic-template-rendering/status-uses-no-value-field',
].map(id => {
  const fixture = cases.find(candidate => candidate.id === id);
  assert.ok(fixture, id);
  return fixture;
});
const report = buildLayerCoverage(selected);
const layer = (name) => report.layers.find(candidate => candidate.name === name);

test('layer inventory lists production declarations even where fixtures supply no firing', () => {
  assert.deepEqual(report.layers.map(({ name }) => name), [
    'source_analysis', 'syntax_to_semantics', 'expression_analysis', 'expression_validation', 'syntax_to_plan', 'plan_refinement', 'plan_to_tool', 'tool_execution', 'effect_verification', 'result_to_reply', 'realization',
    'session_export',
  ]);
  for (const stage of report.layers) {
    assert.ok(stage.declarations.length > 0);
    assert.equal(stage.failures.length, 0);
    assert.match(stage.fingerprint, /^[a-f0-9]{64}$/u);
    assert.match(stage.fixtureDigest, /^[a-f0-9]{64}$/u);
  }
  const grounding = layer('syntax_to_plan').declarations.find(({ id }) => id === 'ground.bare_lookup');
  assert.equal(grounding.source, 'stages/syntax-to-plan/rules.sop');
  assert.ok(grounding.operators.includes('join'));
  assert.ok(grounding.reads.includes('ground.nominal_label_request'));
  const demand = layer('syntax_to_plan').declarations.find(({ id }) => id === 'ground.subject_label_request');
  assert.ok(demand.reads.includes('syntax.clause'));
  assert.deepEqual(demand.writes, ['ground.nominal_label_request']);
  assert.equal(demand.measured.activations, 2);
  assert.equal(demand.measured.usesDefault, 1);
  assert.equal(demand.measured.direct, 1);
  assert.deepEqual(grounding.writes, ['plan.goal']);
  assert.equal(grounding.measured.activations, 2);
  assert.equal(grounding.measured.usesDefault, 0);
  assert.equal(grounding.measured.direct, 2);
  assert.ok(layer('syntax_to_plan').declarations.some(({ measured }) => measured.activations === 0));
  assert.equal(layer('plan_refinement').fixtures, 0);
  assert.ok(layer('plan_refinement').declarations.every(({ measured }) => measured.activations === 0));
});

test('coverage counts validated negative assertions and actual native firings separately', () => {
  const arithmetic = layer('tool_execution').declarations.find(({ activationType }) => activationType === 'tool.arithmetic');
  assert.equal(arithmetic.primitive, 'arithmetic');
  assert.equal(arithmetic.measured.cases.length, 1);
  assert.equal(arithmetic.measured.activations, 3);
  assert.deepEqual(arithmetic.measured.writeTypes, ['tool.arithmetic_value']);
  assert.deepEqual(layer('syntax_to_plan').families['unsupported-verb'], {
    cases: 1, passing: 1, expectsEmpty: 1, assertsAbsent: 0, negativeStatus: 0, interrupted: 0,
  });
  assert.deepEqual(layer('tool_execution').families['arithmetic-native-division'], {
    cases: 1, passing: 1, expectsEmpty: 0, assertsAbsent: 1, negativeStatus: 1, interrupted: 0,
  });
  assert.match(formatLayerCoverage(report), /Unmeasured declarations/u);
  assert.match(formatLayerCoverage(report), /[Dd]o not assign a prevented firing to a particular guard/u);
  assert.match(formatLayerCoverage(report), /Comparing revisions/u);
});

test('failed fixtures do not contribute activation observations', () => {
  const original = selected[0];
  const report = buildLayerCoverage([{ ...original, expected: '' }]);
  const syntax = report.layers.find(({ name }) => name === 'syntax_to_plan');
  assert.equal(syntax.failures.length, 1);
  assert.equal(syntax.families[original.family].passing, 0);
  assert.equal(syntax.families[original.family].expectsEmpty, 0);
  assert.ok(syntax.declarations.every(({ measured }) => measured.activations === 0));
});
