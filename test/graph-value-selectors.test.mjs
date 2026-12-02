import assert from 'node:assert/strict';
import test from 'node:test';
import { preflightGraphRules } from '../src/core/graph-rule-preflight.mjs';
import { parseGraphRules, runGraphProgram } from '../src/core/graph-rules.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrFirst, parseSop } from '../src/core/sop.mjs';

function rule(conditions, effect = 'fixture.match string.value=?value') {
  return parseGraphRules('@example graph.rule ' + conditions.map((condition) =>
    'when=' + JSON.stringify(condition)).join(' ') + ' emit=' + JSON.stringify(effect));
}

function run(source, rules) {
  return runGraphProgram(parseSop(source), rules);
}

function values(result) {
  return result.wires.filter(({ type }) => type === 'fixture.match').map((wire) => attrFirst(wire, 'value'));
}

test('literal sets match exact decoded values and explicit case folding is independent', () => {
  const source = [
    '@a fixture.value value="Deep Blue"',
    '@b fixture.value value="deep blue"',
    '@c fixture.value value=red',
    '@d fixture.value value="redder"',
    '@empty fixture.value value=""',
    '@absent fixture.value',
  ].join('\n');
  const members = JSON.stringify('"deep blue" red ""');
  assert.deepEqual(values(run(source, rule(['fixture.value value=?value inside.value=' + members]))),
    ['deep blue', 'red', '']);
  assert.deepEqual(values(run(source, rule(['fixture.value value=?value inside.fold.value=' + members]))),
    ['Deep Blue', 'deep blue', 'red', '']);
});

test('a named class participates through an ordinary list binding and remains a firing witness', () => {
  const base = '@item fixture.value value="GREEN"';
  const rules = rule(['graph.value_class id=palette all.member=?members',
    'fixture.value value=?value inside.fold.value=?members']);
  const accepted = run('@palette graph.value_class member="green" member="blue"\n' + base, rules);
  assert.deepEqual(values(accepted), ['GREEN']);
  assert.deepEqual(accepted.firings[0].witnesses, ['palette', 'item']);
  assert.deepEqual(values(run('@palette graph.value_class member="blue"\n' + base, rules)), []);
  assert.deepEqual(values(run(base, rules)), []);
  assert.deepEqual(values(run(base, rule(['fixture.value value=?value inside.value=?value']))), []);
  assert.deepEqual(values(run(base, rule(['fixture.value value=?value inside.value=?unbound']))), []);
});

test('integer ranges include exact endpoints and distinguish an absent scalar from a zero count', () => {
  const source = [
    '@lower fixture.value value=-3',
    '@upper fixture.value value=9007199254740993',
    '@outside fixture.value value=9007199254740994',
    '@decimal fixture.value value=2.5',
    '@exponent fixture.value value=2e0',
    '@empty fixture.value value=""',
    '@absent fixture.value',
  ].join('\n');
  assert.deepEqual(values(run(source, rule(['fixture.value value=?value range.value="-3 9007199254740993"']))),
    ['-3', '9007199254740993']);
  const zeroCount = rule(['fixture.value id=?value range.count.value="0 0"']);
  assert.deepEqual(values(run(source, zeroCount)), ['absent']);
});

test('invalid comparator declarations and invalid field projections fail before execution', () => {
  for (const interval of ['"2 1"', '"-2 0.5"', '"1"', '?limits']) {
    assert.throws(() => rule(['fixture.value range.value=' + interval]), /ordered integer bounds/u);
  }
  for (const members of ['""', '"?a b"', '$class']) {
    assert.throws(() => rule(['fixture.value inside.value=' + members]), /nonempty literal set/u);
  }
  const schemaValidator = new SchemaValidator();
  schemaValidator.loadSchemaText([
    '@fixture core.type of=fixture.value closed=true',
    '@value core.slot of=fixture.value key=value kind=string many=true',
    '@out core.type of=fixture.match closed=false',
  ].join('\n'));
  const stage = {
    name: 'selector_test', inputTypes: new Set(['fixture.value']),
    internalTypes: new Set(), outputTypes: new Set(['fixture.match']),
  };
  assert.doesNotThrow(() => preflightGraphRules(rule(['fixture.value range.count.value="0 2"']), stage, { schemaValidator }));
  assert.throws(() => preflightGraphRules(rule(['fixture.value inside.all.value="a b"']), stage, { schemaValidator }),
    /requires a scalar field projection/u);
  assert.throws(() => preflightGraphRules(rule(['fixture.value range.count.unknown="0 2"']), stage, { schemaValidator }),
    /absent from the closed schema/u);
});
