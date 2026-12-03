import assert from 'node:assert/strict';
import { readVal } from '../../../kernel/src/sop.mjs';
import { type as lower } from '../../../lowering/eval/native-observations/oracle.mjs';

export const type = {
  receipt: 'exec.observation_execution_receipt',
  disposition: 'exec.observation_execution_disposition',
  value: 'exec.observed_relation_value',
};

function uniqueIndex(wires) {
  const index = new Map(wires.map(wire => [wire.id, wire]));
  assert.equal(index.size, wires.length, 'Duplicate circuit address');
  return index;
}

const sameSet = (actual, expected, label) => {
  assert.equal(actual.length, new Set(actual).size, 'Duplicate ' + label);
  assert.deepEqual(new Set(actual), new Set(expected), 'Changed ' + label);
};

function values(wire, key, kind) {
  return (wire.attrs[key] ?? []).map(token => {
    const value = readVal(token);
    assert.equal(value.kind, kind, 'Invalid ' + key + ' kind');
    return value.v;
  });
}
const refs = (wire, key) => values(wire, key, 'ref');

function scalar(wire, key, kind) {
  const entries = values(wire, key, kind);
  assert.equal(entries.length, 1, 'Expected single ' + key);
  return entries[0];
}
const ref = (wire, key) => scalar(wire, key, 'ref');
const atom = (wire, key) => scalar(wire, key, 'atom');

function requireWire(index, id, expected) {
  const wire = index.get(id);
  assert.equal(wire?.type, expected, 'Missing ' + expected + ' witness ' + id);
  return wire;
}

function keys(wire, fields) {
  sameSet(Object.keys(wire.attrs), fields, 'fields of ' + wire.type);
}
function preserveRefs(actual, expected, fields) {
  for (const field of fields) assert.equal(ref(actual, field), ref(expected, field), 'Changed scope ' + field);
}

function expectations(index, handoff) {
  const state = atom(handoff, 'status');
  if (state === 'pending') return ['pending', atom(handoff, 'reason')];
  if (state === 'unsupported_method') return ['unsupported', 'unsupported_method'];
  assert.equal(state, 'lowered', 'Unexpected A5 disposition');
  const invocation = requireWire(index, ref(handoff, 'invocation'), lower.invocation);
  const signature = requireWire(index, ref(invocation, 'signature'), lower.signature);
  if (atom(signature, 'operation') !== 'project_relation_observations'
      || atom(signature, 'method') !== 'observed_relation_read') return ['unsupported', 'unsupported_operation', invocation.id];
  const present = new Set();
  for (const id of refs(invocation, 'argument')) {
    const arg = requireWire(index, id, lower.argument);
    const port = requireWire(index, ref(arg, 'port'), lower.port);
    const slot = atom(port, 'kind') === 'string' ? 'text' : 'reference';
    if (arg.attrs[slot]?.length) present.add(atom(port, 'name'));
  }
  return ['subject', 'predicate', 'evidence', 'edges'].every(port => present.has(port))
    ? ['projected', undefined, invocation.id] : ['incomplete', 'incomplete_invocation', invocation.id];
}

function verifyValues(input, output, disposition, handoff, used) {
  const invocation = requireWire(input, ref(handoff, 'invocation'), lower.invocation);
  assert.equal(ref(disposition, 'invocation'), invocation.id);
  preserveRefs(invocation, handoff, ['turn', 'obligation']);
  const destination = requireWire(input, ref(invocation, 'destination'), lower.destination);
  preserveRefs(destination, invocation, ['turn', 'obligation', 'step']);
  assert.equal(atom(destination, 'result_role'), 'candidate_evidence');
  const argumentsByPort = new Map(refs(invocation, 'argument').map(id => {
    const argument = requireWire(input, id, lower.argument);
    const port = requireWire(input, ref(argument, 'port'), lower.port);
    return [atom(port, 'name'), argument];
  }));
  const edges = refs(argumentsByPort.get('edges'), 'reference');
  const proofByEdge = new Map(edges.map(id => [id, []]));
  for (const id of refs(argumentsByPort.get('evidence'), 'reference')) {
    const proof = requireWire(input, id, 'sem.native_relation_evidence');
    const witnessed = proofByEdge.get(ref(proof, 'edge'));
    assert.ok(witnessed, 'Evidence references an edge outside its invocation');
    witnessed.push(id);
  }
  const outputs = refs(disposition, 'result').map(id => requireWire(output, id, type.value));
  sameSet(outputs.map(value => ref(value, 'edge')), edges, 'invocation edge inventory');

  for (const value of outputs) {
    assert.ok(!used.has(value.id), 'A result cannot belong to multiple dispositions');
    used.add(value.id);
    keys(value, ['invocation', 'destination', 'obligation', 'turn', 'edge', 'evidence',
      'subject', 'predicate', 'object', 'source', 'source_id', 'result_role']);
    assert.equal(ref(value, 'invocation'), invocation.id, 'Changed invocation');
    assert.equal(ref(value, 'destination'), destination.id, 'Changed destination');
    preserveRefs(value, destination, ['turn', 'obligation']);
    const edge = requireWire(input, ref(value, 'edge'), 'kb.edge');
    for (const key of ['subject', 'predicate', 'object', 'source_id']) {
      assert.equal(scalar(value, key, 'string'), scalar(edge, key, 'string'), 'Changed captured edge ' + key);
    }
    for (const key of ['subject', 'predicate']) {
      assert.equal(scalar(value, key, 'string'), scalar(argumentsByPort.get(key), 'text', 'string'),
        'Changed invocation ' + key);
    }
    assert.equal(atom(value, 'source'), atom(edge, 'source'));
    assert.equal(atom(value, 'result_role'), 'candidate_evidence');
    sameSet(refs(value, 'evidence'), proofByEdge.get(edge.id), 'edge-specific proof');
  }
  return edges.length;
}

export function verifyExecution(source, result) {
  const input = uniqueIndex(source);
  const output = uniqueIndex(result.circuit.wires);
  const additions = result.circuit.wires.filter(wire => !input.has(wire.id));
  for (const wire of source) assert.deepEqual(output.get(wire.id), wire, 'Changed original A5 input');
  for (const wire of additions)
    assert.ok(Object.values(type).includes(wire.type), 'Invented action, answer, or unrelated wire');
  for (const [key, wireType] of [['results', type.value], ['dispositions', type.disposition]])
    assert.deepEqual(result[key], additions.filter(wire => wire.type === wireType), 'Changed public ' + key + ' view');

  const [receipt, ...extras] = additions.filter(wire => wire.type === type.receipt);
  assert.ok(receipt && !extras.length, 'Expected one execution receipt');
  assert.deepEqual(result.receipt, receipt);
  const original = requireWire(input, ref(receipt, 'lowering'), lower.receipt);
  preserveRefs(receipt, original, ['turn']);
  const handoffs = refs(original, 'disposition');
  keys(receipt, ['lowering', 'turn', 'status', ...(handoffs.length ? ['disposition'] : [])]);
  sameSet(refs(receipt, 'disposition'), result.dispositions.map(wire => wire.id), 'receipt disposition inventory');
  sameSet(result.dispositions.map(wire => ref(wire, 'lowering')), handoffs, 'A5 disposition ownership');
  const used = new Set([receipt.id]);
  const statuses = new Set();
  let projected = 0;
  let multi = 0;
  let valueCount = 0;
  for (const disposition of result.dispositions) {
    const handoff = requireWire(input, ref(disposition, 'lowering'), lower.disposition);
    preserveRefs(disposition, handoff, ['obligation', 'turn']);
    const [expected, reason, invocation] = expectations(input, handoff);
    assert.equal(atom(disposition, 'status'), expected, 'Changed A5 disposition');
    statuses.add(expected);
    used.add(disposition.id);
    const base = ['lowering', 'obligation', 'turn', 'status'];
    if (expected === 'projected') {
      keys(disposition, [...base, 'invocation', 'result']);
      const count = verifyValues(input, output, disposition, handoff, used);
      assert.ok(count > 0);
      valueCount += count;
      multi += Number(count > 1);
      projected++;
    } else {
      keys(disposition, [...base, 'reason', ...(invocation ? ['invocation'] : [])]);
      if (invocation) assert.equal(ref(disposition, 'invocation'), invocation);
      assert.equal(atom(disposition, 'reason'), reason);
    }
  }
  const expected = statuses.size > 1 ? 'mixed' : [...statuses][0] ?? atom(original, 'status');
  assert.equal(atom(receipt, 'status'), expected);
  assert.equal(result.status, expected);
  sameSet([...used], additions.map(wire => wire.id), 'owned execution additions');
  return { status: expected, projected, multi, valueCount, additions };
}
