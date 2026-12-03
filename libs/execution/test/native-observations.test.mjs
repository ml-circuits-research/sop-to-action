import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { interpretSemanticGoals, projectNativeRelationEvidence } from '../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../planning/src/index.mjs';
import { lowerNativeRefinement } from '../../lowering/src/index.mjs';
import { executeNativeObservations } from '../src/index.mjs';

const entity = 'http://www.wikidata.org/entity/';
const predicate = 'http://www.wikidata.org/prop/direct/P36';
const query = (id, owner) => `
@${id} syntax.clause form=interrogative verb="is" subject=$${id}.property complement=$${id}.what
@${id}.what syntax.nominal head="What"
@${id}.property syntax.nominal head="capital"
@${id}.owner syntax.nominal head="${owner}"
@${id}.edge syntax.relation from=$${id}.property to=$${id}.owner marker="of"`;
const handoff = a2 => lowerNativeRefinement(refinePlanningGoals(preserveSemanticGoals(a2.circuit).circuit).circuit);

function captured(source, options) {
  const { makeWire } = new Circuit();
  const edge = (id, subject, object) => makeWire(id, 'kb.edge', {
    subject: entity + subject, predicate, object: entity + object,
    source: 'wikidata5m', source_id: 'capture:' + id,
  }, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' });
  const store = openKnowledgeStore({
    storage: 'memory',
    aliases: [[entity + 'A', 'Country Alpha'], [entity + 'B', 'Country Beta']],
    edges: [edge('captured.a1', 'A', 'A1'), edge('captured.a2', 'A', 'A2'), edge('captured.b1', 'B', 'B1')],
  });
  try {
    return handoff(projectNativeRelationEvidence(parseSop(source), { knowledgeStore: store, ...options }));
  } finally {
    store.close();
  }
}

const plain = source => handoff(interpretSemanticGoals(parseSop(source)));
const amend = (wires, id, attrs) => wires.map(wire =>
  wire.id === id ? { ...wire, attrs: { ...wire.attrs, ...attrs } } : wire);

function argument(circuit, invocation, name) {
  return attrValues(invocation, 'argument').map(id => circuit.get(id))
    .find(wire => field(circuit.get(field(wire, 'port')), 'name') === name);
}

test('projects every captured edge and its exact evidence to the original destination without a live store', () => {
  const a5 = captured(query('lookup', 'Country Alpha'));
  const a6 = executeNativeObservations(a5.circuit);
  assert.equal(a6.status, 'projected');
  assert.equal(a6.results.length, 2);
  assert.deepEqual(a6.circuit.wires.slice(0, a5.circuit.wires.length), a5.circuit.wires);
  const [invocation] = a5.invocations;
  assert.equal(field(a6.dispositions[0], 'invocation'), invocation.id);
  assert.equal(field(a6.dispositions[0], 'lowering'), a5.dispositions[0].id);
  assert.equal(attrValues(a6.dispositions[0], 'result').length, 2);
  for (const observed of a6.results) {
    const edge = a6.circuit.get(field(observed, 'edge'));
    for (const slot of ['subject', 'predicate', 'object', 'source', 'source_id']) assert.equal(field(observed, slot), field(edge, slot));
    assert.equal(field(observed, 'destination'), field(invocation, 'destination'));
    assert.equal(field(observed, 'obligation'), field(invocation, 'obligation'));
    assert.equal(field(observed, 'invocation'), invocation.id);
    for (const id of attrValues(observed, 'evidence')) assert.equal(field(a6.circuit.get(id), 'edge'), edge.id);
    assert.equal(field(observed, 'result_role'), 'candidate_evidence');
  }
  assert.deepEqual(a6.results.map(wire => field(wire, 'object')).sort(), [entity + 'A1', entity + 'A2']);
});

test('keeps pending and mixed dispositions and the original blocker instead of selecting an answer', () => {
  const a5 = captured(query('lookup', 'Country Alpha') + '\n@act syntax.clause form=imperative verb="pause"');
  const a6 = executeNativeObservations(a5.circuit);
  assert.equal(a6.status, 'mixed');
  assert.deepEqual(a6.dispositions.map(wire => field(wire, 'status')).sort(), ['pending', 'projected']);
  const pending = a6.dispositions.find(wire => field(wire, 'status') === 'pending');
  assert.equal(field(pending, 'reason'), 'method_missing');
  assert.equal(field(pending, 'obligation'), field(a6.circuit.get(field(pending, 'lowering')), 'obligation'));
  assert.deepEqual(attrValues(pending, 'result'), []);
  assert.equal(field(pending, 'invocation'), undefined);
});

test('distinguishes missing upstream syntax, unlicensed goals, incomplete bindings and unknown operations', () => {
  for (const [source, status] of [['', 'missing_syntax'], ['@clause syntax.clause form=declarative verb="occurred"', 'no_licensed_goal']]) {
    const result = executeNativeObservations(plain(source).circuit);
    assert.equal(result.status, status);
    assert.deepEqual(result.dispositions, []);
    assert.deepEqual(result.results, []);
  }

  const a5 = captured(query('lookup', 'Country Alpha'));
  const [invocation] = a5.invocations;
  const edges = argument(a5.circuit, invocation, 'edges');
  const incomplete = amend(a5.circuit.wires.filter(wire => wire.id !== edges.id), invocation.id, {
    argument: invocation.attrs.argument.filter(ref => ref !== '$' + edges.id),
  });
  const skipped = executeNativeObservations(incomplete);
  assert.equal(skipped.status, 'incomplete');
  assert.equal(field(skipped.dispositions[0], 'reason'), 'incomplete_invocation');
  assert.deepEqual(skipped.results, []);
  const emptyBinding = a5.circuit.wires.map(wire => wire.id === edges.id
    ? { ...wire, attrs: { port: wire.attrs.port, step: wire.attrs.step } } : wire);
  assert.equal(executeNativeObservations(emptyBinding).status, 'incomplete');

  const signature = a5.circuit.get(field(invocation, 'signature'));
  const unknown = amend(a5.circuit.wires, signature.id, { operation: ['unknown_local_projection'] });
  const unsupported = executeNativeObservations(unknown);
  assert.equal(unsupported.status, 'unsupported');
  assert.equal(field(unsupported.dispositions[0], 'reason'), 'unsupported_operation');
  assert.deepEqual(unsupported.results, []);

  const [disposition] = a5.dispositions;
  const withoutInvocation = a5.circuit.wires.filter(wire => !wire.type.startsWith('lower.')
    || wire.id === disposition.id || wire.id === a5.receipt.id).map(wire => {
    if (wire.id === disposition.id) {
      const { invocation, ...attrs } = wire.attrs;
      return { ...wire, attrs: { ...attrs, status: ['unsupported_method'] } };
    }
    if (wire.id === a5.receipt.id) return { ...wire, attrs: { ...wire.attrs, status: ['unsupported_method'] } };
    return wire;
  });
  const missingMethod = executeNativeObservations(withoutInvocation);
  assert.equal(missingMethod.status, 'unsupported');
  assert.equal(field(missingMethod.dispositions[0], 'reason'), 'unsupported_method');
  assert.deepEqual(missingMethod.results, []);
});

test('rejects cross-owner destinations, substitutions and forged registered port mappings', () => {
  const a5 = captured(query('left', 'Country Alpha') + '\n' + query('right', 'Country Beta'));
  const [left, right] = a5.invocations;
  const wires = a5.circuit.wires;
  assert.throws(() => executeNativeObservations(amend(wires, left.id, { destination: right.attrs.destination })),
    /destination.*inventory mismatch/u);
  const destination = a5.circuit.get(field(left, 'destination'));
  const other = a5.circuit.get(field(right, 'destination'));
  assert.throws(() => executeNativeObservations(amend(wires, destination.id, { scope: other.attrs.scope })),
    /destination changes the original observation scope/u);
  const argument1 = argument(a5.circuit, left, 'edges');
  const argument2 = argument(a5.circuit, right, 'edges');
  assert.throws(() => executeNativeObservations(amend(wires, argument1.id, { reference: argument2.attrs.reference })),
    /changes its captured source values/u);
  const port = a5.circuit.get(field(argument1, 'port'));
  assert.throws(() => executeNativeObservations(amend(wires, port.id, { name: ['different_edges'] })),
    /changed port declaration/u);
  const leftSubject = argument(a5.circuit, left, 'subject');
  const rightSubject = argument(a5.circuit, right, 'subject');
  assert.throws(() => executeNativeObservations(amend(wires, leftSubject.id, { text: rightSubject.attrs.text })),
    /changes its captured source value/u);
});

test('renamed and reordered A5 wires project the same captured values without modifying input', () => {
  const a5 = captured(query('lookup', 'Country Alpha'));
  const names = new Map(a5.circuit.wires.filter(wire => wire.type.startsWith('lower.'))
    .map((wire, index) => [wire.id, wire.type === 'lower.local_invocation' ? 'observation.local_projection' : 'caller.a5.' + index]));
  const renamed = a5.circuit.wires.map(wire => ({
    id: names.get(wire.id) ?? wire.id, type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).reverse().map(([slot, tokens]) => [slot, tokens.map(token =>
      token.startsWith('$') && names.has(token.slice(1)) ? '$' + names.get(token.slice(1)) : token).reverse()])),
  })).reverse();
  const untouched = structuredClone(renamed);
  const result = executeNativeObservations(renamed);
  assert.equal(result.status, 'projected');
  assert.deepEqual(result.results.map(wire => field(wire, 'object')).sort(), [entity + 'A1', entity + 'A2']);
  assert.ok(result.results.every(wire => field(wire, 'invocation') === 'observation.local_projection'));
  assert.deepEqual(result.circuit.wires.slice(0, renamed.length), renamed);
  assert.deepEqual(renamed, untouched);
});

test('one projected result per edge retains all captured proofs for that edge', () => {
  const previous = parseSop(`@mention syntax.clause form=declarative verb="appeared" subject=$country
@country syntax.nominal head="Country Alpha"`);
  const a5 = captured(query('lookup', 'it') + '\n@current dialogue.current speaker=user position=3', {
    priorFrames: [
      { id: 'history.1', position: 1, speaker: 'user', syntax: previous },
      { id: 'history.2', position: 2, speaker: 'assistant', syntax: previous },
    ],
  });
  const [invocation] = a5.invocations;
  assert.equal(attrValues(argument(a5.circuit, invocation, 'evidence'), 'reference').length, 4);
  const result = executeNativeObservations(a5.circuit);
  assert.equal(result.results.length, 2);
  for (const wire of result.results) {
    assert.equal(attrValues(wire, 'evidence').length, 2);
    assert.ok(attrValues(wire, 'evidence').every(id =>
      field(result.circuit.get(id), 'edge') === field(wire, 'edge')));
  }
});
