import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { dataArray, dataValue } from '../../semantics/src/syntax-goals.mjs';
import { admitGoalPreservation } from './goal-preservation-contract.mjs';

const knowledge = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const read = name => parseSop(readFileSync(knowledge(name), 'utf8'));
const rules = loadGraphRules(knowledge('stages/native-methods/rules'));
const catalog = read('stages/native-methods/catalog');
const sharedFrames = read('stages/command-roles/catalog').filter(wire => wire.type === 'sem.command_frame');
const schema = new SchemaValidator([knowledge('schema/planning/native-methods')]);

const methodType = 'plan.native_method_declaration';
const parameterType = 'plan.native_method_parameter';
const candidateType = 'plan.native_method_candidate';
const bindingType = 'plan.native_method_binding';
const blockerType = 'plan.native_method_blocker';
const receiptType = 'plan.native_method_receipt';
const catalogTypes = new Set([methodType, parameterType]);
const outputTypes = new Set([candidateType, bindingType, blockerType, receiptType]);

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid native method instantiation: ' + message);
}

function validate(wires, referenceWires = []) {
  const result = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(result.ok, result.violations[0]?.kind);
}

function declaration(wire) {
  check(wire && typeof wire === 'object' && !Array.isArray(wire), 'expected a catalog wire');
  const fields = Object.getOwnPropertyDescriptors(wire);
  check(Reflect.ownKeys(fields).every(key => ['id', 'type', 'attrs'].includes(key)), 'unexpected catalog field');
  const id = dataValue(fields.id);
  const type = dataValue(fields.type);
  check(typeof id === 'string' && id && catalogTypes.has(type), 'expected a native method declaration or parameter');
  const raw = dataValue(fields.attrs);
  check(raw && typeof raw === 'object' && !Array.isArray(raw), 'expected catalog attributes');
  const attrs = Object.getOwnPropertyDescriptors(raw);
  return { id, type, attrs: Object.fromEntries(Reflect.ownKeys(attrs).map(key => {
    check(typeof key === 'string' && schema.declaresSlot(type, key), 'unexpected catalog attribute');
    const tokens = dataArray(dataValue(attrs[key]));
    check(tokens.length && tokens.every(token => typeof token === 'string' && token), 'invalid catalog values');
    return [key, tokens];
  })) };
}

/** Instantiate advisory method candidates over one admitted A3 circuit. */
export function instantiateNativeMethods(source, options = {}) {
  const fields = Object.getOwnPropertyDescriptors(options);
  check(Reflect.ownKeys(fields).every(key => key === 'catalog'), 'unsupported option');
  const override = fields.catalog ? dataValue(fields.catalog) : undefined;
  const declarations = dataArray(override === undefined ? catalog : override).map(declaration);
  const admitted = admitGoalPreservation(source);
  const original = admitted.circuit.wires;
  const seed = [...original, ...declarations];
  const occupied = new Set(seed.map(wire => wire.id));
  check(occupied.size === seed.length, 'duplicate evidence or catalog address');
  // Dormant methods may reference a standard event family absent in this turn.
  // Matching always uses the actual A2 frame cited by the A3 obligation.
  validate(declarations, [...sharedFrames, ...original]);
  const parameters = Map.groupBy(declarations.filter(wire => wire.type === parameterType), wire => attrFirst(wire, 'method'));
  const signatures = new Set();
  for (const method of declarations.filter(wire => wire.type === methodType)) {
    const slotsForMethod = parameters.get(method.id) ?? [];
    check(slotsForMethod.some(wire => attrFirst(wire, 'required') === 'true'), 'each method needs a required parameter');
    const slots = slotsForMethod.map(wire => JSON.stringify(['role', 'value_kind', 'required'].map(key => attrFirst(wire, key)))).sort();
    check(new Set(slots).size === slots.length, 'duplicate parameter signature');
    const signature = JSON.stringify([attrFirst(method, 'frame'), attrFirst(method, 'result_kind'), slots]);
    check(!signatures.has(signature), 'duplicate method signature');
    signatures.add(signature);
  }

  const { firings } = runGraphProgram(seed, rules, { addressScope: 'native_methods' });
  const projected = firings.flatMap(firing => firing.produced.filter(wire => outputTypes.has(wire.type)));
  check(new Set(projected.map(wire => wire.id)).size === projected.length
    && projected.every(wire => !occupied.has(wire.id)), 'generated address collision');
  const used = new Set(projected.flatMap(wire => ['method', 'parameter'].flatMap(slot => attrValues(wire, slot))));
  const retained = declarations.filter(wire => used.has(wire.id));
  validate([...retained, ...projected], original);
  const circuit = new Circuit([...original, ...retained, ...projected]);
  const receipts = circuit.byType(receiptType);
  const [receipt] = receipts;
  const candidates = circuit.byType(candidateType);
  const bindings = circuit.byType(bindingType);
  const blockers = circuit.byType(blockerType);
  check(receipts.length === 1 && attrValues(receipt, 'candidate').length === candidates.length,
    'expected one complete method receipt');
  return { status: attrFirst(receipt, 'status'), receipt, candidates, bindings, blockers, circuit };
}
