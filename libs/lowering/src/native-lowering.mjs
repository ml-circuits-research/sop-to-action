import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop, readVal, writeVal } from '../../kernel/src/sop.mjs';
import { admitNativeRefinement } from '../../planning/src/native-refinement-contract.mjs';
import { readStepTypes } from '../../planning/src/native-refinement.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const rules = loadGraphRules(knowledge('stages/native-lowering/rules'));
const defaultCatalog = parseSop(readFileSync(knowledge('stages/native-lowering/signatures'), 'utf8'));
const schema = new SchemaValidator([knowledge('schema/lowering/native-lowering'), knowledge('schema/lowering/native-capability-gaps')]);
const gapRules = loadGraphRules(knowledge('stages/native-capability-gaps/lowering'));
export const capabilityGapType = 'lower.capability_gap';
const planSchema = new SchemaValidator([knowledge('schema/planning/native-refinement')]);
const receiptType = 'lower.lowering_receipt';
const invocationType = 'lower.local_invocation';
const destinationType = 'lower.observation_destination';
const dispositionType = 'lower.refinement_disposition';
const argumentType = 'lower.invocation_argument';
const portType = 'lower.native_port';
const signatureType = 'lower.native_signature';
const outputTypes = new Set([receiptType, invocationType, destinationType, dispositionType, argumentType]);
const ids = wires => new Set(wires.map(wire => wire.id));

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid native lowering: ' + message);
}

function validate(wires, referenceWires = []) {
  const result = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(result.ok, result.violations[0]?.kind);
}

function exact(list, expected) {
  return list.length === expected.size && new Set(list).size === expected.size && list.every(id => expected.has(id));
}

function validateCatalog(catalog) {
  check(catalog.every(wire => wire.type === signatureType || wire.type === portType),
    'expected a native signature catalog');
  validate(catalog);
  const signatures = catalog.filter(wire => wire.type === signatureType);
  check(new Set(signatures.map(wire => field(wire, 'method'))).size === signatures.length, 'duplicate method signature');
  for (const signature of signatures) {
    const ports = catalog.filter(wire => wire.type === portType && field(wire, 'signature') === signature.id);
    check(ports.length && ['name', 'source_slot'].every(key => new Set(ports.map(wire => field(wire, key))).size === ports.length),
      'signature needs distinct ports');
    for (const port of ports) {
      const slot = field(port, 'source_slot');
      check([...readStepTypes].some(type => planSchema.declaresSlot(type, slot)),
      'signature port disagrees with its source slot');
    }
  }
}

validateCatalog(defaultCatalog);

function install(wires, occupied) {
  const reserved = new Set(occupied);
  const names = new Map();
  for (const wire of wires) {
    let id = wire.id;
    while (reserved.has(id)) id += '.signature';
    names.set(wire.id, id);
    reserved.add(id);
  }
  return wires.map(wire => ({
    id: names.get(wire.id),
    type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).map(([key, tokens]) => [key, tokens.map(token => {
      const value = readVal(token);
      return value.kind === 'ref' && names.has(value.v) ? writeVal(names.get(value.v), 'ref') : token;
    })])),
  }));
}

export function projectLoweringCapabilityGaps(wires) {
  const { firings } = runGraphProgram(wires, gapRules, { addressScope: 'lowering_capability_gaps' });
  return firings.flatMap(firing => firing.produced);
}

/** Describe local projection calls over the captured observations of an admitted A4 circuit. */
export function lowerNativeRefinement(source, { catalog = defaultCatalog } = {}) {
  if (catalog !== defaultCatalog) validateCatalog(catalog);
  const input = admitNativeRefinement(source);
  const original = input.circuit.wires;
  const occupied = ids(original);
  const installed = install(catalog, occupied);
  const seed = [...original, ...installed];
  const { firings } = runGraphProgram(seed, rules, { addressScope: 'native_lowering' });
  const loweringWires = firings.flatMap(firing => firing.produced.filter(wire => outputTypes.has(wire.type)));
  const capabilityGaps = projectLoweringCapabilityGaps([...seed, ...loweringWires]);
  const generated = [...loweringWires, ...capabilityGaps];
  const seedIds = ids(seed);
  check(ids(generated).size === generated.length && generated.every(wire => !seedIds.has(wire.id)), 'generated address collision');
  const references = new Set(generated.flatMap(wire => ['signature', 'port'].flatMap(slot => attrValues(wire, slot))));
  const used = installed.filter(wire => references.has(wire.id));
  validate([...used, ...generated], original);
  const circuit = new Circuit([...original, ...used, ...generated]);
  const receipts = circuit.byType(receiptType);
  const [receipt] = receipts;
  const invocations = circuit.byType(invocationType);
  const destinations = circuit.byType(destinationType);
  const dispositions = circuit.byType(dispositionType);
  const argumentsById = circuit.byType(argumentType);
  check(receipts.length === 1 && exact(dispositions.map(wire => field(wire, 'refinement')), ids(input.refinements))
    && exact(attrValues(receipt, 'disposition'), ids(dispositions))
    && exact(dispositions.flatMap(wire => attrValues(wire, 'invocation')), ids(invocations))
    && exact(invocations.map(wire => field(wire, 'destination')), ids(destinations))
    && exact(invocations.flatMap(wire => attrValues(wire, 'argument')), ids(argumentsById)), 'incomplete lowering inventory');
  for (const invocation of invocations) {
    const signature = field(invocation, 'signature');
    const expected = ids(used.filter(wire => wire.type === portType && field(wire, 'signature') === signature));
    const bindings = attrValues(invocation, 'argument').map(id => circuit.get(id));
    const step = circuit.get(field(invocation, 'step'));
    check(exact(bindings.map(wire => field(wire, 'port')), expected) && bindings.every(binding => {
      const port = circuit.get(field(binding, 'port'));
      const slot = field(port, 'source_slot');
      return field(binding, 'step') === step.id && (field(port, 'kind') === 'reference'
        ? exact(attrValues(binding, 'reference'), new Set(attrValues(step, slot))) && !field(binding, 'text')
        : field(binding, 'text') === field(step, slot) && !attrValues(binding, 'reference').length);
    }), 'invocation does not bind all signature ports to their exact source evidence');
  }
  return { status: field(receipt, 'status'), receipt, invocations, destinations, dispositions, capabilityGaps, circuit };
}
