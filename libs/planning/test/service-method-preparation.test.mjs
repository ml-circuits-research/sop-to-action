import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { projectNativeSemanticTurn } from '../../semantics/src/index.mjs';
import { instantiateNativeMethods, preserveSemanticGoals, refinePlanningGoals } from '../src/index.mjs';

const proposal = parseSop(readFileSync(new URL('../eval/service-method-preparation/proposal.sop', import.meta.url), 'utf8'));
const goal = source => preserveSemanticGoals(projectNativeSemanticTurn(parseSop(source)).circuit);
const rewrite = `@action syntax.clause form=imperative verb="paraphrase" complement=$material
@material syntax.nominal head="calibration appendix"`;
const translation = `@action syntax.clause form=imperative verb="translate" complement=$material
@material syntax.nominal head="weather ledger"`;
const destination = `@language syntax.nominal head="Swahili"
@target syntax.relation from=$action to=$language marker="into"`;
const retrieval = `@action syntax.clause form=imperative verb="locate" complement=$material
@material syntax.nominal head="manufacturer bulletin"`;

test('declarations prepare existing typed roles as nominal references and preserve pending A4', () => {
  for (const [source, kind, owners] of [
    [rewrite, 'rewrite_input_specification', ['material']],
    [translation + '\n' + destination, 'translation_input_specification', ['language', 'material']],
    [retrieval, 'retrieval_target_specification', ['material']],
  ]) {
    const a3 = goal(source);
    const original = structuredClone(a3.circuit.wires);
    const result = instantiateNativeMethods(a3.circuit, { catalog: proposal });
    assert.equal(instantiateNativeMethods(a3.circuit, { catalog: [] }).status, 'no_candidates');
    assert.equal(result.status, 'eligible');
    assert.deepEqual(instantiateNativeMethods(a3.circuit).candidates, result.candidates);
    assert.equal(result.candidates.length, 1);
    const [candidate] = result.candidates;
    assert.equal(field(candidate, 'result_kind'), kind);
    assert.equal(field(candidate, 'authority'), 'none');
    assert.equal(field(candidate, 'obligation'), a3.obligations[0].id);
    const bound = attrValues(candidate, 'binding').map(id => result.circuit.get(id));
    assert.deepEqual(bound.map(wire => field(wire, 'nominal')).sort(), owners);
    assert.ok(bound.every(wire => field(wire, 'status') === 'bound' && field(wire, 'event') === field(candidate, 'event')));
    assert.deepEqual(a3.circuit.wires, original);
    assert.deepEqual(result.circuit.wires.slice(0, original.length), original);
    const a4 = refinePlanningGoals(a3.circuit);
    assert.equal(a4.status, 'pending');
    assert.deepEqual(a4.steps, []);
    assert.equal(field(a4.refinements[0], 'reason'), 'method_missing');
  }
});

test('missing, ambiguous, negative and interrogative action roles remain pending', () => {
  for (const [source, reason, binding] of [
    [translation, 'pending_required_parameter', 'open'],
    [translation + '\n' + destination + '\n@other syntax.nominal head="French"\n@other_target syntax.relation from=$action to=$other marker="into"', 'pending_required_parameter', 'ambiguous'],
    [rewrite.replace('complement=$material', 'complement=$material complement=$other') + '\n@other syntax.nominal head="appendix"', 'pending_required_parameter', 'ambiguous'],
    [retrieval.replace('verb="locate"', 'verb="locate" negation="not"'), 'negative_polarity', 'bound'],
    [translation.replace('imperative', 'interrogative') + '\n' + destination, 'question_form', 'bound'],
  ]) {
    const result = instantiateNativeMethods(goal(source).circuit, { catalog: proposal });
    assert.equal(result.status, 'pending', source);
    assert.equal(result.candidates.length, 1);
    assert.equal(field(result.candidates[0], 'authority'), 'none');
    assert.ok(result.blockers.some(wire => field(wire, 'reason') === reason), source);
    assert.ok(result.bindings.some(wire => field(wire, 'status') === binding), source);
  }
});

test('a data-only change to the result kind transfers through the same consumer', () => {
  const a3 = goal(rewrite);
  const methods = parseSop(`
@new.method plan.native_method_declaration frame=$command.rewrite purpose=preparatory result_kind=editing_material_inventory label="Inventory editing material"
@new.theme plan.native_method_parameter method=$new.method role=theme value_kind=nominal_mention required=true`);
  const result = instantiateNativeMethods(a3.circuit, { catalog: methods });
  const [candidate] = result.candidates;
  assert.equal(result.candidates.length, 1);
  assert.equal(field(candidate, 'method'), 'new.method');
  assert.equal(field(candidate, 'result_kind'), 'editing_material_inventory');
  assert.equal(field(result.bindings[0], 'nominal'), 'material');
  assert.equal(field(candidate, 'authority'), 'none');
});
