import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals, projectNativeEventFrames } from '../src/index.mjs';

const interpret = source => interpretSemanticGoals(parseSop(source));
const project = (source, options) => projectNativeEventFrames(interpret(source).circuit, options);
const states = result => Object.fromEntries(result.eventRoles.map(role => [field(role, 'role'), field(role, 'status')]));
const byRole = (result, name) => result.eventRoles.find(role => field(role, 'role') === name);
const ports = (result, role) => attrValues(byRole(result, role), 'port').map(id => result.circuit.get(id));

test('six shared catalog families attach only to their matching licensed current clause', () => {
  for (const [verb, head, family] of [
    ['draft', 'memo', 'create'], ['Send', 'message', 'communicate'], ['translate', 'story', 'translate'],
    ['convert', 'report', 'convert'], ['revise', 'report', 'rewrite'], ['retrieve', 'record', 'retrieve'],
  ]) {
    const a2 = interpret(`@clause syntax.clause form=imperative verb="${verb}" complement=$nominal
@nominal syntax.nominal head="${head}"`);
    const result = projectNativeEventFrames(a2.circuit);
    const [frame] = result.eventFrames;
    assert.equal(result.eventFrames.length, 1);
    assert.equal(field(frame, 'goal'), a2.roots[0].id);
    assert.equal(field(frame, 'frame'), 'command.' + family);
    assert.equal(field(frame, 'predicate'), verb);
    assert.equal(field(frame, 'status'), 'hypothesis');
    assert.equal(states(result).theme, 'supported');
    assert.equal(field(ports(result, 'theme')[0], 'nominal'), 'nominal');
    assert.deepEqual(result.circuit.wires.slice(0, a2.circuit.wires.length), a2.circuit.wires);
    assert.equal(a2.circuit.byType('sem.native_event_frame').length, 0);
  }
});

test('native form and explicit negation remain evidence on the event hypothesis', () => {
  const rows = [
    ['imperative', '', 'unmarked'],
    ['interrogative', 'auxiliary="did" subject=$actor', 'unmarked'],
    ['interrogative', 'auxiliary="could" subject=$actor complement=$what', 'unmarked'],
    ['imperative', 'auxiliary="do" negation="not"', 'explicit_negative'],
  ];
  for (const [form, extra, polarity] of rows) {
    const result = project(`@clause syntax.clause form=${form} verb="send" complement=$message ${extra}
@message syntax.nominal head="message"
@actor syntax.nominal head="Morgan"
@what syntax.nominal head="what"`);
    const [hypothesis] = result.eventFrames;
    assert.equal(field(hypothesis, 'form'), form);
    assert.equal(field(hypothesis, 'polarity'), polarity);
    assert.equal(field(hypothesis, 'status'), 'hypothesis');
    assert.ok(result.circuit.wires.every(wire => !wire.type.startsWith('tool.') && !wire.type.startsWith('plan.')));
  }
});

test('marked roles retain competing relations and tentative ownership while absent roles stay open', () => {
  const prefix = `@clause syntax.clause form=imperative verb="send" complement=$parcel
@parcel syntax.nominal head="opaque sample"
@one syntax.nominal head="Morgan"
@two syntax.nominal head="Ellis"`;
  const single = prefix + '\n@to1 syntax.relation from=$clause to=$one marker="to"';
  const certain = project(single);
  assert.deepEqual(states(certain), { theme: 'open', recipient: 'supported' });
  assert.equal(field(ports(certain, 'recipient')[0], 'relation'), 'to1');
  const tentative = project(single + ' attachment=ambiguous');
  assert.equal(states(tentative).recipient, 'alternatives');
  assert.deepEqual(ports(tentative, 'recipient').map(wire => field(wire, 'attachment')), ['tentative']);
  const competing = project(single + '\n@to2 syntax.relation from=$clause to=$two marker="to"');
  assert.equal(states(competing).recipient, 'alternatives');
  assert.deepEqual(ports(competing, 'recipient').map(wire => field(wire, 'relation')).sort(), ['to1', 'to2']);
  const unrelated = project(single.replace('from=$clause', 'from=$parcel'));
  assert.deepEqual(states(unrelated), { theme: 'open', recipient: 'open' });
});

test('overlapping native complements produce tentative or competing ports and keep one goal', () => {
  const shared = project(`@first syntax.clause form=imperative verb="write" complement=$shared
@second syntax.clause form=declarative verb="found" complement=$shared
@shared syntax.nominal head="report"`);
  assert.equal(states(shared).theme, 'alternatives');
  assert.equal(field(ports(shared, 'theme')[0], 'attachment'), 'tentative');
  const competing = project(`@first syntax.clause form=imperative verb="write" complement=$report complement=$note
@report syntax.nominal head="report"
@note syntax.nominal head="note"`);
  assert.equal(states(competing).theme, 'alternatives');
  assert.deepEqual(ports(competing, 'theme').map(wire => field(wire, 'nominal')).sort(), ['note', 'report']);
  assert.equal(competing.circuit.byType('sem.request_goal').length, 1);
});

test('independent scopes never inherit one another’s relation ports', () => {
  const result = project(`@first syntax.clause form=imperative verb="translate" complement=$book
@second syntax.clause form=imperative verb="translate" complement=$song
@book syntax.nominal head="book"
@song syntax.nominal head="song"
@language syntax.nominal head="French"
@into syntax.relation from=$first to=$language marker="into"`);
  assert.equal(result.eventFrames.length, 2);
  const language = result.eventRoles.filter(wire => field(wire, 'role') === 'target_language');
  assert.deepEqual(language.map(role => [field(result.circuit.get(field(role, 'event')), 'clause'), field(role, 'status')]).sort(),
    [['first', 'supported'], ['second', 'open']]);
});

test('a new data-only frame and role declaration drives generic projection', () => {
  const catalog = parseSop(`@inspect sem.command_frame verb="inspect"
@audit sem.command_frame verb="inspect"
@inspect.target sem.command_role_requirement frame=$inspect role=inspected_entity port_kind=direct_complement
@audit.target sem.command_role_requirement frame=$audit role=audit_subject port_kind=direct_complement
@audit.operator sem.command_role_requirement frame=$audit role=operator port_kind=prepositional_object marker="with"`);
  const result = project(`@clause syntax.clause form=imperative verb="inspect" complement=$part
@part syntax.nominal head="connector"
@tool syntax.nominal head="meter"
@with syntax.relation from=$clause to=$tool marker="with"`, { catalog });
  assert.deepEqual(result.eventFrames.map(frame => field(frame, 'frame')).sort(), ['audit', 'inspect']);
  assert.deepEqual(states(result), { inspected_entity: 'supported', audit_subject: 'supported', operator: 'supported' });
  assert.equal(field(ports(result, 'operator')[0], 'relation'), 'with');
  assert.equal(result.circuit.byType('sem.request_goal').length, 1);
});

test('missing predicates and embedded, composite, and assistant clauses provide no standalone event root', () => {
  const excluded = [
    '@clause syntax.clause form=imperative',
    '@clause syntax.clause form=declarative verb="write"',
    '@clause syntax.clause form=imperative verb="write"\n@current dialogue.current speaker=assistant',
    '@clause syntax.clause form=imperative verb="write"\n@main syntax.clause form=declarative verb="said"\n@rel syntax.relation from=$main to=$clause marker="that"',
    '@clause syntax.clause form=imperative verb="write"\n@next syntax.clause form=imperative verb="send"\n@join syntax.coordination conjunct=$clause conjunct=$next',
  ];
  for (const source of excluded) assert.deepEqual(project(source).eventFrames, [], source);
  const input = interpret('@clause syntax.clause form=imperative verb="write"').circuit.wires;
  const stale = input.map(wire => wire.type === 'sem.syntax_goal_candidate'
    ? { ...wire, attrs: { ...wire.attrs, observed_verb: ['"send"'] } } : wire);
  assert.deepEqual(projectNativeEventFrames(stale).eventFrames, []);
  assert.throws(() => projectNativeEventFrames(parseSop('@source turn.passage text="source"')), /typed A2 wire/u);
  assert.throws(() => projectNativeEventFrames(input.map(wire => wire.type === 'turn.syntax_input'
    ? { ...wire, attrs: { get text() { assert.fail('source accessed'); } } } : wire)), /unexpected attribute/u);
});

test('the current outcome fences archived or stray syntax away from event roles', () => {
  const a2 = interpret(`@clause syntax.clause form=imperative verb="send" complement=$message
@message syntax.nominal head="message"
@to syntax.relation from=$clause to=$recipient marker="to"
@recipient syntax.nominal head="Morgan"`);
  const baseline = projectNativeEventFrames(a2.circuit);
  const archived = parseSop(`@frame sem.participant_frame key="archive" position=1 speaker=user syntax=$archived.current_direction syntax=$archived.competitor syntax=$archived.target
@archived.current_direction syntax.relation from=$clause to=$archived.target marker="to"
@archived.competitor syntax.relation from=$archived.target to=$recipient marker="with"
@archived.target syntax.nominal head="Evan"`);
  const supplied = [...a2.circuit.wires, ...archived];
  const enriched = projectNativeEventFrames(supplied);
  assert.deepEqual(enriched.eventPorts, baseline.eventPorts);
  assert.deepEqual(enriched.circuit.wires.slice(0, supplied.length), supplied);
  const crossFrame = supplied.map(wire => wire.id === 'to'
    ? { ...wire, attrs: { ...wire.attrs, to: ['$archived.target'] } } : wire);
  assert.throws(() => projectNativeEventFrames(crossFrame), /current syntax cites a non-current wire/u);
  const stray = parseSop('@stray syntax.relation from=$message to=$recipient marker="with"');
  assert.throws(() => projectNativeEventFrames([...a2.circuit.wires, ...stray]), /invalid current native syntax inventory/u);
});
