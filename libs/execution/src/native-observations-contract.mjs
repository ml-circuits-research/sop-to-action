import { Circuit } from '../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues } from '../../kernel/src/sop.mjs';
import { admitNativeLowering } from '../../lowering/src/native-lowering-contract.mjs';
import { dataArray, dataValue } from '../../semantics/src/syntax-goals.mjs';
import { checkObservationPorts, observationInvocationState } from './native-observation-policy.mjs';

const schema = new SchemaValidator([new URL('../../../knowledge/schema/execution/native-observations.sop', import.meta.url)]);
const receiptType = 'exec.observation_execution_receipt';
const dispositionType = 'exec.observation_execution_disposition';
const resultType = 'exec.observed_relation_value';
const types = new Set([receiptType, dispositionType, resultType]);
const ids = wires => new Set(wires.map(wire => wire.id));
const own = (record, key) => dataValue(record && Object.getOwnPropertyDescriptor(record, key));

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid A6 handoff: ' + message);
}

function exact(list, expected) {
  return list.length === expected.size && new Set(list).size === expected.size && list.every(id => expected.has(id));
}

function snapshot(wire, type) {
  const descriptors = Object.getOwnPropertyDescriptors(wire);
  check(Reflect.ownKeys(descriptors).every(key => ['id', 'type', 'attrs'].includes(key)), 'unexpected execution wire field');
  const id = dataValue(descriptors.id);
  const attrs = dataValue(descriptors.attrs);
  check(typeof id === 'string' && id && attrs && typeof attrs === 'object' && !Array.isArray(attrs), 'invalid execution wire');
  const fields = Object.getOwnPropertyDescriptors(attrs);
  return { id, type, attrs: Object.fromEntries(Reflect.ownKeys(fields).map(key => {
    check(typeof key === 'string' && schema.declaresSlot(type, key), 'unexpected attribute on ' + type);
    const values = dataArray(dataValue(fields[key]));
    check(values.length && values.every(token => typeof token === 'string' && token), 'invalid execution wire values');
    return [key, values];
  })) };
}

/** Validate recorded A6 results using their admitted A5 handoff and captured source. */
export function admitNativeObservations(source) {
  const wires = dataArray(Array.isArray(source) ? source : own(source, 'wires'));
  const prior = [];
  const captured = [];
  for (const wire of wires) {
    const type = own(wire, 'type');
    if (types.has(type)) captured.push(snapshot(wire, type));
    else prior.push(wire);
  }
  const lowering = admitNativeLowering(prior);
  checkObservationPorts(lowering);
  const indexed = new Map([...lowering.circuit.wires, ...captured].map(wire => [wire.id, wire]));
  check(indexed.size === wires.length, 'duplicate wire address');
  const validation = schema.validate(captured, { strictUnknownTypes: true, referenceWires: lowering.circuit.wires });
  check(validation.ok, validation.violations[0]?.kind);
  const circuit = new Circuit(wires.map(wire => indexed.get(own(wire, 'id'))));
  const receipts = circuit.byType(receiptType);
  check(receipts.length === 1, 'expected one observation execution receipt');
  const [receipt] = receipts;
  const dispositions = circuit.byType(dispositionType);
  const results = circuit.byType(resultType);
  const turn = field(lowering.receipt, 'turn');
  check(field(receipt, 'lowering') === lowering.receipt.id && field(receipt, 'turn') === turn
    && exact(attrValues(receipt, 'disposition'), ids(dispositions))
    && exact(dispositions.map(wire => field(wire, 'lowering')), ids(lowering.dispositions))
    && exact(dispositions.flatMap(wire => attrValues(wire, 'result')), ids(results)),
  'receipt does not cover its own disposition and result inventory');
  for (const wire of dispositions) checkDisposition(circuit, wire, turn);
  const statuses = new Set(dispositions.map(wire => field(wire, 'status')));
  const status = !statuses.size ? lowering.status : statuses.size === 1 ? [...statuses][0] : 'mixed';
  check(field(receipt, 'status') === status, 'observation execution receipt status disagrees with its dispositions');
  return { circuit, receipt, dispositions, results, status };
}

function checkDisposition(circuit, disposition, turn) {
  const lowering = circuit.get(field(disposition, 'lowering'));
  const obligation = field(lowering, 'obligation');
  const invocation = circuit.get(field(disposition, 'invocation'));
  check(field(disposition, 'obligation') === obligation && field(disposition, 'turn') === turn
    && field(lowering, 'turn') === turn && field(disposition, 'invocation') === field(lowering, 'invocation'),
  'execution disposition changes its scope or invocation');

  let status;
  let reason;
  switch (field(lowering, 'status')) {
    case 'pending':
      status = 'pending';
      reason = field(lowering, 'reason');
      break;
    case 'unsupported_method':
      status = 'unsupported';
      reason = 'unsupported_method';
      break;
    default:
      status = observationInvocationState(circuit, invocation);
      reason = status === 'unsupported' ? 'unsupported_operation' : status === 'incomplete' ? 'incomplete_invocation' : undefined;
  }
  check(field(disposition, 'status') === status && field(disposition, 'reason') === reason,
    'execution disposition disagrees with its original operation state');
  const result = attrValues(disposition, 'result').map(id => circuit.get(id));
  if (status !== 'projected') {
    check(!result.length, 'unprojected disposition cannot contain an observation');
    return;
  }

  const step = circuit.get(field(invocation, 'step'));
  const destination = circuit.get(field(invocation, 'destination'));
  const proofs = Map.groupBy(attrValues(step, 'evidence').map(id => circuit.get(id)), wire => field(wire, 'edge'));
  check(exact(result.map(wire => field(wire, 'edge')), new Set(attrValues(step, 'edge'))),
    'projected observations differ from the captured edge inventory');
  for (const observed of result) {
    const edge = circuit.get(field(observed, 'edge'));
    check(field(observed, 'invocation') === invocation.id && field(observed, 'destination') === destination.id
      && field(observed, 'turn') === turn && field(observed, 'obligation') === obligation
      && field(observed, 'result_role') === field(destination, 'result_role')
      && ['subject', 'predicate', 'object', 'source', 'source_id'].every(slot => field(observed, slot) === field(edge, slot))
      && exact(attrValues(observed, 'evidence'), ids(proofs.get(edge.id) ?? [])),
    'observation changes its captured provenance or destination');
  }
}
