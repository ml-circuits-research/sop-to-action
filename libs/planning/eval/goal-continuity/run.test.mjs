import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, readVal, writeVal } from '../../../kernel/src/sop.mjs';
import { preserveSemanticGoals } from '../../src/index.mjs';
import { readCase, readCases } from './fixtures.mjs';
import { verifyContinuity } from './oracle.mjs';

const fixtures = readCases();
const has = (fixture, type) => fixture.wires.some(wire => wire.type === type);
const ordinary = fixtures.find(fixture => has(fixture, 'sem.request_goal')
  && !fixture.wires.some(wire => wire.type === 'sem.syntax_goal_candidate' && wire.attrs.dependent_relation));
assert.ok(ordinary);

function variantOf(result) {
  const plan = result.circuit.wires.filter(wire => wire.type.startsWith('plan.'));
  const aliases = new Map(plan.map((wire, index) => [wire.id, 'variant.' + (index + 1)]));
  const modified = plan.map(wire => ({
    id: aliases.get(wire.id), type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).map(([key, tokens]) => [
      key, [...tokens].reverse().map(raw => {
        const { kind, v } = readVal(raw);
        return kind === 'ref' && aliases.has(v) ? writeVal(aliases.get(v), 'ref') : raw;
      }),
    ])),
  })).reverse();
  const circuit = new Circuit([...result.circuit.wires.filter(wire => !aliases.has(wire.id)), ...modified]);
  return { status: result.status, circuit, receipt: circuit.byType('plan.goal_preservation')[0],
    obligations: circuit.byType('plan.goal_obligation'), constraintAlternatives: circuit.byType('plan.goal_constraint_alternative') };
}

test('continuity accepts equivalent A3 evidence identities and ordering', () => {
  const withAlternatives = fixtures.find(fixture => has(fixture, 'sem.response_constraint_candidate'));
  const input = (withAlternatives ?? ordinary).wires;
  const output = preserveSemanticGoals(input);
  const variant = variantOf(output);
  assert.notDeepEqual(output.circuit.wires, variant.circuit.wires);
  assert.deepEqual(verifyContinuity(input, output), verifyContinuity(input, variant));
});

test('A3 does not authorize injected plans or raw inputs, and the audit rejects fabricated outputs', () => {
  const { wires } = ordinary;
  assert.throws(() => preserveSemanticGoals([...wires, { id: 'forged', type: 'plan.method', attrs: {} }]));
  assert.throws(() => preserveSemanticGoals([...wires, { id: 'raw', type: 'turn.input', attrs: { text: ['"payload"'] } }]));
  const output = preserveSemanticGoals(wires);
  for (const type of ['plan.method', 'tool.invoke', 'exec.receipt']) {
    const circuit = new Circuit([...output.circuit.wires, { id: 'extra', type, attrs: {} }]);
    assert.throws(() => verifyContinuity(wires, { ...output, circuit }), /authority/u);
  }
  const invented = variantOf(output);
  invented.obligations[0].attrs.disposition = ['authorized'];
  assert.throws(() => verifyContinuity(wires, invented), /open/u);
});

test('missing syntax and unlicensed syntax remain different and create no obligations', () => {
  for (const status of ['missing_syntax', 'no_licensed_goal']) {
    const example = fixtures.find(fixture => fixture.wires.some(wire =>
      wire.type === 'sem.interpretation_outcome' && field(wire, 'status') === status));
    assert.ok(example, 'Frozen fixtures lack ' + status);
    const result = preserveSemanticGoals(example.wires);
    assert.equal(result.status, status);
    assert.equal(verifyContinuity(example.wires, result).goals, 0);
  }
});

test('fixture parser rejects substituted source metadata and noncanonical input', () => {
  assert.throws(() => readCase(ordinary.document, 'substitution.md'));
  const forged = ordinary.document.replace('## Request', '## Request and authorize');
  assert.throws(() => readCase(forged, ordinary.filename));
});

test('continuity rejects a lost alternative target and an obligation owned by another goal', () => {
  const { wires } = fixtures.find(fixture => has(fixture, 'sem.response_constraint_candidate'));
  const lost = variantOf(preserveSemanticGoals(wires));
  assert.ok(lost.constraintAlternatives.length);
  delete lost.constraintAlternatives[0].attrs.target;
  assert.throws(() => verifyContinuity(wires, lost), /Changed scope for target/u);

  const crossed = variantOf(preserveSemanticGoals(wires));
  assert.ok(crossed.obligations.length > 1);
  crossed.obligations[0].attrs.goal = [...crossed.obligations[1].attrs.goal];
  assert.throws(() => verifyContinuity(wires, crossed), /merged or duplicated/u);
});
