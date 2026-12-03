import assert from 'node:assert/strict';
import test from 'node:test';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { attrFirst as field, attrValues, parseSop, readVal, writeVal } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals, projectNativeEventFrames, projectNativeEventRolePreferences } from '../../../semantics/src/index.mjs';
import { instantiateNativeMethods, preserveSemanticGoals } from '../../src/index.mjs';

function fixture({ form = 'imperative', verb = 'write', heads = ['me', 'letter'], extra = '', flags = '' } = {}) {
  const peers = heads.map((head, index) => '@p' + index + ' syntax.nominal head=' + writeVal(head, 'string'));
  const ports = heads.map((_, index) => 'complement=$p' + index).join(' ');
  const syntax = parseSop(`@current dialogue.current speaker=user position=1
@clause syntax.clause form=${form} verb="${verb}" ${ports} ${flags}
${peers.join('\n')}
${extra}`);
  const a2 = interpretSemanticGoals(syntax);
  const event = projectNativeEventFrames(a2.circuit);
  return projectNativeEventRolePreferences(event.circuit);
}

const opts = { assumeRolePreferences: true };
const a4 = (options, runtime = opts) => instantiateNativeMethods(preserveSemanticGoals(fixture(options).circuit).circuit, runtime);
const runtime = new URL('../../../../knowledge/stages/native-methods/preference-order.sop', import.meta.url);
const preferenceRules = loadGraphRules(runtime);
const roles = plan => plan.bindings.map(binding => field(binding, 'status'));

test('universal direct dominance only; incomplete, conflicting and cyclic graphs abstain', () => {
  const run = (ports, edges) => {
    const order = '@order ground.method_preference_order ' + ports.map(port => 'port=$' + port).join(' ');
    const comparisons = edges.map(([a, b], index) =>
      '@edge' + index + ' ground.method_preference_edge ordering=$order favored=$' + a + ' alternative=$' + b);
    const { wires } = runGraphProgram(parseSop([order, ...comparisons].join('\n')), preferenceRules);
    return wires.filter(wire => wire.type === 'ground.method_preference_dominant').map(wire => field(wire, 'port'));
  };
  assert.deepEqual(run(['a', 'b', 'c'], [['a', 'b'], ['a', 'c']]), ['a']);
  assert.deepEqual(run(['a', 'b', 'c'], [['a', 'b']]), []);
  assert.deepEqual(run(['a', 'b', 'c'], [['a', 'b'], ['b', 'c']]), []);
  assert.deepEqual(run(['a', 'b', 'c'], [['a', 'b'], ['a', 'c'], ['b', 'a']]), []);
  assert.deepEqual(run(['a', 'b', 'c', 'd'], [['a', 'b'], ['a', 'c'], ['a', 'd'], ['b', 'c'], ['c', 'd'], ['d', 'b']]), []);
  assert.deepEqual(run(['a', 'b', 'c'], []), []);
});

test('default, disabled declarative policy, and incomparable ports keep the unranked result', () => {
  const augmented = preserveSemanticGoals(fixture().circuit);
  const baseline = instantiateNativeMethods(augmented.circuit);
  assert.equal(baseline.status, 'pending');
  assert.deepEqual(roles(baseline), ['ambiguous']);
  const disabled = instantiateNativeMethods(augmented.circuit, { ...opts, assumptionPolicy: [] });
  assert.deepEqual(disabled.circuit.wires, baseline.circuit.wires);
  assert.deepEqual(roles(a4({ heads: ['me', 'letter', 'sample'] })), ['ambiguous']);
  assert.deepEqual(roles(a4({ heads: ['me', 'letter', 'report'] })), ['ambiguous']);
  assert.deepEqual(roles(a4({ heads: ['me', 'sample'] })), ['ambiguous']);
  const human = a4({ heads: ['me'], verb: 'find' }, { ...opts, catalog: parseSop(`
@proposal plan.native_method_declaration frame=$command.retrieve purpose=preparatory result_kind=outline label="Outline"
@target plan.native_method_parameter method=$proposal role=theme value_kind=nominal_mention required=true
`) });
  assert.equal(human.status, 'eligible');
  assert.deepEqual(roles(human), ['bound']);
  assert.equal(field(human.bindings[0], 'nominal'), 'p0');
});

test('assumption cites all contenders and only permits hypothetical question slots', () => {
  const prepared = a4();
  const [premise] = prepared.assumptions;
  const [binding] = prepared.bindings;
  const [candidate] = prepared.candidates;
  assert.equal(prepared.status, 'assumed');
  assert.equal(field(candidate, 'status'), 'assumed');
  assert.equal(field(candidate, 'authority'), 'none');
  assert.equal(field(binding, 'status'), 'assumed');
  assert.equal(field(binding, 'nominal'), 'p1');
  assert.equal(field(binding, 'premise'), premise.id);
  assert.deepEqual(attrValues(candidate, 'premise'), [premise.id]);
  assert.deepEqual(attrValues(binding, 'option'), attrValues(premise, 'option'));
  assert.equal(attrValues(premise, 'option').length, 2);
  const [proof] = attrValues(premise, 'preference').map(id => prepared.circuit.get(id));
  assert.equal(field(premise, 'chosen_port'), field(proof, 'favored_port'));
  assert.equal(field(premise, 'status'), 'local_preparation_only');
  assert.equal(prepared.circuit.get(field(premise, 'policy')).type, 'plan.native_method_assumption_policy');

  const question = a4({ form: 'interrogative' });
  assert.equal(question.status, 'pending');
  assert.deepEqual(roles(question), ['assumed']);
  assert.equal(field(question.candidates[0], 'authority'), 'none');
  assert.ok(question.blockers.some(wire => field(wire, 'reason') === 'question_form'));
  const negated = a4({ flags: 'negation="not"' });
  assert.equal(negated.assumptions.length, 0);
  assert.ok(negated.blockers.some(wire => field(wire, 'reason') === 'negative_polarity'));
  const dependent = a4({ extra: '@sub syntax.clause form=nonfinite verb="finish"\n@r syntax.relation marker="after" from=$clause to=$sub' });
  assert.equal(dependent.assumptions.length, 0);
});

test('required proof of payload or identity prevents local preparation', () => {
  for (const kind of ['verified_payload', 'verified_identity']) {
    const catalog = parseSop(`@proposal plan.native_method_declaration frame=$command.create purpose=preparatory result_kind=outline label="Outline"
@target plan.native_method_parameter method=$proposal role=theme value_kind=nominal_mention required=true
@proof plan.native_method_parameter method=$proposal role=recipient value_kind=${kind} required=true`);
    const assumptionPolicy = parseSop('@local plan.native_method_assumption_policy parameter=$target use=local_preparation');
    const result = a4({}, { ...opts, catalog, assumptionPolicy });
    assert.equal(result.assumptions.length, 0);
    assert.equal(result.status, 'pending');
    assert.throws(() => a4({}, { ...opts, catalog, assumptionPolicy: parseSop(
      '@local plan.native_method_assumption_policy parameter=$proof use=local_preparation') }), /nominal-mention/u);
  }
});

function rename(wires) {
  const addresses = new Map(wires.map((wire, index) => [wire.id, 'renamed-' + index]));
  return wires.map(wire => ({
    id: addresses.get(wire.id), type: wire.type, attrs: Object.fromEntries(Object.entries(wire.attrs)
      .map(([key, tokens]) => [key, tokens.map(token => {
        const value = readVal(token);
        return value.kind === 'ref' ? writeVal(addresses.get(value.v), 'ref') : token;
      })])),
  })).reverse();
}

test('A3 preserves local provenance with renamed/reordered evidence and rejects sibling ports', () => {
  const source = fixture({ extra: '@other syntax.clause form=imperative verb="write" complement=$sibling\n@sibling syntax.nominal head="report"' });
  const augmented = preserveSemanticGoals(source.circuit);
  const [proof] = source.rolePreferences;
  const owner = augmented.obligations.find(obligation => attrValues(obligation, 'event_role_preference').includes(proof.id));
  assert.equal(field(owner, 'clause'), 'clause');
  assert.deepEqual(augmented.circuit.wires.slice(0, source.circuit.wires.length), source.circuit.wires);
  const renamed = preserveSemanticGoals(rename(source.circuit.wires));
  const renamedPolicy = renamed.circuit.byType('sem.event_role_preference_policy')[0];
  const frame = field(renamedPolicy, 'frame');
  assert.equal(renamed.circuit.get(frame).type, 'sem.command_frame');
  const catalog = parseSop(`@method plan.native_method_declaration frame=$${frame} purpose=preparatory result_kind=outline label="Outline"
@parameter plan.native_method_parameter method=$method role=theme value_kind=nominal_mention required=true`);
  const assumptionPolicy = parseSop('@local plan.native_method_assumption_policy parameter=$parameter use=local_preparation');
  assert.equal(instantiateNativeMethods([...renamed.circuit.wires].reverse(), { ...opts, catalog, assumptionPolicy }).assumptions.length, 1);
  const wrongPort = source.circuit.byType('sem.native_event_port').find(port => field(port, 'nominal') === 'sibling');
  const forged = source.circuit.wires.map(wire => wire.id === proof.id
    ? { ...wire, attrs: { ...wire.attrs, favored_port: [writeVal(wrongPort.id, 'ref')] } } : wire);
  assert.throws(() => preserveSemanticGoals(forged), /outside its direct role scope/u);
  const wrongOwner = augmented.obligations.find(obligation => obligation.id !== owner.id);
  const badHandoff = augmented.circuit.wires.map(wire => wire.id === wrongOwner.id
    ? { ...wire, attrs: { ...wire.attrs, event_role_preference: [writeVal(proof.id, 'ref')] } } : wire);
  assert.throws(() => instantiateNativeMethods(badHandoff, opts), /outside its source/u);
});

test('two independently anchored rivals can both be compared to one direct port', () => {
  const prepared = a4({ heads: ['me', 'letter', 'I'] });
  assert.equal(prepared.status, 'assumed');
  const [premise] = prepared.assumptions;
  assert.equal(attrValues(premise, 'option').length, 3);
  assert.equal(attrValues(premise, 'preference').length, 2);
});

test('external data-only frame carries a typed preference policy through A3', () => {
  const catalog = parseSop(`@external_frame sem.command_frame verb="inscribe"
@external_theme sem.command_role_requirement frame=$external_frame role=theme port_kind=direct_complement`);
  const policy = parseSop(`@event_policy sem.event_role_preference_policy frame=$external_frame role=theme favored_class=$head_class disfavored_class=anchored_personal_head
@head_class sem.event_role_preference_head_class member="inscription"`);
  const a2 = interpretSemanticGoals(parseSop(`@current dialogue.current speaker=user position=1
@clause syntax.clause form=imperative verb="inscribe" complement=$first complement=$second
@first syntax.nominal head="me"
@second syntax.nominal head="inscription"`));
  const framed = projectNativeEventFrames(a2.circuit, { catalog });
  const typed = projectNativeEventRolePreferences(framed.circuit, { policy });
  const a3 = preserveSemanticGoals(typed.circuit);
  assert.equal(a3.obligations.length, 1);
  assert.equal(attrValues(a3.obligations[0], 'event_role_preference').length, 1);
  assert.throws(() => projectNativeEventRolePreferences(framed.circuit, {
    policy: parseSop(`@event_policy sem.event_role_preference_policy frame=$missing role=theme favored_class=$head_class disfavored_class=anchored_personal_head
@head_class sem.event_role_preference_head_class member="inscription"`),
  }), /reference/u);
});
