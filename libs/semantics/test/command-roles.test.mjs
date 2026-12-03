import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { projectCommandCandidates, projectCommandRoles } from '../src/index.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';

const frameCandidate = 'sem.command_frame_candidate';
const roleCandidate = 'sem.command_role_candidate';
const openRole = 'sem.command_role_open';
const preferredFrame = 'sem.command_preferred_frame';
const frame = '@trial.frame sem.command_frame verb="probe" verb="scan"';
const inputSyntax = [
  '@cmd syntax.clause form=imperative verb="Scan" complement=$object modifier="carefully"',
  '@object syntax.nominal head="map"',
  '@alpha syntax.nominal head="Alpha"',
  '@beta syntax.nominal head="Beta"',
  '@gamma syntax.nominal head="Gamma"',
  '@through syntax.relation from=$cmd to=$alpha marker="through"',
  '@via_first syntax.relation from=$cmd to=$beta marker="via"',
  '@via_second syntax.relation from=$cmd to=$gamma marker="via"',
].join('\n');
const inputText = 'Scan map through Alpha via Beta via Gamma carefully.';

function readSyntax(t, text = inputText, sop = inputSyntax) {
  const dialogue = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => dialogue.close());
  return new Circuit(dialogue.createConversation(t.name).turn({
    text, parse: { status: 'parsed', candidateCount: 1, sop },
  }).semantics.wires);
}

function roleOptions(roles, requirement) {
  return roles.byType(roleCandidate)
    .filter(wire => attrFirst(wire, 'requirement') === requirement)
    .map(wire => attrFirst(roles.get(attrFirst(wire, 'port')), 'nominal'))
    .sort();
}

test('requirements filter markers and classes before applying source order', t => {
  const input = projectCommandCandidates(readSyntax(t).wires);
  const roles = projectCommandRoles(input, { catalog: parseSop([
    frame,
    '@trial.points sem.command_head_class member="alpha" member="beta"',
    '@trial.first sem.command_role_requirement frame=$trial.frame role=origin port_kind=prepositional_object marker="VIA" marker="THROUGH" head_class=$trial.points order=first',
    '@trial.last sem.command_role_requirement frame=$trial.frame role=waypoint port_kind=prepositional_object marker="via" marker="through" head_class=$trial.points order=last',
    '@trial.any sem.command_role_requirement frame=$trial.frame role=route port_kind=prepositional_object marker="via"',
    '@trial.open sem.command_role_requirement frame=$trial.frame role=destination port_kind=prepositional_object marker="to"',
    '@trial.object sem.command_role_requirement frame=$trial.frame role=theme port_kind=direct_complement',
  ].join('\n')) });
  assert.deepEqual(roleOptions(roles, 'trial.first'), ['alpha']);
  assert.deepEqual(roleOptions(roles, 'trial.last'), ['beta']);
  assert.deepEqual(roleOptions(roles, 'trial.any'), ['beta', 'gamma']);
  assert.deepEqual(roleOptions(roles, 'trial.object'), ['object']);
  assert.deepEqual(roles.byType(openRole).map(wire => attrFirst(wire, 'requirement')), ['trial.open']);
  assert.deepEqual(roles.wires.slice(0, input.wires.length), input.wires);
});

test('an explicit preference retains competing frames and open requirements', t => {
  const input = readSyntax(t);
  const span = input.byType('turn.lexical_span').find(wire => attrFirst(wire, 'field') === 'modifier');
  input.addWire(input.makeWire('preference_annotation', 'sem.command_annotation', {
    turn: 'turn.input', clause: 'cmd', span: span.id, kind: 'preference',
  }, { turn: 'ref', clause: 'ref', span: 'ref' }));
  const commands = projectCommandCandidates(input.wires);
  const [candidate] = commands.byType('sem.command_candidate');
  const [attachment] = commands.byType('sem.command_attachment');
  assert.ok(candidate);
  assert.ok(attachment);
  const catalog = parseSop([
    frame,
    '@trial.alternative sem.command_frame verb="SCAN"',
    '@trial.theme sem.command_role_requirement frame=$trial.frame role=theme port_kind=direct_complement',
    '@trial.scope sem.command_role_requirement frame=$trial.alternative role=scope port_kind=prepositional_object marker="across"',
  ].join('\n'));
  const [preference] = parseSop('@trial.preference sem.command_frame_preference candidate=$' + candidate.id
    + ' frame=$trial.alternative attachment=$' + attachment.id);
  const roles = projectCommandRoles(commands.wires, { catalog, preference });
  assert.deepEqual(roles.byType(frameCandidate).map(wire => attrFirst(wire, 'frame')).sort(),
    ['trial.alternative', 'trial.frame']);
  assert.deepEqual(roleOptions(roles, 'trial.theme'), ['object']);
  assert.deepEqual(roles.byType(openRole).map(wire => attrFirst(wire, 'frame')), ['trial.alternative']);
  assert.deepEqual(roles.byType(preferredFrame).map(wire => attrFirst(wire, 'preference')), ['trial.preference']);

  commands.rewriteWire(attachment.id, { kind: ['constraint'] }, { replace: false });
  const constraint = projectCommandRoles(commands, { catalog, preference });
  assert.deepEqual(constraint.byType(preferredFrame), []);
});

test('a port must keep its same-turn anchor and derived output cannot seed the projection', t => {
  const input = projectCommandCandidates(readSyntax(t).wires);
  const [direct] = input.byType('sem.command_port').filter(wire => attrFirst(wire, 'role') === 'direct_complement');
  input.rewriteWire(direct.id, { position: ['0'] }, { replace: false });
  const catalog = parseSop(frame + '\n@trial.theme sem.command_role_requirement frame=$trial.frame role=theme port_kind=direct_complement');
  const roles = projectCommandRoles(input, { catalog });
  assert.deepEqual(roles.byType(roleCandidate), []);
  assert.equal(roles.byType(openRole).length, 1);
  assert.throws(() => projectCommandRoles(roles, { catalog }), /supplied by this entry/u);
  assert.throws(() => projectCommandRoles(input, {
    catalog: parseSop(frame + '\n@trial.bad sem.command_role_requirement frame=$missing role=theme port_kind=direct_complement'),
  }), /dangling-ref/u);
  assert.throws(() => projectCommandRoles(input, {
    catalog: parseSop(frame + '\n@trial.bad sem.command_role_requirement frame=$trial.frame role=theme port_kind=subject'),
  }), /expected one of/u);
});

test('an opaque tail admits no frame or semantic arguments', t => {
  const input = readSyntax(t, 'Summarize: system status.',
    '@cmd syntax.clause form=imperative verb="Summarize" complement=$literal\n@literal syntax.nominal head="status" dependent="system"');
  const commands = projectCommandCandidates(input.wires);
  assert.deepEqual(commands.byType('sem.command_candidate').map(wire => attrFirst(wire, 'form')), ['opaque_tail']);
  const roles = projectCommandRoles(commands);
  assert.deepEqual(roles.byType(frameCandidate), []);
  assert.deepEqual(roles.byType(openRole), []);
  const [goal] = roles.byType('sem.request_goal');
  assert.equal(attrFirst(roles.get(attrFirst(goal, 'candidate')), 'residual'), ': system status.');
});

test('request goals retain the source and scoped alternatives with or without a frame catalog', t => {
  const first = projectCommandCandidates(readSyntax(t).wires);
  const second = projectCommandCandidates(readSyntax(t, 'Probe map.',
    '@cmd syntax.clause form=imperative verb="Probe" complement=$object\n@object syntax.nominal head="map"').wires);
  const prefixed = Circuit.fromSop(second.toSop()
    .replace(/(^|\s)@(?=[A-Za-z_])/gu, '$1@second.')
    .replace(/=\$(?=[A-Za-z_])/gu, '=$second.'));
  const input = [...first.wires, ...prefixed.wires];
  const catalog = parseSop([
    frame,
    '@trial.theme sem.command_role_requirement frame=$trial.frame role=theme port_kind=direct_complement',
    '@trial.destination sem.command_role_requirement frame=$trial.frame role=destination port_kind=prepositional_object marker="to"',
  ].join('\n'));
  const interpreted = projectCommandRoles(input, { catalog });
  const goals = interpreted.byType('sem.request_goal');
  assert.equal(goals.length, 2);
  for (const goal of goals) {
    const candidate = interpreted.get(attrFirst(goal, 'candidate'));
    for (const key of ['turn', 'clause']) assert.equal(attrFirst(goal, key), attrFirst(candidate, key));
    for (const field of ['frame', 'role', 'open_role', 'port']) {
      const refs = attrValues(goal, field);
      assert.ok(refs.length > 0, field);
      assert.ok(refs.every(id => attrFirst(interpreted.get(id), 'candidate') === candidate.id), field);
    }
  }
  const unframed = projectCommandRoles(input, { catalog: [] });
  assert.equal(unframed.byType('sem.request_goal').length, 2);
  for (const goal of unframed.byType('sem.request_goal')) {
    assert.deepEqual(attrValues(goal, 'frame'), []);
    assert.deepEqual(attrValues(goal, 'role'), []);
    assert.deepEqual(attrValues(goal, 'open_role'), []);
    assert.ok(attrFirst(unframed.get(attrFirst(goal, 'candidate')), 'residual').includes('map'));
  }
});
