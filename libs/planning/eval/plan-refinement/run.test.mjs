import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, readVal, writeVal } from '../../../kernel/src/sop.mjs';
import { refinePlanningGoals } from '../../src/index.mjs';
import { readCases } from './fixtures.mjs';
import { verifyControl, verifyRefinement } from './oracle.mjs';
import { specification } from './sqlite-controls.mjs';

const cases = readCases();
const pick = test => {
  const fixture = cases.find(test);
  assert.ok(fixture);
  return fixture;
};
const example = pick(row => row.source.kind === 'sqlite' && row.source.control === 'read-multiple-values');
const makeWire = new Circuit().makeWire;

function variant(result, input) {
  const ids = new Set(input.map(wire => wire.id));
  const added = result.circuit.wires.filter(wire => !ids.has(wire.id));
  const aliases = new Map(added.map((wire, index) => [wire.id, 'proof.variant.' + (index + 1)]));
  const renamed = added.map(wire => ({
    id: aliases.get(wire.id),
    type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).map(([slot, tokens]) => [slot, [...tokens].reverse().map(token => {
      const value = readVal(token);
      return value.kind === 'ref' && aliases.has(value.v) ? writeVal(aliases.get(value.v), 'ref') : token;
    })])),
  })).reverse();
  const circuit = new Circuit([...input, ...renamed]);
  return { status: result.status, circuit, receipt: circuit.byType('plan.refinement_receipt')[0],
    refinements: circuit.byType('plan.goal_refinement'), steps: circuit.byType('plan.declarative_read_step'),
    provisionalSubgoals: circuit.byType('plan.provisional_subgoal') };
}

test('accepts renamed and reordered A4 observations over the same original record joins', () => {
  const result = refinePlanningGoals(example.wires);
  const renamed = variant(result, example.wires);
  assert.notDeepEqual(renamed.circuit.wires, result.circuit.wires);
  assert.deepEqual(verifyRefinement(example.wires, renamed), verifyRefinement(example.wires, result));
  verifyControl(verifyRefinement(example.wires, renamed), specification(example.source.control));
});

test('admits a renamed and reordered A3 handoff without losing its positive read', () => {
  const { wires } = example;
  const planning = wires.filter(wire => wire.type.startsWith('plan.'));
  const identities = new Map(planning.map((wire, index) => [wire.id, 'a3.variant.' + (index + 1)]));
  const reordered = planning.map(wire => ({
    id: identities.get(wire.id), type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).map(([slot, values]) => [slot, [...values].reverse().map(raw => {
      const value = readVal(raw);
      return value.kind === 'ref' && identities.has(value.v) ? writeVal(identities.get(value.v), 'ref') : raw;
    })])),
  })).reverse();
  const renamed = [...reordered, ...wires.filter(wire => !identities.has(wire.id))];
  const result = refinePlanningGoals(renamed);
  assert.deepEqual(verifyRefinement(renamed, result), verifyRefinement(wires, refinePlanningGoals(wires)));
  verifyControl(verifyRefinement(renamed, result), specification(example.source.control));
});

test('rejects valid SQLite evidence when it is attached to a different native obligation', () => {
  const mixed = pick(row => row.source.kind === 'sqlite' && row.source.control === 'mixed-independent-goals');
  const crossed = structuredClone(mixed.wires);
  const question = crossed.find(wire => wire.type === 'plan.goal_obligation' && field(wire, 'refinement') === 'information_question');
  const action = crossed.find(wire => wire.type === 'plan.goal_obligation' && field(wire, 'refinement') === 'requested_action');
  for (const field of ['relation_scope', 'relation_assessment', 'relation_request', 'relation_receipt', 'relation_evidence']) {
    assert.ok(question.attrs[field]?.length);
    action.attrs[field] = [...question.attrs[field]];
  }
  assert.throws(() => refinePlanningGoals(crossed), /evidence outside its source/u);
});

test('rejects cross-predicate claims and attempts to present evidence as an answer', () => {
  const result = refinePlanningGoals(example.wires);
  const wrongPredicate = variant(result, example.wires);
  wrongPredicate.steps[0].attrs.predicate = ['"http://www.wikidata.org/prop/direct/P36"'];
  assert.throws(() => verifyRefinement(example.wires, wrongPredicate));
  const promoted = variant(result, example.wires);
  promoted.steps[0].attrs.result_role = ['answer'];
  assert.throws(() => verifyRefinement(example.wires, promoted), /candidate_evidence/u);
});

test('rejects planner authority injection at admission and in a fabricated result', () => {
  const result = refinePlanningGoals(example.wires);
  const hook = makeWire('unsupported', 'plan.method', {});
  assert.throws(() => refinePlanningGoals([...example.wires, hook]));
  const changed = structuredClone(example.wires);
  changed.find(wire => wire.type === 'plan.goal_obligation').attrs.disposition = ['authorized'];
  assert.throws(() => refinePlanningGoals(changed));
  const circuit = new Circuit([...result.circuit.wires, makeWire('would_execute', 'tool.invoke', {})]);
  assert.throws(() => verifyRefinement(example.wires, { ...result, circuit }), /authorization/u);
});

test('provisional coordination witnesses preserve incident native dependencies and pending activation', () => {
  const fixtures = cases.filter(row => row.source.kind === 'official'
    && row.wires.some(wire => wire.type === 'plan.goal_obligation' && field(wire, 'coordination')));
  for (const fixture of fixtures) {
    const input = fixture.wires;
    const result = refinePlanningGoals(input);
    if (!result.provisionalSubgoals.some(wire => wire.attrs.relation?.length)) continue;
    const dropped = variant(result, input);
    delete dropped.provisionalSubgoals.find(wire => wire.attrs.relation?.length).attrs.relation;
    assert.throws(() => verifyRefinement(input, dropped), /Changed scope for relation/u);
    const activated = variant(result, input);
    activated.provisionalSubgoals[0].attrs.activation = ['authorized'];
    assert.throws(() => verifyRefinement(input, activated), /pending/u);
    return;
  }
  assert.fail('No official provisional dependency witness fixture');
});

test('fully observed tied owners do not create a missing-evidence diagnosis', () => {
  const fixture = pick(row => row.source.kind === 'sqlite' && row.source.control === 'tied-historical-owners');
  const result = refinePlanningGoals(fixture.wires);
  assert.equal(verifyRefinement(fixture.wires, result).steps, 0);
  const witnessLoss = variant(result, fixture.wires);
  const tie = witnessLoss.circuit.byType('plan.refinement_blocker').find(wire => field(wire, 'reason') === 'relation_owner_tied');
  assert.equal(attrValues(tie, 'evidence').length, 2);
  tie.attrs.evidence.pop();
  assert.throws(() => verifyRefinement(fixture.wires, witnessLoss), /Changed scope for evidence/u);
  const obligation = fixture.wires.find(wire => wire.type === 'plan.goal_obligation');
  const fake = makeWire('variant.missing', 'plan.refinement_blocker', {
    obligation: obligation.id, reason: 'relation_evidence_open', witness: field(obligation, 'relation_scope'),
  }, { obligation: 'ref', witness: 'ref' });
  const fabricated = variant(result, fixture.wires);
  const [refinement] = fabricated.refinements;
  refinement.attrs.blocker.push(writeVal(fake.id, 'ref'));
  const circuit = new Circuit([...fabricated.circuit.wires, fake]);
  assert.throws(() => verifyRefinement(fixture.wires, { ...fabricated, circuit }), /cannot be diagnosed as missing evidence/u);
});

test('a composite member must cite its licensed qualifier and no sibling or unrelated qualifier', () => {
  const fixture = pick(row => row.filename === 'mtbench-0063-02.md');
  const result = refinePlanningGoals(fixture.wires);
  assert.equal(verifyRefinement(fixture.wires, result).subgoals, 2);
  const obligation = fixture.wires.find(wire => field(wire, 'refinement') === 'composite_relationship');
  const qualifier = field(obligation, 'coordination_relation');
  const nominal = field(result.circuit.get(qualifier), 'from');
  const member = fixture.wires.find(wire => wire.type === 'syntax.clause' && attrValues(wire, 'complement').includes(nominal));
  assert.ok(member);

  const dropped = variant(result, fixture.wires);
  const owner = dropped.provisionalSubgoals.find(wire => field(wire, 'clause') === member.id);
  assert.ok(attrValues(owner, 'nominal_qualifier').includes(qualifier));
  owner.attrs.relation = owner.attrs.relation.filter(token => readVal(token).v !== qualifier);
  assert.throws(() => verifyRefinement(fixture.wires, dropped), /Changed scope for relation/u);

  const sibling = variant(result, fixture.wires);
  const wrong = sibling.provisionalSubgoals.find(wire => field(wire, 'clause') !== member.id);
  wrong.attrs.relation = [...wrong.attrs.relation ?? [], writeVal(qualifier, 'ref')];
  assert.throws(() => verifyRefinement(fixture.wires, sibling), /Changed scope for relation/u);

  const wrongAnnotation = variant(result, fixture.wires);
  const mislabeled = wrongAnnotation.provisionalSubgoals.find(wire => field(wire, 'clause') !== member.id);
  mislabeled.attrs.nominal_qualifier = [writeVal(qualifier, 'ref')];
  assert.throws(() => verifyRefinement(fixture.wires, wrongAnnotation), /Changed scope for nominal_qualifier/u);

  const unrelated = variant(result, fixture.wires);
  const foreign = fixture.wires.find(wire => wire.type === 'syntax.relation'
    && !['coordination_relation', 'dependent_relation'].some(slot => attrValues(obligation, slot).includes(wire.id)));
  assert.ok(foreign);
  const target = unrelated.provisionalSubgoals.find(wire => field(wire, 'clause') === member.id);
  target.attrs.relation = [...target.attrs.relation, writeVal(foreign.id, 'ref')];
  assert.throws(() => verifyRefinement(fixture.wires, unrelated), /Changed scope for relation/u);
});

test('missing syntax and unlicensed semantic outcomes add no refinement, blockers or methods', () => {
  for (const status of ['missing_syntax', 'no_licensed_goal']) {
    const fixture = pick(row => row.wires.some(wire => wire.type === 'plan.goal_preservation' && field(wire, 'status') === status));
    const result = refinePlanningGoals(fixture.wires);
    const audit = verifyRefinement(fixture.wires, result);
    assert.deepEqual([audit.status, audit.obligations, audit.blockers, audit.steps, audit.subgoals], [status, 0, 0, 0, 0]);
  }
});
