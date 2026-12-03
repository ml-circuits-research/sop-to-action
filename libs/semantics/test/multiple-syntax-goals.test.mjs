import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';

test('independent request-form hypotheses cite separate native evidence and keep their relationship open', () => {
  const input = parseSop([
    '@check syntax.clause form=interrogative verb="closed" subject=$doors',
    '@doors syntax.nominal head="doors"',
    '@report syntax.clause form=interrogative verb="reported"',
    '@broke syntax.clause form=declarative verb="broke" subject=$glass',
    '@glass syntax.nominal head="glass"',
    '@report_edge syntax.relation from=$report to=$broke marker="that"',
    '@arrived syntax.clause form=declarative verb="arrived"',
  ].join('\n'));
  const result = interpretSemanticGoals(input);
  assert.equal(result.status, 'goal_hypotheses');
  assert.equal(result.roots.length, 2);
  const group = result.circuit.get(field(result.outcome, 'goal_group'));
  assert.equal(group.type, 'sem.syntax_goal_group');
  assert.equal(field(group, 'status'), 'relationship_unresolved');
  assert.deepEqual(attrValues(group, 'goal'), result.roots.map(root => root.id));
  assert.deepEqual(attrValues(group, 'unattached_clause'), ['arrived']);
  assert.deepEqual(attrValues(result.outcome, 'clause'), ['arrived', 'broke', 'check', 'report']);

  const rootFor = name => result.roots.findIndex(root => field(root, 'clause') === name);
  const free = result.goalCircuits[rootFor('check')];
  const owning = result.goalCircuits[rootFor('report')];
  assert.equal(free.get('broke'), null);
  assert.equal(owning.get('doors'), null);
  assert.ok(owning.get('glass'));
  assert.ok(owning.get('report_edge'));
  assert.equal(owning.get('arrived'), null);
  assert.equal(owning.get(group.id), null);
  const candidate = owning.get(field(result.roots[rootFor('report')], 'candidate'));
  assert.equal(field(candidate, 'illocution'), 'unknown');
  assert.deepEqual(attrValues(candidate, 'unresolved_clause'), ['broke']);
  assert.deepEqual(attrValues(candidate, 'dependent_relation'), ['report_edge']);

  const reordered = interpretSemanticGoals(input.slice().reverse());
  assert.deepEqual(reordered.roots, result.roots);
  assert.deepEqual(reordered.outcome, result.outcome);
  assert.deepEqual(reordered.goalCircuits.map(circuit => circuit.wires), result.goalCircuits.map(circuit => circuit.wires));
  assert.deepEqual(interpretSemanticGoals(result.circuit).circuit.wires, result.circuit.wires);
  const forged = structuredClone(result.circuit.wires);
  forged.find(wire => wire.id === group.id).attrs.goal = [group.attrs.goal[0]];
  assert.throws(() => interpretSemanticGoals(forged), /conflicting syntax-only goal projection/u);
});

test('an overt request form with no reported verb retains an expressly partial predicate', () => {
  for (const form of ['imperative', 'interrogative']) {
    const result = interpretSemanticGoals(parseSop(`@ask syntax.clause form=${form}`));
    const [root] = result.roots;
    const candidate = result.circuit.get(field(root, 'candidate'));
    assert.equal(field(candidate, 'form'), form);
    assert.equal(field(candidate, 'illocution'), 'unknown');
    assert.equal(field(candidate, 'predicate_status'), 'missing');
    assert.equal(field(candidate, 'observed_verb'), undefined);
    assert.equal(field(result.outcome, 'goal_group'), undefined);
  }
  const fragment = interpretSemanticGoals(parseSop('@fragment syntax.clause form=fragment'));
  assert.equal(fragment.status, 'no_licensed_goal');
});

test('reported or explicitly coordinated request forms are never treated as independent matrices', () => {
  const input = parseSop([
    '@said syntax.clause form=declarative verb="said"',
    '@ask syntax.clause form=interrogative verb="changed"',
    '@need syntax.clause form=imperative',
    '@joint syntax.coordination conjunct=$ask conjunct=$need conjunction="and"',
    '@report syntax.relation from=$said to=$joint marker="that"',
  ].join('\n'));
  const result = interpretSemanticGoals(input);
  assert.equal(result.status, 'no_licensed_goal');
  assert.equal(field(result.outcome, 'reason'), 'no_independent_request_form');
  assert.deepEqual(attrValues(result.outcome, 'clause'), ['ask', 'need', 'said']);
  assert.equal(field(result.outcome, 'goal_group'), undefined);
});
