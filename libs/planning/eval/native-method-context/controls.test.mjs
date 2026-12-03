import test from 'node:test';
import assert from 'node:assert/strict';
import { attrFirst as field, attrValues, parseSop, writeVal } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals, projectNativeEventFrames } from '../../../semantics/src/index.mjs';
import { instantiateNativeMethods, preserveSemanticGoals } from '../../src/index.mjs';

const infer = { assumeContextualMentions: true };
const previous = (position, clause) => ({
  id: 'prior-' + position, position, speaker: 'user', syntax: parseSop(clause),
});
const one = (position, head = 'essay') => previous(position, `@c syntax.clause form=imperative verb="write" complement=$n
@n syntax.nominal head="${head}"`);
const two = position => previous(position, `@c syntax.clause form=declarative verb="contains" subject=$s complement=$n
@s syntax.nominal head="essay"
@n syntax.nominal head="quotation"`);
const fixture = ({
  verb = 'rewrite', form = 'imperative', prior = [one(1)], complement = 'it', tail = '', extra = '',
} = {}) => {
  const syntax = parseSop(`@current dialogue.current speaker=user position=9
@c syntax.clause form=${form} verb="${verb}" ${complement ? 'complement=$n' : ''} ${tail}
${complement ? '@n syntax.nominal head="' + complement + '"' : ''}
${extra}`);
  const a2 = interpretSemanticGoals(syntax, { priorFrames: prior });
  const event = projectNativeEventFrames(a2.circuit);
  return preserveSemanticGoals(event.circuit);
};
const plan = (options, runtime = infer) => instantiateNativeMethods(fixture(options).circuit, runtime);

test('contextual-only rewrite methods preserve older alternatives under an explicit assumption', () => {
  const source = fixture({ prior: [one(1, 'poem'), one(4)] });
  const baseline = instantiateNativeMethods(source.circuit);
  assert.equal(baseline.status, 'no_candidates');
  const selected = instantiateNativeMethods(source.circuit, infer);
  assert.equal(selected.status, 'assumed');
  const [premise] = selected.contextualAssumptions;
  const [candidate] = selected.candidates;
  const [binding] = selected.bindings;
  assert.equal(field(candidate, 'authority'), 'none');
  assert.equal(field(candidate, 'status'), 'assumed');
  assert.equal(field(binding, 'status'), 'assumed');
  assert.equal(field(binding, 'premise'), premise.id);
  assert.equal(field(premise, 'status'), 'local_preparation_only');
  assert.equal(field(premise, 'mentioned'), 'n');
  assert.equal(field(selected.circuit.get(field(binding, 'nominal')), 'head'), 'essay');
  assert.equal(attrValues(premise, 'alternative').length, 2);
  assert.equal(field(selected.circuit.get(field(premise, 'frame')), 'position'), '4');
  assert.deepEqual(selected.circuit.wires.slice(0, source.circuit.wires.length), source.circuit.wires);
});

test('empty, tied and mixed option sets leave a reference open', () => {
  const mixed = fixture({ extra: '@topic syntax.clause form=declarative verb="contains" subject=$topic_nominal\n@topic_nominal syntax.nominal head="appendix"' });
  assert.deepEqual(new Set(mixed.circuit.byType('sem.participant_option').map(wire => field(wire, 'source'))),
    new Set(['local', 'history']));
  const tie = fixture({ prior: [two(4)] });
  assert.equal(tie.circuit.byType('sem.participant_option').length, 2);
  for (const source of [mixed, tie, fixture({ prior: [] }), fixture({ complement: '' })]) {
    const baseline = instantiateNativeMethods(source.circuit);
    const contextual = instantiateNativeMethods(source.circuit, infer);
    assert.deepEqual(contextual.circuit.wires, baseline.circuit.wires);
    assert.equal(contextual.contextualAssumptions.length, 0);
  }
});

test('current scope, question and negation blockers preserve their dispositions', () => {
  const question = plan({ form: 'interrogative' });
  assert.equal(question.status, 'pending');
  assert.equal(question.contextualAssumptions.length, 1);
  assert.ok(question.blockers.some(wire => field(wire, 'reason') === 'question_form'));
  const conditional = plan({ extra: '@r syntax.relation from=$c to=$sub marker="if"\n@sub syntax.clause form=declarative verb="succeeds"' });
  assert.equal(conditional.status, 'pending');
  assert.equal(conditional.contextualAssumptions.length, 1);
  assert.ok(conditional.blockers.some(wire => field(wire, 'reason') === 'dependent_scope_open'));
  assert.equal(plan({ tail: 'negation="not"' }).contextualAssumptions.length, 0);

  const unrelated = plan({ extra: '@sibling syntax.clause form=imperative verb="rewrite" complement=$own\n@own syntax.nominal head="manuscript"' });
  assert.equal(unrelated.contextualAssumptions.length, 1);
  assert.equal(unrelated.candidates.length, 1);
  const [candidate] = unrelated.candidates;
  assert.equal(field(unrelated.circuit.get(field(candidate, 'event')), 'clause'), 'c');
});

test('incomplete A3 inventory and false archival ownership cannot license a premise', () => {
  const source = fixture({ prior: [one(1, 'poem'), one(4)] });
  const [root] = source.obligations;
  const option = source.circuit.byType('sem.participant_option').find(wire =>
    field(source.circuit.get(field(wire, 'frame')), 'position') === '4');
  const cropped = source.circuit.wires.map(wire => wire.id === root.id
    ? { ...wire, attrs: { ...wire.attrs, participant_option: wire.attrs.participant_option.filter(value => value !== '$' + option.id) } }
    : wire);
  assert.equal(instantiateNativeMethods(cropped, infer).contextualAssumptions.length, 0);
  const forged = source.circuit.wires.map(wire => wire.id === option.id
    ? { ...wire, attrs: { ...wire.attrs, nominal: [writeVal('n', 'ref')] } } : wire);
  assert.equal(instantiateNativeMethods(forged, infer).contextualAssumptions.length, 0);
  const older = source.circuit.byType('sem.participant_option').find(wire => wire.id !== option.id);
  const overturned = source.circuit.wires.map(wire => wire.type === 'sem.participant_preference'
    ? { ...wire, attrs: { ...wire.attrs,
      tier: [field(wire, 'option') === older.id ? 'most_recent_history' : 'earlier_history'],
      latest_frame: [writeVal(field(older, 'frame'), 'ref')],
    } } : wire);
  assert.equal(instantiateNativeMethods(overturned, infer).contextualAssumptions.length, 0);
});

test('method policy is explicit and cannot substitute for a payload or identity', () => {
  const contextPolicy = parseSop('@p plan.native_method_context_policy parameter=$target tier=most_recent_history use=local_preparation');
  for (const proof of ['verified_payload', 'verified_identity']) {
    const catalog = parseSop(`@method plan.native_method_declaration frame=$command.rewrite purpose=preparatory result_kind=outline label="Test"
@target plan.native_method_parameter method=$method role=theme value_kind=nominal_mention required=true
@proof plan.native_method_parameter method=$method role=recipient value_kind=${proof} required=true`);
    const result = plan({}, { ...infer, catalog, contextPolicy });
    assert.equal(result.status, 'pending');
    assert.equal(result.contextualAssumptions.length, 0);
    assert.throws(() => plan({}, { ...infer, catalog, contextPolicy: parseSop(
      '@p plan.native_method_context_policy parameter=$proof tier=most_recent_history use=local_preparation') }), /nominal-mention/);
  }
  const explicit = fixture({ verb: 'write' });
  const baseline = instantiateNativeMethods(explicit.circuit);
  const withoutPolicy = instantiateNativeMethods(explicit.circuit, { ...infer, contextPolicy: [] });
  assert.deepEqual(withoutPolicy.circuit.wires, baseline.circuit.wires);
  assert.equal(instantiateNativeMethods(explicit.circuit, infer).contextualAssumptions.length, 1);
});
