import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { admitNativeLowering } from '../../lowering/src/native-lowering-contract.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const read = path => parseSop(readFileSync(knowledge(path), 'utf8'));
const rules = loadGraphRules(knowledge('stages/native-observations/rules'));
const policy = read('stages/native-observations/catalog');
const signatures = read('stages/native-lowering/signatures');
const schema = new SchemaValidator([knowledge('schema/execution/native-observations')]);
const resultType = 'exec.observed_relation_value';
const dispositionType = 'exec.observation_execution_disposition';
const receiptType = 'exec.observation_execution_receipt';
const outputTypes = new Set([resultType, dispositionType, receiptType]);
const ids = wires => new Set(wires.map(wire => wire.id));

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid local observation projection: ' + message);
}

function validate(wires, referenceWires = []) {
  const validation = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(validation.ok, validation.violations[0]?.kind);
}

function exact(list, expected) {
  return list.length === expected.size && new Set(list).size === expected.size && list.every(id => expected.has(id));
}

const operationKey = wire => JSON.stringify(['operation', 'method'].map(slot => field(wire, slot)));
const portKey = wire => JSON.stringify(['name', 'source_slot', 'kind'].map(slot => field(wire, slot)));

validate(policy);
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

function checkPorts(input) {
  const portsBySignature = Map.groupBy(input.circuit.byType('lower.native_port'), wire => field(wire, 'signature'));
  for (const invocation of input.invocations) {
    const signature = input.circuit.get(field(invocation, 'signature'));
    const expected = portsByOperation.get(operationKey(signature));
    if (expected) check((portsBySignature.get(signature.id) ?? []).every(port => expected.has(portKey(port))),
      'registered operation has a changed port declaration');
  }
}

/** Project each captured edge into its declared candidate-evidence destination. */
export function executeNativeObservations(source) {
  const input = admitNativeLowering(source);
  checkPorts(input);
  const original = input.circuit.wires;
  const occupied = ids(original);
  const installed = policy.map(wire => {
    let id = wire.id;
    while (occupied.has(id)) id += '.policy';
    occupied.add(id);
    return id === wire.id ? wire : { ...wire, id };
  });
  const { firings } = runGraphProgram([...original, ...installed], rules, { addressScope: 'native_observations' });
  const generated = firings.flatMap(firing => firing.produced.filter(wire => outputTypes.has(wire.type)));
  check(ids(generated).size === generated.length && generated.every(wire => !occupied.has(wire.id)), 'generated address collision');
  validate(generated, original);
  const circuit = new Circuit([...original, ...generated]);
  const receipts = circuit.byType(receiptType);
  const [receipt] = receipts;
  const results = circuit.byType(resultType);
  const dispositions = circuit.byType(dispositionType);
  check(receipts.length === 1 && exact(dispositions.map(wire => field(wire, 'lowering')), ids(input.dispositions))
    && exact(attrValues(receipt, 'disposition'), ids(dispositions))
    && exact(dispositions.flatMap(wire => attrValues(wire, 'result')), ids(results)), 'incomplete execution inventory');
  for (const disposition of dispositions) {
    if (field(disposition, 'status') !== 'projected') continue;
    const invocation = circuit.get(field(disposition, 'invocation'));
    const step = circuit.get(field(invocation, 'step'));
    const observed = attrValues(disposition, 'result').map(id => circuit.get(id));
    check(exact(observed.map(wire => field(wire, 'edge')), new Set(attrValues(step, 'edge')))
      && exact(observed.flatMap(wire => attrValues(wire, 'evidence')), new Set(attrValues(step, 'evidence'))),
    'projection must cover every captured edge and proof');
  }
  return { status: field(receipt, 'status'), receipt, results, dispositions, circuit };
}
