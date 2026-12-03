import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';

const interpret = source => interpretSemanticGoals(parseSop(source));
const describe = demand => ['clause', 'kind', 'port', 'owner', 'site', 'scope'].map(key => field(demand, key));

test('governed question words expose reusable variable kinds, grammar ports and scoped lexeme evidence', () => {
  const text = `
@event syntax.clause form=interrogative verb="started" modifier="When" modifier="where"
@chooser syntax.clause form=interrogative verb="chose" subject=$who complement=$which
@who syntax.nominal head="WhO"
@which syntax.nominal dependent="Which" head="route"
@check syntax.clause form=interrogative verb="recorded" complement=$time
@time syntax.nominal dependent="What" head="date"
@carrier syntax.clause form=interrogative verb="held" complement=$possessor
@possessor syntax.nominal dependent="Whose" head="ticket"
`;
  const result = interpret(text);
  assert.equal(result.roots.length, 4);
  assert.deepEqual(result.informationDemands.map(describe).sort(), [
    ['event', 'place', 'modifier', 'event', 'modifier', 'matrix'],
    ['event', 'time', 'modifier', 'event', 'modifier', 'matrix'],
    ['chooser', 'person', 'subject', 'who', 'head', 'matrix'],
    ['chooser', 'selection', 'complement', 'which', 'dependent', 'matrix'],
    ['check', 'time', 'complement', 'time', 'dependent', 'matrix'],
    ['carrier', 'possessor', 'complement', 'possessor', 'dependent', 'matrix'],
  ].sort());
  for (const demand of result.informationDemands) {
    const owner = result.roots.findIndex(root => root.id === field(demand, 'goal'));
    const slice = result.goalCircuits[owner];
    assert.ok(slice.get(demand.id));
    assert.ok(result.goalCircuits.every((other, index) => index === owner || !other.get(demand.id)));
    assert.equal(slice.get(field(demand, 'lexeme')).type, 'lex.information_form');
    assert.equal(field(demand, 'status'), 'candidate');
  }
  assert.deepEqual(interpretSemanticGoals(result.circuit).circuit.wires, result.circuit.wires);
  assert.deepEqual(interpretSemanticGoals(parseSop(text).reverse()).informationDemands, result.informationDemands);
});

test('adjacent native dependents and modifiers supply quantity or degree without forcing a truth demand', () => {
  const result = interpret(`
@count syntax.clause form=interrogative auxiliary="do" verb="have" complement=$copies
@copies syntax.nominal dependent="HOW" dependent="many" head="copies"
@extent syntax.clause form=interrogative verb="is" modifier="How" modifier="far"
@reason syntax.clause form=interrogative verb="left" modifier="why"
@manner syntax.clause form=interrogative auxiliary="could" verb="help" modifier="how"
@modal syntax.clause form=interrogative auxiliary="could" verb="send" subject=$you
@you syntax.nominal head="you"
`);
  assert.deepEqual(result.informationDemands.map(describe).sort(), [
    ['count', 'quantity', 'complement', 'copies', 'dependent', 'matrix'],
    ['extent', 'degree', 'modifier', 'extent', 'modifier', 'matrix'],
    ['reason', 'reason', 'modifier', 'reason', 'modifier', 'matrix'],
    ['manner', 'manner', 'modifier', 'manner', 'modifier', 'matrix'],
  ].sort());
  assert.equal(result.roots.length, 5);
  const modal = result.roots.find(wire => field(wire, 'clause') === 'modal');
  assert.equal(field(result.circuit.get(field(modal, 'candidate')), 'illocution'), 'unknown');
});

test('a native question argument owned by a relation keeps the most specific structural port', () => {
  const result = interpret(`
@origin syntax.clause form=interrogative verb="travelled" complement=$place
@place syntax.nominal head="Where"
@route syntax.relation from=$origin to=$place marker="from"
@count syntax.clause form=interrogative verb="remain"
@parts syntax.nominal dependent="how" dependent="many" head="parts"
@unmarked syntax.relation from=$count to=$parts
`);
  assert.deepEqual(result.informationDemands.map(describe).sort(), [
    ['origin', 'place', 'oblique', 'place', 'head', 'matrix'],
    ['count', 'quantity', 'oblique', 'parts', 'dependent', 'matrix'],
  ].sort());
  assert.deepEqual(result.informationDemands.map(wire => field(wire, 'relation')).sort(), ['route', 'unmarked']);
});

test('nested interrogatives are scoped separately and cannot migrate to a sibling root', () => {
  const result = interpret(`
@tell syntax.clause form=imperative verb="tell"
@outer syntax.relation from=$tell to=$frame marker="about"
@frame syntax.clause form=declarative verb="asked"
@edge syntax.relation from=$frame to=$arrival marker="about"
@arrival syntax.clause form=interrogative verb="arrived" modifier="When"
@leave syntax.clause form=interrogative verb="left" modifier="Where"
@unowned syntax.clause form=declarative verb="went" modifier="how"
`);
  assert.deepEqual(result.informationDemands.map(describe).sort(), [
    ['arrival', 'time', 'modifier', 'arrival', 'modifier', 'nested'],
    ['leave', 'place', 'modifier', 'leave', 'modifier', 'matrix'],
  ].sort());
  const nested = result.informationDemands.find(wire => field(wire, 'scope') === 'nested');
  assert.equal(field(nested, 'scope_relation'), 'edge');
  assert.equal(field(result.circuit.get(field(nested, 'goal')), 'clause'), 'tell');
  const slice = result.goalCircuits[result.roots.findIndex(wire => wire.id === field(nested, 'goal'))];
  assert.ok(slice.get('outer'));
  assert.ok(!slice.get('leave'));
});

test('ambiguous, shared, quoted-like and non-governed forms do not supply a variable', () => {
  const result = interpret(`
@query syntax.clause form=interrogative auxiliary="can" verb="move" subject=$title complement=$set
@title syntax.nominal head="Who" dependent="Doctor"
@set syntax.coordination conjunct=$whose conjunct=$one conjunction="or"
@whose syntax.nominal head="whose"
@one syntax.nominal head="one"
@ambiguous syntax.relation from=$query to=$location marker="for" attachment=ambiguous
@location syntax.nominal head="where"
@relative syntax.relation from=$query to=$rel marker="when"
@rel syntax.clause form=declarative verb="saw" modifier="why"
@shared syntax.nominal head="what"
@a syntax.clause form=interrogative verb="wrote" complement=$shared
@b syntax.clause form=declarative verb="mentioned" subject=$shared
@wrote syntax.clause form=declarative verb="wrote" modifier="how"
@bare syntax.nominal head="which"
@coordinated syntax.clause form=interrogative verb="arrived" modifier="when"
@joint syntax.coordination conjunct=$coordinated conjunct=$wrote conjunction="and"
`);
  assert.deepEqual(result.roots.map(root => field(root, 'clause')).filter(Boolean).sort(), ['a', 'query']);
  assert.deepEqual(result.roots.map(root => field(root, 'coordination')).filter(Boolean), ['joint']);
  assert.deepEqual(result.informationDemands, []);
});

test('native addresses cannot impersonate a lexeme or replay a changed question interpretation', () => {
  const result = interpret(`
@information.who turn.syntax_input
@q syntax.clause form=interrogative verb="arrived" subject=$variable
@variable syntax.nominal head="who"
`);
  const [demand] = result.informationDemands;
  assert.notEqual(field(demand, 'lexeme'), 'information.who');
  assert.equal(result.circuit.get(field(demand, 'lexeme')).type, 'lex.information_form');
  const forged = structuredClone(result.circuit.wires);
  forged.find(wire => wire.id === demand.id).attrs.kind = ['time'];
  assert.throws(() => interpretSemanticGoals(forged), /conflicting syntax-only goal projection/u);
});
