import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { lowerNativeRefinement } from '../../lowering/src/index.mjs';
import { projectNativeSemanticTurn } from '../../semantics/src/index.mjs';
import { admitNativeRefinement } from '../src/native-refinement-contract.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../src/index.mjs';

const semantic = source => projectNativeSemanticTurn(parseSop(source));
const project = source => refinePlanningGoals(preserveSemanticGoals(semantic(source).circuit).circuit);
const modifier = source => `@q syntax.clause form=interrogative verb="reflect" ${source}`;
const nominal = source => `${modifier('complement=$mention')}\n@mention syntax.nominal ${source}`;

test('one admitted matrix demand prepares a non-executable information request for every installed kind', () => {
  const cases = {
    value: nominal('head="what"'),
    selection: nominal('head="trail" dependent="which"'),
    person: nominal('head="who"'),
    possessor: nominal('head="ticket" dependent="whose"'),
    place: modifier('modifier="where"'),
    time: modifier('modifier="when"'),
    reason: modifier('modifier="why"'),
    manner: modifier('modifier="how"'),
    quantity: modifier('modifier="how" modifier="many"'),
    degree: modifier('modifier="how" modifier="long"'),
    frequency: modifier('modifier="how" modifier="often"'),
  };
  for (const [kind, source] of Object.entries(cases)) {
    const result = project(source);
    assert.equal(result.informationPreparations.length, 1, kind);
    const [preparation] = result.informationPreparations;
    const [refinement] = result.refinements;
    const demand = result.circuit.get(field(preparation, 'demand'));
    assert.equal(field(preparation, 'demand_kind'), kind);
    assert.equal(field(preparation, 'demand_kind'), field(demand, 'kind'));
    assert.equal(field(preparation, 'demand_port'), field(demand, 'port'));
    for (const slot of ['clause', 'goal', 'owner', 'lexeme']) {
      assert.equal(field(preparation, slot), field(demand, slot));
    }
    assert.equal(field(preparation, 'refinement'), refinement.id);
    assert.equal(field(preparation, 'obligation'), field(refinement, 'obligation'));
    assert.equal(field(preparation, 'authority'), 'none');
    assert.equal(field(preparation, 'result_kind'), 'information_acquisition_request');
    assert.equal(field(preparation, 'evidence_needed'), 'scoped_answer_support');
    assert.equal(field(demand, 'scope'), 'matrix');
    assert.equal(result.status, 'pending');
    assert.equal(field(refinement, 'reason'), 'method_missing');
    assert.deepEqual(result.steps, []);
    assert.deepEqual(admitNativeRefinement(result.circuit).informationPreparations, [preparation]);

    const lowered = lowerNativeRefinement(result.circuit);
    assert.equal(lowered.status, 'pending');
    assert.deepEqual(lowered.invocations, []);
    assert.deepEqual(lowered.capabilityGaps, []);
    assert.deepEqual(lowered.circuit.get(preparation.id), preparation);
  }
});

test('omitted, competing and nested demands do not prepare an information request', () => {
  for (const [source, demandCount] of [
    [modifier(''), 0],
    [modifier('modifier="when" modifier="where"'), 2],
    [`@wrapper syntax.clause form=imperative verb="report"
@q syntax.clause form=interrogative verb="left" modifier="when"
@link syntax.relation from=$wrapper to=$q marker="about"`, 1],
  ]) {
    const result = project(source);
    assert.equal(result.circuit.byType('sem.information_demand').length, demandCount);
    assert.deepEqual(result.informationPreparations, []);
  }

});

test('owned constraints and additional blockers travel with advisory preparation', () => {
  const conditional = project(`${modifier('modifier="how"')}
@condition syntax.clause form=declarative verb="agree"
@link syntax.relation from=$q to=$condition marker="if"`);
  const [prepared] = conditional.informationPreparations;
  assert.ok(prepared);
  assert.equal(field(conditional.refinements[0], 'reason'), 'dependent_scope_open');
  assert.deepEqual(attrValues(prepared, 'blocker'), attrValues(conditional.refinements[0], 'blocker'));

  const a2 = semantic(`${modifier('modifier="how"')}
@limit syntax.nominal head="paragraphs"
@edge syntax.relation from=$q to=$limit marker="in"`);
  const [goal] = a2.roots;
  const [constraint] = parseSop(`@owned sem.owned_response_constraint_candidate goal=$${goal.id} clause=$q producer=$q operand=$limit relation=$edge dimension=exact_quantity value=paragraph amount=3 scope=inline`);
  const a3 = preserveSemanticGoals([...a2.circuit.wires, constraint]);
  assert.deepEqual(attrValues(a3.obligations[0], 'owned_constraint'), [constraint.id]);
  const a4 = refinePlanningGoals(a3.circuit);
  assert.equal(field(a4.refinements[0], 'reason'), 'method_missing');
  assert.equal(a4.informationPreparations.length, 1);
  assert.deepEqual(attrValues(a4.informationPreparations[0], 'owned_constraint'), [constraint.id]);
});

test('preparation remains goal-local and rejects forged case changes at the A4 handoff', () => {
  const first = modifier('modifier="how"');
  const result = project(first + '\n@other syntax.clause form=interrogative verb="left" modifier="when"');
  assert.equal(result.informationPreparations.length, 2);
  const [one, two] = result.informationPreparations;
  const forged = result.circuit.wires.map(wire => wire.id === one.id
    ? { ...wire, attrs: { ...wire.attrs, demand: two.attrs.demand } } : wire);
  assert.throws(() => admitNativeRefinement(forged), /information preparation changes its original demand or scope/u);
  const legacy = result.circuit.wires.filter(wire => wire.type !== one.type);
  const before = lowerNativeRefinement(legacy);
  const after = lowerNativeRefinement(result.circuit);
  assert.deepEqual(after.dispositions, before.dispositions);
  assert.deepEqual(after.invocations, before.invocations);
});
