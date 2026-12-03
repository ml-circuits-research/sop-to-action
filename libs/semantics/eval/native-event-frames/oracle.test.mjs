import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals, projectNativeEventFrames } from '../../src/index.mjs';
import { verifyEventFrames } from './oracle.mjs';

const example = `
@send syntax.clause form=imperative verb="Send" complement=$memo
@memo syntax.nominal dependent="the" head="memo"
@to syntax.relation from=$send to=$advisor marker="to"
@advisor syntax.nominal head="advisor"
@write syntax.clause form=imperative verb="Draft" complement=$chapter
@chapter syntax.nominal dependent="another" head="chapter"
`;
const alternatives = `
@convert syntax.clause form=imperative verb="Convert" complement=$document
@document syntax.nominal head="document"
@csv syntax.nominal head="CSV"
@markdown syntax.nominal head="Markdown"
@frame_one syntax.relation from=$convert to=$csv marker="to"
@frame_two syntax.relation from=$convert to=$markdown marker="as" attachment=ambiguous
@reject syntax.relation from=$convert to=$workbook marker="into" negation="not"
@workbook syntax.nominal head="xlsx"
@unrelated syntax.clause form=imperative verb="translate"
`;

function project(source, options) {
  const a2 = interpretSemanticGoals(parseSop(source));
  const before = structuredClone(a2.circuit.wires);
  const result = projectNativeEventFrames(a2.circuit, options);
  verifyEventFrames(a2, result, options?.catalog);
  assert.deepEqual(a2.circuit.wires, before);
  assert.ok(a2.circuit.wires.every(wire => !wire.type.startsWith('sem.native_event_')));
  return { a2, result };
}

function alter(result, operation) {
  const wires = structuredClone(result.circuit.wires);
  operation(wires);
  const circuit = new Circuit(wires);
  return { circuit, eventFrames: circuit.byType('sem.native_event_frame'),
    eventRoles: circuit.byType('sem.native_event_role'), eventPorts: circuit.byType('sem.native_event_port') };
}

test('goal-scoped event frames preserve distinct direct complements and marked recipients', () => {
  const { a2, result } = project(example);
  assert.equal(result.eventFrames.length, 2);
  const clauses = new Map(result.eventFrames.map(frame => [frame.id, field(frame, 'clause')]));
  const ports = result.eventPorts.map(port => [clauses.get(field(port, 'event')), field(port, 'nominal'), field(port, 'kind')]).sort();
  assert.deepEqual(ports, [
    ['send', 'advisor', 'prepositional_object'], ['send', 'memo', 'direct_complement'], ['write', 'chapter', 'direct_complement'],
  ]);
  assert.equal(result.eventRoles.length, 3);
  assert.ok(result.eventRoles.every(role => field(role, 'status') === 'supported'));
  assert.deepEqual(projectNativeEventFrames(a2.circuit).circuit.wires, result.circuit.wires);
});

test('ambiguous alternatives stay visible while missing and negated slots supply no role binding', () => {
  const { result } = project(alternatives);
  const format = result.eventRoles.find(role => field(role, 'role') === 'target_format');
  assert.equal(field(format, 'status'), 'alternatives');
  assert.deepEqual(attrValues(format, 'port').map(id => field(result.circuit.get(id), 'nominal')).sort(), ['csv', 'markdown']);
  assert.equal(result.eventPorts.find(wire => field(wire, 'nominal') === 'workbook'), undefined);
  const empty = result.eventFrames.find(frame => field(frame, 'clause') === 'unrelated');
  const roles = result.eventRoles.filter(role => field(role, 'event') === empty.id);
  assert.deepEqual(roles.map(role => field(role, 'role')).sort(), ['target_language', 'theme']);
  assert.ok(roles.every(role => field(role, 'status') === 'open' && attrValues(role, 'port').length === 0));
});

test('a shared nominal does not give either goal a uniquely owned role', () => {
  const { result } = project(example.replace('verb="Draft" complement=$chapter', 'verb="Draft" complement=$memo'));
  const ports = result.eventPorts.filter(port => field(port, 'nominal') === 'memo');
  assert.equal(ports.length, 2);
  assert.ok(ports.every(port => field(port, 'attachment') === 'tentative'));
  const themes = result.eventRoles.filter(role => field(role, 'role') === 'theme');
  assert.ok(themes.every(role => field(role, 'status') === 'alternatives'));
});

test('catalog data alone installs a novel event, two competing frames and a head-class filter', () => {
  const source = `
@label syntax.clause form=imperative verb="Annotate" complement=$map
@map syntax.nominal head="map"
@tag syntax.nominal head="blue"
@ticket syntax.nominal head="ticket"
@allowed syntax.relation from=$label to=$tag marker="with"
@wrong syntax.relation from=$label to=$ticket marker="with"
`;
  const catalog = parseSop(`
@annotation.a sem.command_frame verb="annotate"
@annotation.b sem.command_frame verb="annotate"
@annotation.theme sem.command_role_requirement frame=$annotation.a role=theme port_kind=direct_complement
@annotation.value sem.command_role_requirement frame=$annotation.b role=annotation port_kind=prepositional_object marker="with" head_class=$annotation.colours
@annotation.colours sem.command_head_class member="blue" member="green"
`);
  const baseline = project(source).result;
  assert.deepEqual(baseline.eventFrames, []);
  const { result } = project(source, { catalog });
  assert.equal(result.eventFrames.length, 2);
  assert.deepEqual(result.eventRoles.map(role => field(role, 'role')).sort(), ['annotation', 'theme']);
  assert.deepEqual(result.eventPorts.map(port => field(port, 'nominal')).sort(), ['map', 'tag']);
});

test('the independent verifier rejects a reassigned port, discarded alternative, or call output', () => {
  const { a2, result } = project(example);
  const original = result.eventPorts.find(port => field(port, 'nominal') === 'memo');
  const wrongOwner = alter(result, wires => {
    wires.find(wire => wire.id === original.id).attrs.nominal = ['$chapter'];
  });
  assert.throws(() => verifyEventFrames(a2, wrongOwner), /Complement came from outside the frame clause/u);
  const competing = project(alternatives);
  const dropped = alter(competing.result, wires => {
    const role = wires.find(wire => wire.type === 'sem.native_event_role' && field(wire, 'role') === 'target_format');
    role.attrs.port.pop();
  });
  assert.throws(() => verifyEventFrames(competing.a2, dropped), /discarded or misattributed alternative ports/u);
  const forbidden = alter(result, wires => wires.push({ id: 'unauthorized.call', type: 'tool.call', attrs: {} }));
  assert.throws(() => verifyEventFrames(a2, forbidden), /Unexpected execution, call, or undeclared output/u);
});

test('a polar question and a prohibition keep their native form and polarity as hypotheses', () => {
  const { a2, result } = project(`
@question syntax.clause form=interrogative auxiliary="could" verb="write" subject=$you complement=$copy
@you syntax.nominal head="you"
@copy syntax.nominal head="copy"
@negative syntax.clause form=imperative auxiliary="do" negation="not" verb="draft" complement=$note
@note syntax.nominal head="note"
`);
  assert.deepEqual(result.eventFrames.map(frame => ['form', 'polarity', 'status'].map(slot => field(frame, slot))).sort(), [
    ['imperative', 'explicit_negative', 'hypothesis'], ['interrogative', 'unmarked', 'hypothesis'],
  ]);
  const changed = alter(result, wires => {
    wires.find(wire => wire.type === 'sem.native_event_frame' && field(wire, 'clause') === 'negative').attrs.polarity = ['unmarked'];
  });
  assert.throws(() => verifyEventFrames(a2, changed), /Event polarity differs/u);
});
