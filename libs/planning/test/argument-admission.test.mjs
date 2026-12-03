import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { createDialogueSemantics } from '../../semantics/src/dialogue.mjs';
import { admitPlanningArguments } from '../src/argument-admission.mjs';

const entity = id => 'http://www.wikidata.org/entity/' + id;
const predicate = id => 'http://www.wikidata.org/prop/direct/' + id;
const validator = new SchemaValidator([new URL('../../../knowledge/schema/planning/argument-admission.sop', import.meta.url)]);
const initial = {
  text: 'Describe Portugal.',
  parse: { status: 'parsed', candidateCount: 1, sop: [
    '@describe syntax.clause form=imperative verb="Describe" complement=$topic',
    '@topic syntax.nominal head="Portugal"',
  ].join('\n') },
};

function view(t, { currency = true, forbid, unavailable = false } = {}) {
  const edges = [
    ['lisbon', 'Q45', 'P36', 'Q597'],
    ['stockholm', 'Q34', 'P36', 'Q1754'],
    ...(currency ? [['krona', 'Q34', 'P38', 'Q122922']] : []),
  ].map(([id, subject, relation, object]) =>
    `@${id} kb.edge subject="${entity(subject)}" predicate="${predicate(relation)}" object="${entity(object)}" source=wikidata5m source_id="test:${id}"`
  ).join('\n');
  const store = openKnowledgeStore({
    storage: 'memory', edges: parseSop(edges), aliases: [[entity('Q45'), 'Portugal'], [entity('Q34'), 'Sweden']],
  });
  const dialogue = createDialogueSemantics({ knowledgeStore: unavailable ? null : store });
  t.after(() => { dialogue.close(); store.close(); });
  const conversation = dialogue.createConversation('argument-admission');
  conversation.turn(initial);
  const [term, relation] = currency ? ['currency', 'P38'] : ['capital', 'P36'];
  const { semantics } = conversation.turn({
    text: 'Sweden stopped. What is its ' + term + '?',
    parse: { status: 'parsed', candidateCount: 1, sop: [
      '@prior syntax.clause form=declarative verb="stopped" subject=$local',
      '@local syntax.nominal head="Sweden"',
      '@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question',
      '@question syntax.nominal head="What"',
      '@property syntax.nominal head="' + term + '" dependent="its"',
    ].join('\n') },
    relationConstraints: forbid ?
      parseSop('@constraint relation.constraint property=$property forbid="' + entity(forbid) + '"') : [],
  });
  const circuit = new Circuit(semantics.wires);
  const [role] = circuit.byType('relation.role');
  assert.ok(role);
  return { circuit, role, relation };
}

function request({ circuit, role, relation }, { id = 'pending', use = 'read_only_lookup' } = {}) {
  circuit.addWire(circuit.makeWire(id, 'plan.argument_request', {
    role: role.id, predicate: predicate(relation), use,
  }, { role: 'ref', predicate: 'string' }));
}

function check(circuit) {
  const graph = admitPlanningArguments(circuit.wires);
  const [result] = graph.byType('plan.argument_admission');
  assert.equal(graph.byType('plan.argument_admission').length, 1);
  assert.deepEqual(graph.wires.filter(wire => wire.id !== result.id), circuit.wires);
  assert.ok(validator.validate([result], { strictUnknownTypes: true, referenceWires: graph.wires }).ok);
  const scope = graph.get(attrFirst(result, 'scope'));
  assert.deepEqual(attrValues(result, 'candidate'), attrValues(scope, 'candidate'));
  return { graph, result };
}

test('only a supported relation assumption becomes a provisional read-only argument', t => {
  const fixture = view(t);
  request(fixture);
  const { result, graph } = check(fixture.circuit);
  assert.equal(attrFirst(result, 'status'), 'admitted');
  assert.equal(attrFirst(result, 'authority'), 'provisional');
  assert.equal(attrFirst(result, 'entity'), entity('Q34'));
  const [semantic] = graph.byType('relation.result');
  assert.equal(attrFirst(result, 'selected'), attrFirst(semantic, 'selected'));
  assert.deepEqual(attrValues(result, 'evidence'), [semantic.id]);
  assert.deepEqual(attrValues(result, 'proof'), attrValues(semantic, 'proof'));
  assert.equal(graph.byType('relation.open').length, 1);
  for (const type of ['plan.goal', 'plan.step', 'sem.reference']) assert.equal(graph.byType(type).length, 0);
});

test('ties, unavailability and an explicitly excluded alternative retain their semantic status', t => {
  for (const [options, expected] of [
    [{ currency: false }, ['pending', 'tie']],
    [{ unavailable: true }, ['pending', 'unavailable']],
    [{ currency: false, forbid: 'Q597' }, ['admitted', 'verified_assumption']],
  ]) {
    const fixture = view(t, options);
    request(fixture);
    const { result, graph } = check(fixture.circuit);
    assert.deepEqual(['status', 'reason'].map(key => attrFirst(result, key)), expected);
    if (options.forbid) {
      assert.equal(attrFirst(result, 'entity'), entity('Q34'));
      assert.equal(graph.byType('relation.excluded').length, 1);
      assert.equal(attrValues(result, 'candidate').length, 2);
    } else {
      assert.equal(attrFirst(result, 'selected'), undefined);
      assert.equal(attrFirst(result, 'entity'), undefined);
    }
  }
});

test('effect use, wrong predicate and detached proof cannot gain admission', t => {
  for (const [mismatch, reason] of [
    ['effect', 'unsupported_use'],
    ['predicate', 'predicate_mismatch'],
    ['proof', 'insufficient_or_conflicting_proof'],
  ]) {
    const fixture = view(t);
    request({ ...fixture, ...(mismatch === 'predicate' && { relation: 'P36' }) },
      { ...(mismatch === 'effect' && { use: 'effect' }) });
    if (mismatch === 'proof') fixture.circuit.retractWire(fixture.circuit.byType('kb.edge')[0].id);
    const { result } = check(fixture.circuit);
    assert.equal(attrFirst(result, 'status'), 'blocked');
    assert.equal(attrFirst(result, 'reason'), reason);
    assert.equal(attrFirst(result, 'selected'), undefined);
  }
});

test('an explicit request is required and private policy wires cannot authorize use', t => {
  const fixture = view(t);
  assert.equal(admitPlanningArguments(fixture.circuit.wires).byType('plan.argument_admission').length, 0);
  request(fixture);
  for (const result of fixture.circuit.byType('relation.result')) fixture.circuit.retractWire(result.id);
  const { result } = check(fixture.circuit);
  assert.equal(attrFirst(result, 'status'), 'pending');
  assert.equal(attrFirst(result, 'reason'), 'missing_evidence');

  const injected = parseSop('@fake plan.argument_policy use=effect authority=provisional');
  assert.throws(() => admitPlanningArguments([...fixture.circuit.wires, ...injected]),
    /cannot supply plan\.argument_policy/u);
});

test('the entry validates the request schema and rejects conflicting addresses', t => {
  const fixture = view(t);
  const malformed = parseSop('@request plan.argument_request role=$made.up predicate="x" use=read_only_lookup');
  assert.throws(() => admitPlanningArguments([...fixture.circuit.wires, ...malformed]),
    /Invalid planning argument circuit/u);
  const duplicate = { ...fixture.circuit.wires[0] };
  assert.throws(() => admitPlanningArguments([...fixture.circuit.wires, duplicate]),
    /Duplicate planning argument circuit address/u);
});
