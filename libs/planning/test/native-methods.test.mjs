import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals, projectNativeEventFrames } from '../../semantics/src/index.mjs';
import { instantiateNativeMethods, preserveSemanticGoals, refinePlanningGoals } from '../src/index.mjs';

const draft = `@draft syntax.clause form=imperative verb="draft" complement=$report
@report syntax.nominal head="report"`;

function prepare(source, eventOptions) {
  const a2 = interpretSemanticGoals(parseSop(source));
  const event = projectNativeEventFrames(a2.circuit, eventOptions);
  return preserveSemanticGoals(event.circuit);
}

const instantiate = source => instantiateNativeMethods(prepare(source).circuit);
const reasons = result => [...new Set(result.blockers.map(wire => field(wire, 'reason')))].sort();
const testCandidate = (result, candidate, declaration, a3) => {
  assert.equal(field(candidate, 'authority'), 'none');
  assert.equal(field(candidate, 'obligation'), a3.obligations[0].id);
  assert.equal(field(declaration, 'purpose'), 'preparatory');
  assert.equal(field(candidate, 'result_kind'), field(declaration, 'result_kind'));
  const frame = result.circuit.get(field(candidate, 'event'));
  assert.equal(field(frame, 'frame'), field(declaration, 'frame'));
};

test('a grounded creation theme supports an advisory artifact-structure refinement', () => {
  const a3 = prepare(draft);
  const result = instantiateNativeMethods(a3.circuit);
  assert.equal(result.status, 'eligible');
  assert.equal(result.candidates.length, 1);
  assert.deepEqual(reasons(result), []);
  assert.equal(field(result.candidates[0], 'result_kind'), 'artifact_structure_specification');
  for (const candidate of result.candidates) {
    const declaration = result.circuit.get(field(candidate, 'method'));
    testCandidate(result, candidate, declaration, a3);
    assert.equal(field(candidate, 'status'), 'eligible');
    const binding = result.circuit.get(field(candidate, 'binding'));
    assert.equal(field(binding, 'status'), 'bound');
    assert.equal(field(binding, 'nominal'), 'report');
    const requirement = result.circuit.get(field(binding, 'parameter'));
    assert.equal(field(requirement, 'required'), 'true');
    assert.equal(field(requirement, 'value_kind'), 'nominal_mention');
    const role = result.circuit.get(field(binding, 'role'));
    const port = result.circuit.get(field(binding, 'option'));
    assert.equal(field(role, 'event'), field(candidate, 'event'));
    assert.equal(field(role, 'port'), port.id);
    assert.equal(field(port, 'nominal'), 'report');
  }
  assert.deepEqual(result.circuit.wires.slice(0, a3.circuit.wires.length), a3.circuit.wires);
  assert.equal(refinePlanningGoals(a3.circuit).status, 'pending');
  assert.equal(field(a3.obligations[0], 'disposition'), 'open');
  assert.ok(result.circuit.wires.every(wire => !['plan.method', 'plan.step'].includes(wire.type) && !wire.type.startsWith('tool.')));
});

test('a message and named recipient do not verify delivery payload bytes or identity', () => {
  const result = instantiate(`@send syntax.clause form=imperative verb="send" complement=$message
@message syntax.nominal head="message"
@target syntax.relation from=$send to=$morgan marker="to"
@morgan syntax.nominal head="Morgan"`);
  assert.equal(result.status, 'pending');
  assert.equal(result.candidates.length, 1);
  assert.equal(field(result.candidates[0], 'authority'), 'none');
  assert.deepEqual(reasons(result), ['pending_required_parameter']);
  assert.equal(result.blockers.length, 2);
  const kinds = result.bindings.map(binding => {
    const parameter = result.circuit.get(field(binding, 'parameter'));
    const role = result.circuit.get(field(binding, 'role'));
    assert.equal(field(binding, 'status'), 'unverified');
    assert.equal(field(role, 'status'), 'supported');
    assert.equal(field(binding, 'nominal'), undefined);
    assert.ok(field(binding, 'option'));
    return field(parameter, 'value_kind');
  });
  assert.deepEqual(kinds.sort(), ['verified_identity', 'verified_payload']);
});

test('question, negation, ambiguous theme, missing theme and a typed format obligation stay pending', () => {
  for (const [source, reason, status] of [
    [draft.replace('imperative', 'interrogative'), 'question_form', 'bound'],
    [draft.replace('verb="draft"', 'verb="draft" negation="not"'), 'negative_polarity', 'bound'],
    [draft.replace('complement=$report', 'complement=$report complement=$outline') + '\n@outline syntax.nominal head="outline"',
      'pending_required_parameter', 'ambiguous'],
    ['@draft syntax.clause form=imperative verb="draft"', 'pending_required_parameter', 'open'],
    [draft + `\n@format syntax.nominal dependent="a" dependent="JSON" head="document"
@as syntax.relation from=$draft to=$format marker="as"`, 'response_constraint_unresolved', 'bound'],
    [draft.replace('head="report"', 'head="it"') + '\n@current dialogue.current position=2 speaker=user',
      'participant_reference_open', 'bound'],
  ]) {
    const result = instantiate(source);
    assert.equal(result.status, 'pending');
    assert.ok(reasons(result).includes(reason));
    assert.ok(result.bindings.every(wire => field(wire, 'status') === status));
    assert.ok(result.candidates.every(wire => field(wire, 'authority') === 'none'));
  }
});

test('alternative response targets and dependent clause scope supply separate blockers', () => {
  const ambiguousTarget = instantiate(draft + `
@answer syntax.clause form=imperative verb="reply"
@size syntax.nominal dependent="three" head="sentences"
@quantity syntax.relation from=$answer to=$size marker="in"
@question syntax.clause form=interrogative verb="arrived" modifier="when"`);
  assert.deepEqual(reasons(ambiguousTarget), ['response_target_unresolved']);
  const conditional = instantiate(draft + `
@condition syntax.clause form=declarative verb="agree"
@guard syntax.relation from=$draft to=$condition marker="if"`);
  assert.deepEqual(reasons(conditional), ['dependent_scope_open']);
  assert.equal(field(conditional.blockers[0], 'witness'), 'guard');
});

test('data-only method over a renamed and reordered native event handoff binds the authored role', () => {
  const eventCatalog = parseSop(`@new.frame sem.command_frame verb="inspect"
@new.role sem.command_role_requirement frame=$new.frame role=inspection_target port_kind=direct_complement`);
  const a3 = prepare(`@inspection syntax.clause form=imperative verb="inspect" complement=$device
@device syntax.nominal head="connector"`, { catalog: eventCatalog });
  const ids = new Map(a3.circuit.wires.filter(wire => wire.type.startsWith('plan.') || wire.type.startsWith('sem.native_event_')
    || eventCatalog.some(declaration => declaration.id === wire.id))
    .map((wire, index) => [wire.id, 'caller.' + (index + 1)]));
  const rename = wire => ({
    id: ids.get(wire.id) ?? wire.id,
    type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).map(([key, tokens]) => [key, tokens.map(token =>
      token.startsWith('$') && ids.has(token.slice(1)) ? '$' + ids.get(token.slice(1)) : token).reverse()])),
  });
  const declarations = parseSop(`@new.method plan.native_method_declaration frame=$new.frame purpose=preparatory result_kind=inspection_note_outline label="Prepare inspection notes"
@new.target plan.native_method_parameter method=$new.method role=inspection_target value_kind=nominal_mention required=true
@new.extra plan.native_method_parameter method=$new.method role=unavailable value_kind=verified_identity required=false
@new.alternative plan.native_method_declaration frame=$new.frame purpose=preparatory result_kind=target_observation_list label="List target observations"
@new.alternative.target plan.native_method_parameter method=$new.alternative role=inspection_target value_kind=nominal_mention required=true`)
    .map(rename).reverse();
  const result = instantiateNativeMethods(a3.circuit.wires.map(rename).reverse(), { catalog: declarations });
  assert.equal(result.status, 'eligible');
  assert.equal(result.candidates.length, 2);
  assert.ok(result.candidates.every(wire => field(wire, 'obligation') === ids.get(a3.obligations[0].id)));
  assert.deepEqual(result.candidates.map(wire => field(wire, 'method')).sort(), ['new.alternative', 'new.method']);
  assert.deepEqual(result.candidates.map(wire => field(wire, 'result_kind')).sort(), ['inspection_note_outline', 'target_observation_list']);
  assert.deepEqual(result.bindings.map(wire => field(wire, 'status')).sort(), ['bound', 'bound', 'open']);
  assert.equal(field(result.bindings.find(wire => field(wire, 'status') === 'bound'), 'nominal'), 'device');
});

test('an answer-option role candidate stays pending even when a preparatory theme is bound', () => {
  const eventCatalog = parseSop(`@new.frame sem.command_frame verb="sort"
@new.theme sem.command_role_requirement frame=$new.frame role=theme port_kind=direct_complement head_class=$new.wax
@new.wax sem.command_head_class member="wax"`);
  const source = `
@query syntax.clause form=interrogative verb="holds" subject=$selector
@selector syntax.nominal dependent="Which" head="ordering"
@possible syntax.clause form=imperative verb="sort" complement=$first complement=$second
@first syntax.nominal head="wax"
@first_end syntax.nominal head="wood"
@first_edge syntax.relation from=$first to=$first_end marker="→"
@second syntax.nominal head="clay"
@second_end syntax.nominal head="stone"
@second_edge syntax.relation from=$second to=$second_end marker="→"
@third syntax.nominal head="sponge"
@third_end syntax.nominal head="cotton"
@third_edge syntax.relation from=$third to=$third_end marker="→"`;
  const a3 = prepare(source, { catalog: eventCatalog });
  const catalog = parseSop(`@new.method plan.native_method_declaration frame=$new.frame purpose=preparatory result_kind=ordering_note_outline label="Prepare order notes"
@new.parameter plan.native_method_parameter method=$new.method role=theme value_kind=nominal_mention required=true`);
  const result = instantiateNativeMethods(a3.circuit, { catalog });
  assert.deepEqual(reasons(result), ['goal_role_unresolved']);
  assert.equal(field(result.bindings[0], 'status'), 'bound');
  const role = result.circuit.get(field(result.blockers[0], 'witness'));
  assert.equal(role.type, 'sem.goal_role_alternative');
  assert.equal(field(result.candidates[0], 'status'), 'pending');
});

test('plain input and unmatched families produce no candidates, and authority-bearing catalogs reject', () => {
  const plain = preserveSemanticGoals(interpretSemanticGoals(parseSop(draft)).circuit);
  assert.equal(instantiateNativeMethods(plain.circuit).status, 'no_candidates');
  assert.equal(instantiate('@read syntax.clause form=imperative verb="translate"').status, 'no_candidates');
  assert.equal(instantiate('').status, 'missing_syntax');
  assert.equal(instantiate('@statement syntax.clause form=declarative verb="draft"').status, 'no_licensed_goal');
  const a3 = prepare(draft);
  assert.throws(() => instantiateNativeMethods(a3.circuit, {
    catalog: parseSop('@method plan.method operation=execute'),
  }), /native method declaration or parameter/u);
  assert.throws(() => instantiateNativeMethods(a3.circuit, {
    catalog: parseSop('@method plan.native_method_declaration frame=$command.create purpose=preparatory result_kind=review_outline label="Review" authority=granted'),
  }), /unexpected catalog attribute/u);
});

test('a mixed receipt preserves the eligible and pending methods under separate obligations', () => {
  const source = draft + `
@send syntax.clause form=imperative verb="send" complement=$message
@message syntax.nominal head="message"
@target syntax.relation from=$send to=$morgan marker="to"
@morgan syntax.nominal head="Morgan"`;
  const result = instantiate(source);
  assert.equal(result.status, 'mixed');
  assert.equal(attrValues(result.receipt, 'candidate').length, 2);
  const entries = result.candidates.map(candidate => {
    const owner = result.circuit.get(field(candidate, 'obligation'));
    const evidence = attrValues(candidate, 'binding').map(id => result.circuit.get(id));
    assert.ok(evidence.every(binding => field(binding, 'obligation') === owner.id));
    return [field(owner, 'clause'), field(candidate, 'status'), evidence.map(wire => field(wire, 'nominal')).filter(Boolean)];
  }).sort();
  assert.deepEqual(entries, [['draft', 'eligible', ['report']], ['send', 'pending', []]]);
});

test('different labels cannot duplicate one declared method signature', () => {
  const a3 = prepare(draft);
  const catalog = parseSop(`
@a plan.native_method_declaration frame=$command.create purpose=preparatory result_kind=outline label="Draft outline"
@a.theme plan.native_method_parameter method=$a role=theme value_kind=nominal_mention required=true
@b plan.native_method_declaration frame=$command.create purpose=preparatory result_kind=outline label="Prepare outline"
@b.theme plan.native_method_parameter method=$b role=theme value_kind=nominal_mention required=true`);
  assert.throws(() => instantiateNativeMethods(a3.circuit, { catalog }), /duplicate method signature/u);
});
