import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../semantics/src/interpret-goals.mjs';
import { preserveSemanticGoals } from '../src/index.mjs';

const question = '@question syntax.clause form=interrogative verb="arrived" modifier="when"';
const command = '@action syntax.clause form=imperative verb="report"';
const format = [
  '@format syntax.clause form=imperative verb="reply"',
  '@edge syntax.relation from=$format to=$number marker="in"',
  '@number syntax.nominal head="sentences" dependent="only" dependent="3"',
].join('\n');
const run = (...sop) => interpretSemanticGoals(parseSop(sop.join('\n')));
const ids = wires => wires.map(wire => wire.id).sort();
const obligation = (result, key) => result.obligations.find(wire => field(wire, 'clause') === key);
const gaps = (result, node) => attrValues(node, 'gap').map(id => field(result.circuit.get(id), 'reason')).sort();

test('one open obligation retains each A2 root and its distinct information or action refinement', () => {
  const a2 = run(question, command);
  const a3 = preserveSemanticGoals(a2.circuit);
  assert.equal(a3.status, 'goal_hypotheses');
  assert.deepEqual(a3.circuit.wires.slice(0, a2.circuit.wires.length), a2.circuit.wires);
  assert.equal(field(a3.receipt, 'outcome'), a2.outcome.id);
  assert.equal(field(a3.receipt, 'goal_group'), field(a2.outcome, 'goal_group'));
  assert.deepEqual(attrValues(a3.receipt, 'obligation').sort(), ids(a3.obligations));
  const ask = obligation(a3, 'question');
  const act = obligation(a3, 'action');
  assert.equal(field(ask, 'refinement'), 'information_question');
  assert.equal(field(act, 'refinement'), 'requested_action');
  assert.deepEqual(attrValues(ask, 'information_demand'), ids(a2.informationDemands));
  assert.deepEqual(attrValues(act, 'information_demand'), []);
  for (const node of [ask, act]) {
    const root = a2.circuit.get(field(node, 'goal'));
    for (const fieldName of ['turn', 'candidate', 'clause']) assert.equal(field(node, fieldName), field(root, fieldName));
    assert.equal(field(node, 'disposition'), 'open');
  }
});

test('composite preserves its original activation and conditional relation on one obligation', () => {
  const a2 = run(question, command,
    '@joint syntax.coordination conjunct=$question conjunct=$action conjunction="or"',
    '@context syntax.clause form=declarative verb="agree"',
    '@condition syntax.relation from=$joint to=$context marker="if"');
  const a3 = preserveSemanticGoals(a2.circuit);
  assert.equal(a3.obligations.length, 1);
  const [node] = a3.obligations;
  assert.equal(field(node, 'coordination'), 'joint');
  assert.equal(field(node, 'clause'), undefined);
  assert.equal(field(node, 'refinement'), 'composite_relationship');
  assert.deepEqual(attrValues(node, 'dependent_relation'), ['condition']);
  assert.deepEqual(gaps(a3, node), ['dependent_scope_open']);
  assert.equal(field(a3.circuit.get(field(node, 'candidate')), 'activation'), 'unresolved');
});

test('response alternatives retain possible targets without granting the source or targets any authority', () => {
  for (const extra of ['', command]) {
    const a2 = run(question, format, extra);
    assert.equal(a2.responseConstraints.length, 1);
    const a3 = preserveSemanticGoals(a2.circuit);
    assert.equal(a3.constraintAlternatives.length, 1);
    const [alternative] = a3.constraintAlternatives;
    assert.equal(field(alternative, 'evidence'), a2.responseConstraints[0].id);
    assert.equal(field(alternative, 'source'), obligation(a3, 'format').id);
    assert.equal(field(alternative, 'scope'), extra ? 'multiple_possible_targets' : 'single_possible_target');
    assert.equal(field(alternative, 'disposition'), 'open');
    const expectedTargets = extra ? ['action', 'question'] : ['question'];
    assert.deepEqual(attrValues(alternative, 'target').map(id => field(a3.circuit.get(id), 'clause')).sort(), expectedTargets);
    assert.ok(a3.obligations.every(wire => !attrValues(wire, 'owned_constraint').length));
    assert.equal(field(a3.receipt, 'constraint_alternative'), alternative.id);
  }
});

test('owned production restrictions and open participant options stay attached to their own goals', () => {
  const a2 = interpretSemanticGoals(parseSop([
    '@current dialogue.current position=2 speaker=user',
    '@action syntax.clause form=imperative verb="calibrate" complement=$it',
    '@it syntax.nominal head="it"',
    '@description syntax.clause form=imperative verb="write" complement=$summary',
    '@summary syntax.nominal head="summary"',
    '@limit syntax.relation from=$description to=$count marker="in"',
    '@count syntax.nominal head="sentences" dependent="three"',
  ].join('\n')), { priorFrames: [{ id: 'earlier', position: 1, speaker: 'assistant', syntax: parseSop([
    '@previous syntax.clause form=declarative verb="measured" subject=$operator complement=$sensor',
    '@operator syntax.nominal head="operator"',
    '@sensor syntax.nominal head="sensor"',
  ].join('\n')) }] });
  assert.ok(a2.participantOptions.length);
  assert.ok(a2.ownedResponseConstraints.length);
  const a3 = preserveSemanticGoals(a2.circuit);
  const action = obligation(a3, 'action');
  const description = obligation(a3, 'description');
  assert.deepEqual(attrValues(action, 'participant_option').sort(), ids(a2.participantOptions));
  assert.deepEqual(attrValues(action, 'owned_constraint'), []);
  assert.deepEqual(attrValues(description, 'participant_option'), []);
  assert.deepEqual(attrValues(description, 'owned_constraint').sort(), ids(a2.ownedResponseConstraints));
  assert.equal(field(action, 'disposition'), 'open');
  assert.deepEqual(gaps(a3, action), ['participant_reference_open']);
});

test('empty and unlicensed readings stay distinct and partial predicates retain their gaps', () => {
  for (const [a2, expected] of [
    [run(), 'missing_syntax'],
    [run('@statement syntax.clause form=declarative verb="moves"'), 'no_licensed_goal'],
  ]) {
    const a3 = preserveSemanticGoals(a2.circuit);
    assert.equal(a3.status, expected);
    assert.equal(field(a3.receipt, 'reason'), field(a2.outcome, 'reason'));
    assert.deepEqual(a3.obligations, []);
  }
  const a3 = preserveSemanticGoals(run('@action syntax.clause form=imperative',
    '@other syntax.clause form=declarative verb="present"').circuit);
  assert.deepEqual(gaps(a3, obligation(a3, 'action')), ['predicate_missing', 'unattached_clauses']);
});

test('rejects raw carriers, caller-supplied plans, mixed outcomes and cross-goal demands', () => {
  const a2 = run(question, command);
  const wires = a2.circuit.wires;
  assert.throws(() => preserveSemanticGoals([...wires, ...parseSop('@tool plan.method')]), /typed A2 wire/u);
  assert.throws(() => preserveSemanticGoals([...wires, ...parseSop('@raw turn.passage text="source"')]), /typed A2 wire/u);
  assert.throws(() => preserveSemanticGoals(wires.map(wire => wire.type === 'turn.syntax_input'
    ? { ...wire, attrs: { get text() { assert.fail('peeked at text'); } } } : wire)), /unexpected attribute/u);
  assert.throws(() => preserveSemanticGoals([...wires, { ...a2.outcome, id: 'other.outcome' }]), /one current interpretation/u);
  const other = a2.roots.find(wire => field(wire, 'clause') === 'action');
  assert.throws(() => preserveSemanticGoals(wires.map(wire => wire.type === 'sem.information_demand'
    ? { ...wire, attrs: { ...wire.attrs, goal: ['$' + other.id] } } : wire)), /unique scoped owner/u);
});

test('a scoped producer retains a response-property qualifier from an unattached current clause', () => {
  const a2 = run(
    '@write syntax.clause form=imperative verb="draft" complement=$report',
    '@report syntax.nominal head="report"',
    '@property syntax.clause form=declarative auxiliary="should" verb="be" subject=$there complement=$paragraphs',
    '@there syntax.nominal head="there"',
    '@paragraphs syntax.nominal head="paragraphs" dependent="exactly" dependent="six"',
  );
  assert.equal(a2.ownedResponseConstraints.length, 1);
  const [restriction] = a2.ownedResponseConstraints;
  assert.equal(field(restriction, 'producer'), 'write');
  assert.equal(field(restriction, 'clause'), 'property');
  const a3 = preserveSemanticGoals(a2.circuit);
  const root = obligation(a3, 'write');
  assert.deepEqual(attrValues(root, 'owned_constraint'), [restriction.id]);
  assert.deepEqual(gaps(a3, root), ['unattached_clauses']);
});
