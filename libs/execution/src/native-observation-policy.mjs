import { readFileSync } from 'node:fs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const read = path => parseSop(readFileSync(knowledge(path), 'utf8'));
export const policy = read('stages/native-observations/catalog');
const signatures = read('stages/native-lowering/signatures');
const schema = new SchemaValidator([knowledge('schema/execution/native-observations')]);

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid local observation projection: ' + message);
}

function exact(list, expected) {
  return list.length === expected.size && new Set(list).size === expected.size && list.every(id => expected.has(id));
}

const operationKey = wire => JSON.stringify(['operation', 'method'].map(slot => field(wire, slot)));
const portKey = wire => JSON.stringify(['name', 'source_slot', 'kind'].map(slot => field(wire, slot)));

const checked = schema.validate(policy, { strictUnknownTypes: true });
check(checked.ok, checked.violations[0]?.kind);
const portsByOperation = new Map();
for (const declaration of policy) {
  const key = operationKey(declaration);
  const matches = signatures.filter(wire => wire.type === 'lower.native_signature'
    && operationKey(wire) === key && field(wire, 'purity') === 'local_projection');
  check(matches.length === 1 && !portsByOperation.has(key), 'duplicate or missing local operation signature');
  const ports = signatures.filter(wire => wire.type === 'lower.native_port' && field(wire, 'signature') === matches[0].id);
  check(exact(['subject_port', 'predicate_port', 'evidence_port', 'edge_port'].map(slot => field(declaration, slot)),
    new Set(ports.map(wire => field(wire, 'name')))), 'local projection policy disagrees with its signature ports');
  portsByOperation.set(key, new Set(ports.map(portKey)));
}

export function checkObservationPorts(input) {
  const portsBySignature = Map.groupBy(input.circuit.byType('lower.native_port'), wire => field(wire, 'signature'));
  for (const invocation of input.invocations) {
    const signature = input.circuit.get(field(invocation, 'signature'));
    const expected = portsByOperation.get(operationKey(signature));
    if (expected) check((portsBySignature.get(signature.id) ?? []).every(port => expected.has(portKey(port))),
      'registered operation has a changed port declaration');
  }
}

export function observationInvocationState(circuit, invocation) {
  const signature = circuit.get(field(invocation, 'signature'));
  const expected = portsByOperation.get(operationKey(signature));
  if (!expected) return 'unsupported';
  const bound = attrValues(invocation, 'argument').map(id => circuit.get(id)).filter(argument =>
    field(argument, 'text') !== undefined || attrValues(argument, 'reference').length);
  return exact(bound.map(argument => portKey(circuit.get(field(argument, 'port')))), expected)
    ? 'projected' : 'incomplete';
}
