import { Circuit } from '../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, readVal } from '../../kernel/src/sop.mjs';
import { admitNativeRefinement } from '../../planning/src/native-refinement-contract.mjs';
import { dataArray, dataValue } from '../../semantics/src/syntax-goals.mjs';

import { capabilityGapType, projectLoweringCapabilityGaps } from './native-lowering.mjs';

const knowledge = name => new URL('../../../knowledge/schema/' + name + '.sop', import.meta.url);
const schema = new SchemaValidator([knowledge('lowering/native-lowering'), knowledge('lowering/native-capability-gaps')]);
const planSchema = new SchemaValidator([knowledge('planning/native-refinement')]);
const receiptType = 'lower.lowering_receipt';
const signatureType = 'lower.native_signature';
const portType = 'lower.native_port';
const dispositionType = 'lower.refinement_disposition';
const invocationType = 'lower.local_invocation';
const argumentType = 'lower.invocation_argument';
const destinationType = 'lower.observation_destination';
const types = new Set([receiptType, signatureType, portType, dispositionType, invocationType, argumentType, destinationType, capabilityGapType]);
const ids = wires => new Set(wires.map(wire => wire.id));

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid A5 handoff: ' + message);
}

function exact(list, expected) {
  return list.length === expected.size && new Set(list).size === expected.size && list.every(id => expected.has(id));
}

const own = (record, key) => dataValue(record && Object.getOwnPropertyDescriptor(record, key));

function snapshot(wire, type) {
  const fields = Object.getOwnPropertyDescriptors(wire);
  check(Reflect.ownKeys(fields).every(key => ['id', 'type', 'attrs'].includes(key)), 'unexpected lowering wire field');
  const id = dataValue(fields.id);
  const attrs = dataValue(fields.attrs);
  check(typeof id === 'string' && id && attrs && typeof attrs === 'object' && !Array.isArray(attrs), 'invalid lowering wire');
  const slots = Object.getOwnPropertyDescriptors(attrs);
  return { id, type, attrs: Object.fromEntries(Reflect.ownKeys(slots).map(key => {
    check(typeof key === 'string' && schema.declaresSlot(type, key), 'unexpected attribute on ' + type);
    const values = dataArray(dataValue(slots[key]));
    check(values.length && values.every(token => typeof token === 'string' && token), 'invalid lowering wire values');
    return [key, values];
  })) };
}

/** Admit a typed A5 circuit directly, without invoking lowering to rebuild it. */
export function admitNativeLowering(source) {
  const wires = dataArray(Array.isArray(source) ? source : own(source, 'wires'));
  const upstream = [];
  const lowering = [];
  for (const wire of wires) {
    const type = own(wire, 'type');
    if (types.has(type)) lowering.push(snapshot(wire, type));
    else upstream.push(wire);
  }
  const refinement = admitNativeRefinement(upstream);
  const known = new Map([...refinement.circuit.wires, ...lowering].map(wire => [wire.id, wire]));
  check(known.size === wires.length, 'duplicate wire address');
  const validation = schema.validate(lowering, { strictUnknownTypes: true, referenceWires: refinement.circuit.wires });
  check(validation.ok, validation.violations[0]?.kind);
  const circuit = new Circuit(wires.map(wire => known.get(own(wire, 'id'))));
  const receipts = circuit.byType(receiptType);
  check(receipts.length === 1, 'expected one lowering receipt');
  const [receipt] = receipts;
  const dispositions = circuit.byType(dispositionType);
  const invocations = circuit.byType(invocationType);
  const turn = field(refinement.receipt, 'turn');
  check(field(receipt, 'refinement') === refinement.receipt.id && field(receipt, 'turn') === turn
    && exact(attrValues(receipt, 'disposition'), ids(dispositions))
    && exact(dispositions.map(wire => field(wire, 'refinement')), ids(refinement.refinements)),
  'receipt must cover its own refinements exactly once');
  check(exact(dispositions.flatMap(wire => attrValues(wire, 'invocation')), ids(invocations))
    && exact(invocations.map(wire => field(wire, 'destination')), ids(circuit.byType(destinationType)))
    && exact(invocations.flatMap(wire => attrValues(wire, 'argument')), ids(circuit.byType(argumentType))),
  'invocation, destination or argument inventory mismatch');
  const statuses = new Set(dispositions.map(wire => field(wire, 'status')));
  const expected = !statuses.size ? refinement.status : statuses.size === 1 ? [...statuses][0] : 'mixed';
  check(field(receipt, 'status') === expected, 'receipt status disagrees with its dispositions');

  const portsBySignature = Map.groupBy(circuit.byType(portType), wire => field(wire, 'signature'));
  for (const ports of portsBySignature.values()) {
    check(['name', 'source_slot'].every(slot => new Set(ports.map(wire => field(wire, slot))).size === ports.length),
      'signature contains competing port declarations');
  }
  for (const disposition of dispositions) admitDisposition(circuit, disposition, turn, portsBySignature);
  const capabilityGaps = circuit.byType(capabilityGapType);
  if (capabilityGaps.length) {
    const projected = projectLoweringCapabilityGaps(circuit.wires.filter(wire => wire.type !== capabilityGapType));
    check(exact(capabilityGaps.map(shape), new Set(projected.map(shape))),
      'capability gap changes the original method or its available evidence');
  }
  return { circuit, receipt, dispositions, invocations, capabilityGaps, status: expected };
}

function shape(wire) {
  return JSON.stringify([wire.type, Object.keys(wire.attrs).sort().map(slot =>
    [slot, wire.attrs[slot].map(token => JSON.stringify(readVal(token))).sort()])]);
}

function admitDisposition(circuit, disposition, turn, portsBySignature) {
  const refinement = circuit.get(field(disposition, 'refinement'));
  const obligation = field(refinement, 'obligation');
  const invocation = circuit.get(field(disposition, 'invocation'));
  const status = field(disposition, 'status');
  check(field(disposition, 'obligation') === obligation && field(disposition, 'turn') === turn
    && field(refinement, 'turn') === turn, 'disposition refers to another turn or obligation');
  if (status === 'pending') {
    check(!invocation && field(refinement, 'status') === 'pending' && field(disposition, 'reason') === field(refinement, 'reason'),
      'pending disposition must carry its own refinement reason');
    return;
  }
  if (status === 'unsupported_method') {
    check(!invocation && field(refinement, 'status') === 'refined', 'unsupported disposition must refer to its own refined method');
    return;
  }

  check(invocation && field(refinement, 'status') === 'refined' && !field(disposition, 'reason')
    && field(invocation, 'refinement') === refinement.id && field(invocation, 'obligation') === obligation
    && field(invocation, 'turn') === turn && field(invocation, 'step') === field(refinement, 'step'),
  'invocation must refer to its own refined step and obligation');
  const step = circuit.get(field(invocation, 'step'));
  const signature = circuit.get(field(invocation, 'signature'));
  const destination = circuit.get(field(invocation, 'destination'));
  check(field(signature, 'method') === field(refinement, 'method'), 'invocation signature changes the refined method');
  check(field(destination, 'step') === step.id && ['obligation', 'turn', 'scope', 'value_demand', 'result_role'].every(slot =>
    field(destination, slot) === field(step, slot)), 'invocation destination changes the original observation scope');

  for (const port of portsBySignature.get(signature.id) ?? []) {
    check(planSchema.declaresSlot(step.type, field(port, 'source_slot')),
      'port does not match a typed step source field');
  }
  const ports = new Set();
  for (const id of attrValues(invocation, 'argument')) {
    const argument = circuit.get(id);
    const port = circuit.get(field(argument, 'port'));
    check(field(port, 'signature') === signature.id && field(argument, 'step') === step.id && !ports.has(port.id),
      'invocation contains a duplicate or foreign argument');
    ports.add(port.id);
    const slot = field(port, 'source_slot');
    const refs = attrValues(argument, 'reference');
    const text = field(argument, 'text');
    if (field(port, 'kind') === 'reference') {
      check(planSchema.declaresRefSlot(step.type, slot) && text === undefined && (!refs.length || exact(refs, new Set(attrValues(step, slot)))),
        'invocation reference argument changes its captured source values');
    } else {
      check(!planSchema.declaresRefSlot(step.type, slot) && !refs.length && (text === undefined || text === field(step, slot)),
        'invocation string argument changes its captured source value');
    }
  }
}
