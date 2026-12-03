import assert from 'node:assert/strict';
import { attrFirst as field, readVal } from '../../../kernel/src/sop.mjs';

export const type = {
  receipt: 'lower.lowering_receipt', disposition: 'lower.refinement_disposition',
  invocation: 'lower.local_invocation', argument: 'lower.invocation_argument',
  destination: 'lower.observation_destination', signature: 'lower.native_signature', port: 'lower.native_port',
};
const slots = new Map([
  [type.receipt, ['refinement', 'turn', 'status', 'disposition']],
  [type.disposition, ['refinement', 'obligation', 'turn', 'status', 'reason', 'invocation']],
  [type.invocation, ['signature', 'refinement', 'obligation', 'step', 'turn', 'argument', 'destination']],
  [type.argument, ['port', 'step', 'text', 'reference']],
  [type.destination, ['obligation', 'step', 'turn', 'scope', 'value_demand', 'result_role']],
  [type.signature, ['method', 'operation', 'purity']],
  [type.port, ['signature', 'name', 'source_slot', 'kind']],
]);
const ports = new Map([
  ['subject', ['subject', 'string']],
  ['predicate', ['predicate', 'string']],
  ['evidence', ['evidence', 'reference']],
  ['edges', ['edge', 'reference']],
]);
const byType = (wires, wireType) => wires.filter(wire => wire.type === wireType);

function inventory(wires) {
  const entries = new Map(wires.map(wire => [wire.id, wire]));
  assert.equal(entries.size, wires.length, 'Duplicate lowering circuit address');
  return entries;
}

function values(wire, slot, expectedKind) {
  return (wire?.attrs[slot] ?? []).map(token => {
    const { kind, v } = readVal(token);
    assert.equal(kind, expectedKind, 'Unexpected value kind for ' + slot);
    return v;
  });
}

const refs = (wire, slot) => values(wire, slot, 'ref');
function ref(wire, slot) {
  const items = refs(wire, slot);
  assert.ok(items.length <= 1, 'Expected a scalar reference for ' + slot);
  return items[0];
}

function exactSet(actual, expected, what) {
  assert.equal(actual.length, new Set(actual).size, 'Duplicate ' + what);
  assert.deepEqual(new Set(actual), new Set(expected), 'Lost or invented ' + what);
}

function requireWire(index, id, expectedType, message) {
  const wire = index.get(id);
  assert.equal(wire?.type, expectedType, message);
  return wire;
}

function matchRefs(actual, expected, fields, message) {
  for (const slot of fields) assert.equal(ref(actual, slot), ref(expected, slot), message + ' ' + slot);
}

function checkInvocation(invocation, refinement, input, output, additions, used) {
  matchRefs(invocation, refinement, ['obligation', 'turn', 'step'], 'Invocation changed its A4 scope');
  const step = requireWire(input, ref(refinement, 'step'), 'plan.declarative_read_step', 'Lowered read must cite an original A4 read step');
  assert.equal(ref(invocation, 'refinement'), refinement.id);
  const signature = requireWire(output, ref(invocation, 'signature'), type.signature, 'Invocation lacks a pure local signature');
  assert.equal(field(signature, 'method'), field(refinement, 'method'));
  assert.equal(field(signature, 'purity'), 'local_projection');
  assert.equal(field(signature, 'operation'), 'project_relation_observations');

  const destination = requireWire(output, ref(invocation, 'destination'), type.destination, 'Expected one scoped destination');
  assert.equal(ref(destination, 'step'), step.id);
  matchRefs(destination, step, ['obligation', 'turn', 'scope', 'value_demand'], 'Destination does not preserve original scope');
  assert.equal(field(destination, 'result_role'), 'candidate_evidence');
  assert.equal(field(destination, 'result_role'), field(step, 'result_role'));

  const argumentsForStep = byType(additions, type.argument).filter(argument => ref(argument, 'step') === step.id);
  exactSet(refs(invocation, 'argument'), argumentsForStep.map(argument => argument.id), 'invocation argument');
  assert.equal(argumentsForStep.length, ports.size, 'Expected all four declared local arguments');
  const names = new Set();
  const declarations = [];
  for (const argument of argumentsForStep) {
    const port = requireWire(output, ref(argument, 'port'), type.port, 'Invocation argument lacks a declared port');
    declarations.push(port.id);
    assert.equal(ref(port, 'signature'), signature.id, 'Argument port belongs to another signature');
    const name = field(port, 'name');
    assert.ok(!names.has(name), 'Duplicate argument name');
    names.add(name);
    const [sourceSlot, kind] = ports.get(name) ?? [];
    assert.ok(sourceSlot && field(port, 'source_slot') === sourceSlot && field(port, 'kind') === kind, 'Declared port changed method meaning');
    if (kind === 'string') {
      assert.deepEqual(values(argument, 'text', 'string'), values(step, sourceSlot, 'string'), 'Scalar argument differs from the exact A4 subject or predicate');
      assert.equal(refs(argument, 'reference').length, 0);
    } else {
      assert.equal(values(argument, 'text', 'string').length, 0);
      exactSet(refs(argument, 'reference'), refs(step, sourceSlot), 'A4 ' + sourceSlot + ' reference');
    }
    used.add(argument.id);
    used.add(port.id);
  }
  exactSet(declarations, byType(additions, type.port).filter(port => ref(port, 'signature') === signature.id)
    .map(port => port.id), 'signature port');
  const edges = refs(step, 'edge');
  const evidence = refs(step, 'evidence').map(id => requireWire(input, id, 'sem.native_relation_evidence', 'Original A4 evidence is missing'));
  exactSet(evidence.map(wire => ref(wire, 'edge')), edges, 'observed edge join');
  for (const id of edges) {
    const edge = requireWire(input, id, 'kb.edge', 'Invocation cannot invent an observed value');
    assert.equal(field(edge, 'subject'), field(step, 'subject'), 'Observed edge subject differs from A4');
    assert.equal(field(edge, 'predicate'), field(step, 'predicate'), 'Observed edge predicate differs from A4');
  }
  for (const wire of [invocation, destination, signature]) used.add(wire.id);
  return edges.length;
}

/** Validate A5 against the original A4 facts and disposition, including exact observation joins. */
export function verifyLowering(source, result) {
  const input = inventory(source);
  const output = inventory(result.circuit.wires);
  for (const [id, wire] of input) assert.deepEqual(output.get(id), wire, 'Lowering changed an original A4 wire');
  const additions = result.circuit.wires.filter(wire => !input.has(wire.id));
  for (const wire of additions) {
    assert.ok(slots.has(wire.type), 'Lowering emitted execution, result, answer, or unrelated output');
    assert.ok(Object.keys(wire.attrs).every(slot => slots.get(wire.type).includes(slot)), 'Lowering emitted an invented field');
    for (const token of Object.values(wire.attrs).flat()) {
      const value = readVal(token);
      if (value.kind === 'ref') assert.ok(output.has(value.v), 'Lowering omitted a reference witness');
    }
  }
  for (const [key, wireType] of Object.entries({
    invocations: type.invocation, destinations: type.destination, dispositions: type.disposition,
  })) assert.deepEqual(result[key], result.circuit.byType(wireType), 'Public lowering view differs from typed circuit');

  const [receipt, ...other] = byType(additions, type.receipt);
  assert.ok(receipt && !other.length, 'Expected one lowering receipt');
  assert.deepEqual(result.receipt, receipt);
  const historical = requireWire(input, ref(receipt, 'refinement'), 'plan.refinement_receipt', 'Receipt lacks its original A4 receipt');
  assert.equal(ref(receipt, 'turn'), ref(historical, 'turn'));
  const originals = byType(source, 'plan.goal_refinement');
  exactSet(refs(historical, 'refinement'), originals.map(wire => wire.id), 'A4 refinement');
  exactSet(refs(receipt, 'disposition'), result.dispositions.map(wire => wire.id), 'lowered disposition');
  exactSet(result.dispositions.map(wire => ref(wire, 'refinement')), originals.map(wire => wire.id), 'refinement disposition');

  const used = new Set([receipt.id]);
  const pendingReasons = {};
  const statuses = new Set();
  let values = 0;
  let multivalue = 0;
  for (const disposition of result.dispositions) {
    const refinement = input.get(ref(disposition, 'refinement'));
    matchRefs(disposition, refinement, ['obligation', 'turn'], 'Disposition changed original A4 scope');
    const expected = field(refinement, 'status') === 'pending' ? 'pending'
      : field(refinement, 'method') === 'observed_relation_read' ? 'lowered' : 'unsupported_method';
    const status = field(disposition, 'status');
    assert.equal(status, expected, 'Lowering changed the eligible or pending A4 disposition');
    statuses.add(status);
    used.add(disposition.id);
    if (status === 'lowered') {
      assert.equal(field(disposition, 'reason'), undefined);
      const invocation = requireWire(output, ref(disposition, 'invocation'), type.invocation, 'Lowered read lacks its local invocation');
      const valueCount = checkInvocation(invocation, refinement, input, output, additions, used);
      values += valueCount;
      multivalue += Number(valueCount > 1);
    } else {
      assert.equal(ref(disposition, 'invocation'), undefined, 'Pending or unsupported refinement acquired an invocation');
      const reason = field(disposition, 'reason');
      assert.equal(reason, status === 'pending' ? field(refinement, 'reason') : undefined);
      if (reason) pendingReasons[reason] = (pendingReasons[reason] ?? 0) + 1;
    }
  }
  exactSet([...used], additions.map(wire => wire.id), 'owned lowering output');
  const expected = statuses.size > 1 ? 'mixed' : [...statuses][0] ?? field(historical, 'status');
  assert.equal(field(receipt, 'status'), expected);
  assert.equal(result.status, expected);
  return { originalStatus: field(historical, 'status'), status: expected, pendingReasons, values, multivalue, additions };
}
