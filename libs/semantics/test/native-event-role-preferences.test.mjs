import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals, projectNativeEventFrames, projectNativeEventRolePreferences } from '../src/index.mjs';

const fixture = (predicate, first, second, extra = '', options = {}) => {
  const { form = 'imperative', context = '@current dialogue.current speaker=user position=1', third = '' } = options;
  const a2 = interpretSemanticGoals(parseSop(`
${context}
@clause syntax.clause form=${form} verb="${predicate}" complement=$one complement=$two ${third ? "complement=$three" : ""}
@one syntax.nominal ${first}
@two syntax.nominal ${second}
${third ? '@three syntax.nominal ' + third : ''}
${extra}
`));
  return projectNativeEventFrames(a2.circuit);
};

const favored = (projection, wire) => field(projection.circuit.get(field(wire, 'favored_port')), 'nominal');

test('an anchored complement and an artifact yield a reversible same-role preference', () => {
  const event = fixture('write', 'head="me"', 'head="slogan"', '', { form: 'interrogative' });
  const original = structuredClone(event.circuit.wires);
  const result = projectNativeEventRolePreferences(event.circuit);
  const [preference] = result.rolePreferences;
  assert.equal(result.rolePreferences.length, 1);
  assert.equal(field(preference, 'status'), 'advisory');
  assert.equal(favored(result, preference), 'two');
  assert.equal(field(result.circuit.get(field(preference, 'alternative_port')), 'nominal'), 'one');
  assert.equal(field(result.circuit.get(field(preference, 'anchor')), 'participant'), 'user');
  const role = result.circuit.get(field(preference, 'role'));
  assert.equal(field(role, 'status'), 'alternatives');
  assert.equal(attrValues(role, 'port').length, 2);
  assert.deepEqual(event.circuit.wires, original);
  assert.deepEqual(result.circuit.wires.slice(0, original.length), original);
  assert.deepEqual(projectNativeEventRolePreferences(event.circuit, { policy: [] }).circuit.wires, original);
  assert.deepEqual(projectNativeEventRolePreferences(event.circuit).rolePreferences, result.rolePreferences);
});

test('unlisted roles, valid personal themes and unanchored heads retain their original possibilities', () => {
  for (const event of [
    fixture('find', 'head="me"', 'head="document"'),
    fixture('write', 'head="me"', 'head="portraitist"'),
    fixture('write', 'head="me"', 'head="letter"', '', { context: '' }),
    fixture('write', 'head="you"', 'head="letter"'),
    fixture('write', 'head="us"', 'head="letter"'),
    fixture('write', 'head="Morgan"', 'head="report"'),
    fixture('write', 'dependent="my" head="slogan"', 'head="note"'),
  ]) {
    const result = projectNativeEventRolePreferences(event.circuit);
    assert.equal(result.rolePreferences.length, 0);
    assert.deepEqual(result.circuit.wires, event.circuit.wires);
  }
  const possessed = fixture('write', 'head="me"', 'dependent="my" head="slogan"');
  assert.equal(favored(possessed, projectNativeEventRolePreferences(possessed.circuit).rolePreferences[0]), 'two');
});

test('shared or relation-governed ports cannot contribute to the preference', () => {
  for (const extra of [
    '@sibling syntax.clause form=declarative verb="saw" complement=$one',
    '@sibling syntax.clause form=declarative verb="saw" complement=$two',
    '@edge syntax.relation from=$clause to=$two marker="with"',
  ]) {
    const event = fixture('write', 'head="me"', 'head="letter"', extra);
    assert.equal(event.eventPorts.filter(wire => field(wire, 'attachment') === 'tentative').length, 1);
    assert.equal(projectNativeEventRolePreferences(event.circuit).rolePreferences.length, 0);
  }
});

test('a separate policy can choose a head class for a frame without changing event admission', () => {
  const event = fixture('retrieve', 'head="record"', 'head="me"');
  const policy = parseSop(`
@local.policy sem.event_role_preference_policy frame_key="command.retrieve" role=theme favored_class=$local.records disfavored_class=anchored_personal_head
@local.records sem.event_role_preference_head_class member="record"
`);
  const result = projectNativeEventRolePreferences(event.circuit, { policy });
  assert.equal(result.rolePreferences.length, 1);
  assert.equal(favored(result, result.rolePreferences[0]), 'one');
  assert.equal(field(result.rolePreferences[0], 'policy'), 'local.policy');
  policy[0].attrs.role[0] = 'recipient';
  assert.equal(projectNativeEventRolePreferences(event.circuit, { policy }).rolePreferences.length, 0);
  assert.equal(field(result.circuit.get('local.policy'), 'role'), 'theme');
});

test('projection rejects raw text, accessors, unknown policy declarations and forged preference input', () => {
  const event = fixture('write', 'head="me"', 'head="note"');
  assert.throws(() => projectNativeEventRolePreferences({ get wires() { assert.fail('getter invoked'); } }), /own data/u);
  assert.throws(() => projectNativeEventRolePreferences([...event.circuit.wires, ...parseSop('@raw turn.input text="raw"')]), /unexpected attribute/u);
  assert.throws(() => projectNativeEventRolePreferences(event.circuit, { policy: [event.eventFrames[0]] }), /unexpected wire type/u);
  const projected = projectNativeEventRolePreferences(event.circuit);
  assert.throws(() => projectNativeEventRolePreferences(projected.circuit), /unexpected wire type/u);
});

test('two artifact alternatives receive no relative order or selection', () => {
  const event = fixture('write', 'head="me"', 'head="letter"', '', { third: 'head="report"' });
  const result = projectNativeEventRolePreferences(event.circuit);
  assert.deepEqual(new Set(result.rolePreferences.map(preference => favored(result, preference))), new Set(['two', 'three']));
  assert.ok(result.rolePreferences.every(preference => field(
    result.circuit.get(field(preference, 'alternative_port')), 'nominal') === 'one'));
  assert.equal(attrValues(event.eventRoles[0], 'port').length, 3);
});
