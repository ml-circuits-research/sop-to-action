import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals, projectNativeEventFrames, projectNativeEventRolePreferences } from '../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../src/index.mjs';

const input = `
@send syntax.clause form=imperative verb="send" complement=$message
@message syntax.nominal head="message"
@one syntax.nominal head="Morgan"
@two syntax.nominal head="Ellis"
@first syntax.relation from=$send to=$one marker="to"
@second syntax.relation from=$send to=$two marker="to" attachment=ambiguous
@write syntax.clause form=imperative verb="draft" complement=$note
@note syntax.nominal head="note"`;

const original = source => interpretSemanticGoals(parseSop(source));
const event = (source = input, options) => projectNativeEventFrames(original(source).circuit, options);
const obligationFor = (result, clause) => result.obligations.find(wire => field(wire, 'clause') === clause);
const ids = wires => wires.map(wire => wire.id).sort();

function replace(wires, id, attrs) {
  return wires.map(wire => wire.id === id ? { ...wire, attrs: { ...wire.attrs, ...attrs } } : wire);
}

test('A3 transfers only each goal’s frames and preserves alternative ports and declarations through A4', () => {
  const augmented = event();
  const a3 = preserveSemanticGoals(augmented.circuit);
  const a4 = refinePlanningGoals(a3.circuit);
  assert.deepEqual(a4.circuit.wires.slice(0, a3.circuit.wires.length), a3.circuit.wires);
  assert.equal(a4.status, 'pending');
  assert.deepEqual(a4.steps, []);
  assert.ok(a4.refinements.every(wire => field(wire, 'reason') === 'method_missing'));
  assert.equal(a4.circuit.byType('plan.method').length, 0);

  for (const obligation of a3.obligations) {
    const frames = augmented.eventFrames.filter(wire => field(wire, 'goal') === field(obligation, 'goal'));
    const roles = augmented.eventRoles.filter(wire => ids(frames).includes(field(wire, 'event')));
    assert.deepEqual(attrValues(obligation, 'event_frame'), ids(frames));
    assert.deepEqual(attrValues(obligation, 'event_role').sort(), ids(roles));
    for (const frame of frames) assert.equal(a4.circuit.get(field(frame, 'frame')).type, 'sem.command_frame');
    for (const role of roles) {
      assert.equal(a4.circuit.get(field(role, 'requirement')).type, 'sem.command_role_requirement');
      for (const id of attrValues(role, 'port')) assert.equal(a4.circuit.get(id).type, 'sem.native_event_port');
    }
  }
  const recipient = augmented.eventRoles.find(wire => field(wire, 'role') === 'recipient');
  const ports = attrValues(recipient, 'port').map(id => a4.circuit.get(id));
  assert.equal(field(recipient, 'status'), 'alternatives');
  assert.deepEqual(ports.map(port => field(port, 'attachment')).sort(), ['direct', 'tentative']);
  assert.deepEqual(ports.map(port => field(port, 'relation')).sort(), ['first', 'second']);
});

test('A3 rejects wrong goal clauses, catalog frames, and ports borrowed from a sibling', () => {
  const a2 = event();
  const send = a2.eventFrames.find(wire => field(wire, 'clause') === 'send');
  const write = a2.eventFrames.find(wire => field(wire, 'clause') === 'write');
  const wires = a2.circuit.wires;
  assert.throws(() => preserveSemanticGoals(replace(wires, send.id, { clause: ['$write'] })), /own standalone goal clause/u);
  assert.throws(() => preserveSemanticGoals(replace(wires, send.id, { frame: write.attrs.frame })), /native predicate or catalog/u);
  const sibling = a2.eventRoles.find(wire => field(wire, 'event') === write.id);
  const own = a2.eventRoles.find(wire => field(wire, 'event') === send.id && field(wire, 'role') === 'theme');
  assert.throws(() => preserveSemanticGoals(replace(wires, own.id, { port: sibling.attrs.port })), /outside its frame requirement/u);
  assert.throws(() => preserveSemanticGoals(replace(wires, own.id, { requirement: sibling.attrs.requirement })), /event roles disagree/u);
});

test('A4 accepts renamed and reordered A3 event obligations and rejects moved or omitted evidence', () => {
  const a3 = preserveSemanticGoals(event().circuit);
  const names = new Map(a3.circuit.wires.filter(wire => wire.type.startsWith('plan.'))
    .map((wire, index) => [wire.id, 'alternate.' + (index + 1)]));
  const renamed = a3.circuit.wires.map(wire => ({
    id: names.get(wire.id) ?? wire.id, type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).reverse().map(([key, tokens]) => [key, tokens.map(token =>
      token.startsWith('$') && names.has(token.slice(1)) ? '$' + names.get(token.slice(1)) : token).reverse()])),
  })).reverse();
  const result = refinePlanningGoals(renamed);
  assert.equal(result.status, 'pending');
  assert.equal(result.refinements.length, 2);
  assert.equal(result.circuit.get(names.get(obligationFor(a3, 'send').id)).attrs.event_frame.length, 1);

  const source = obligationFor(a3, 'send');
  const sibling = obligationFor(a3, 'write');
  const forged = replace(renamed, names.get(sibling.id), { event_frame: source.attrs.event_frame });
  assert.throws(() => refinePlanningGoals(forged), /outside its source: event_frame/u);
  const missing = renamed.map(wire => wire.id === names.get(source.id)
    ? { ...wire, attrs: Object.fromEntries(Object.entries(wire.attrs).filter(([slot]) => slot !== 'event_role')) }
    : wire);
  assert.throws(() => refinePlanningGoals(missing), /event evidence must reach its own obligation/u);
});

test('data-only ordered role requirements keep tentative ports and their catalog provenance', () => {
  const catalog = parseSop(`@test.frame sem.command_frame verb="inspect"
@test.requirement sem.command_role_requirement frame=$test.frame role=object port_kind=direct_complement order=first`);
  const a2 = event('@main syntax.clause form=imperative verb="inspect" complement=$item\n@item syntax.nominal head="connector"', { catalog });
  const [role] = a2.eventRoles;
  assert.equal(field(role, 'status'), 'alternatives');
  const a3 = preserveSemanticGoals(a2.circuit);
  assert.deepEqual(attrValues(a3.obligations[0], 'event_role'), [role.id]);
  const a4 = refinePlanningGoals(a3.circuit);
  const ordered = a4.circuit.get(field(role, 'requirement'));
  assert.equal(field(ordered, 'order'), 'first');
  const [port] = a2.eventPorts;
  assert.equal(field(a4.circuit.get(port.id), 'attachment'), 'tentative');
  const forged = replace(replace(a2.circuit.wires, port.id, { attachment: ['direct'] }), role.id, { status: ['supported'] });
  assert.throws(() => preserveSemanticGoals(forged), /overstates a tentative attachment/u);
});

test('plain A3 obligations keep their original addresses and A4 method results', () => {
  const plain = preserveSemanticGoals(original(input).circuit);
  const augmented = preserveSemanticGoals(event().circuit);
  assert.ok(plain.obligations.every(wire => !wire.attrs.event_frame && !wire.attrs.event_role));
  assert.deepEqual(augmented.obligations.map(({ id, type, attrs }) => ({
    id, type, attrs: Object.fromEntries(Object.entries(attrs).filter(([key]) => !['event_frame', 'event_role'].includes(key))),
  })), plain.obligations);
  assert.deepEqual(augmented.receipt, plain.receipt);
  assert.deepEqual(refinePlanningGoals(plain.circuit).refinements, refinePlanningGoals(augmented.circuit).refinements);
});

const preferenceInput = `
@current dialogue.current speaker=user position=1
@write syntax.clause form=imperative verb="write" complement=$one complement=$two
@one syntax.nominal head="me"
@two syntax.nominal head="letter"`;

function comparison(source = preferenceInput, options, eventOptions) {
  const input = event(source, eventOptions);
  const result = projectNativeEventRolePreferences(input.circuit, options);
  assert.equal(result.rolePreferences.length, 1);
  const [preference] = result.rolePreferences;
  return { wires: result.circuit.wires, preference, anchor: result.circuit.get(field(preference, 'anchor')) };
}

test('A3 rejects a preference anchor rebound to an unrelated current and voice', () => {
  const { wires, anchor } = comparison();
  const extras = parseSop(`
@foreign dialogue.current speaker=assistant position=11
@foreign_voice source.conversation_voice speaker=assistant addressee=user`);
  const moved = replace(wires, anchor.id, { current: ['$foreign'], voice: ['$foreign_voice'], participant: ['assistant'] });
  assert.throws(() => preserveSemanticGoals([...moved, ...extras]), /one current dialogue/u);

  const wrongVoice = replace(wires, field(anchor, 'voice'), { addressee: ['user'] });
  assert.throws(() => preserveSemanticGoals(wrongVoice), /trusted current conversation anchor/u);
});

test('A3 rejects a fabricated first-person pronoun declaration and anchor', () => {
  const { wires, anchor } = comparison();
  const nominal = replace(wires, field(anchor, 'nominal'), { head: ['"Morgan"'] });
  const declaration = replace(nominal, field(anchor, 'entry'), { surface: ['"Morgan"'] });
  const forged = replace(declaration, anchor.id, { surface: ['"Morgan"'] });
  assert.throws(() => preserveSemanticGoals(forged), /trusted current conversation anchor/u);
});

test('A3 accepts an alternate preference catalog with renamed evidence and reordered slots', () => {
  const catalog = parseSop(`
@custom.frame sem.command_frame verb="write"
@custom.requirement sem.command_role_requirement frame=$custom.frame role=theme port_kind=direct_complement`);
  const policy = parseSop(`
@custom.policy sem.event_role_preference_policy frame=$custom.frame role=theme favored_class=$custom.class disfavored_class=anchored_personal_head
@custom.class sem.event_role_preference_head_class member="zine"`);
  const { wires, preference } = comparison(preferenceInput.replace('"letter"', '"zine"'), { policy }, { catalog });
  const names = new Map(wires.map((wire, index) => [wire.id, 'caller.' + index]));
  const renamed = wires.map(wire => ({
    id: names.get(wire.id), type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).reverse().map(([slot, values]) => [
      slot, values.map(value => value.startsWith('$') ? '$' + names.get(value.slice(1)) : value).reverse(),
    ])),
  })).reverse();
  const result = preserveSemanticGoals(renamed);
  assert.deepEqual(attrValues(result.obligations[0], 'event_role_preference'), [names.get(preference.id)]);
});
