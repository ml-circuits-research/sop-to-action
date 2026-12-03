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
const assumptionRules = ['assumption-admission', 'preference-order'].flatMap(name =>
  loadGraphRules(knowledge('stages/native-methods/' + name)));
const assumptionPolicy = read('stages/native-methods/assumption-policy');
const contextualRules = loadGraphRules(knowledge('stages/native-methods/context-admission'));
const contextualCatalog = read('stages/native-methods/context-policy');
const sharedFrames = read('stages/command-roles/catalog').filter(wire => wire.type === 'sem.command_frame');
const schema = new SchemaValidator([knowledge('schema/planning/native-methods')]);

const methodType = 'plan.native_method_declaration';
const parameterType = 'plan.native_method_parameter';
const candidateType = 'plan.native_method_candidate';
const bindingType = 'plan.native_method_binding';
const blockerType = 'plan.native_method_blocker';
const receiptType = 'plan.native_method_receipt';
const assumptionType = 'plan.native_method_assumption';
const policyType = 'plan.native_method_assumption_policy';
const contextType = 'plan.native_method_context_assumption';
const contextPolicyType = 'plan.native_method_context_policy';
const catalogTypes = new Set([methodType, parameterType]);
const policyTypes = new Set([policyType]);
const contextPolicyTypes = new Set([contextPolicyType]);
const outputTypes = new Set([candidateType, bindingType, blockerType, receiptType, assumptionType, contextType]);
const { makeWire } = new Circuit();

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid native method instantiation: ' + message);
}

function validate(wires, referenceWires = []) {
  const result = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(result.ok, result.violations[0]?.kind);
}

function declaration(wire, allowedTypes) {
  check(wire && typeof wire === 'object' && !Array.isArray(wire), 'expected a catalog wire');
  const fields = Object.getOwnPropertyDescriptors(wire);
  check(Reflect.ownKeys(fields).every(key => ['id', 'type', 'attrs'].includes(key)), 'unexpected catalog field');
  const id = dataValue(fields.id);
  const type = dataValue(fields.type);
  check(typeof id === 'string' && id && allowedTypes.has(type), allowedTypes === catalogTypes
    ? 'expected a native method declaration or parameter'
    : 'expected a native method assumption policy');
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
  check(Reflect.ownKeys(fields).every(key => ['catalog', 'assumeRolePreferences', 'assumptionPolicy', 'assumeContextualMentions', 'contextPolicy'].includes(key)), 'unsupported option');
  const override = fields.catalog ? dataValue(fields.catalog) : undefined;
  const assumptive = fields.assumeRolePreferences ? dataValue(fields.assumeRolePreferences) : false;
  check(typeof assumptive === 'boolean' && (assumptive || !fields.assumptionPolicy), 'assumption policy needs opt-in');
  const suppliedPolicy = fields.assumptionPolicy ? dataValue(fields.assumptionPolicy) : override === undefined ? assumptionPolicy : [];
  const methods = dataArray(override === undefined ? catalog : override).map(wire => declaration(wire, catalogTypes));
  const localPolicy = assumptive ? dataArray(suppliedPolicy).map(wire => declaration(wire, policyTypes)) : [];
  const contextual = fields.assumeContextualMentions ? dataValue(fields.assumeContextualMentions) : false;
  check(typeof contextual === 'boolean' && (contextual || !fields.contextPolicy), 'contextual policy needs opt-in');
  const installedContext = contextual && override === undefined ? contextualCatalog : [];
  const extraMethods = installedContext.filter(wire => catalogTypes.has(wire.type)).map(wire => declaration(wire, catalogTypes));
  const suppliedContext = fields.contextPolicy ? dataValue(fields.contextPolicy)
    : installedContext.filter(wire => wire.type === contextPolicyType);
  const localContext = contextual ? dataArray(suppliedContext).map(wire => declaration(wire, contextPolicyTypes)) : [];
  const declarations = [...methods, ...extraMethods, ...localPolicy, ...localContext];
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

  const allowedParameters = new Set(declarations.filter(wire => wire.type === parameterType
    && attrFirst(wire, 'value_kind') === 'nominal_mention').map(wire => wire.id));
  const assumedParameters = localPolicy.map(wire => attrFirst(wire, 'parameter'));
  check(new Set(assumedParameters).size === assumedParameters.length
    && assumedParameters.every(id => allowedParameters.has(id)), 'expected one assumption policy per nominal-mention parameter');

  const premiseSeeds = assumptive ? runGraphProgram(seed, assumptionRules, { addressScope: 'native_method_assumptions' })
    .wires.filter(wire => wire.type === 'ground.native_method_assumption') : [];
  const contextualParameters = localContext.map(wire => attrFirst(wire, 'parameter'));
  check(new Set(contextualParameters).size === contextualParameters.length
    && contextualParameters.every(id => allowedParameters.has(id)), 'expected one contextual policy per nominal-mention parameter');
  const contextualSeeds = contextual ? runGraphProgram(seed, contextualRules, { addressScope: 'native_method_context' })
    .wires.filter(wire => wire.type === 'ground.native_method_context') : [];
  const contextualOnly = extraMethods.filter(wire => wire.type === methodType).map(wire =>
    makeWire(wire.id + '.context_only', 'ground.native_method_context_only', { method: wire.id }, { method: 'ref' }));
  const { firings } = runGraphProgram([...seed, ...premiseSeeds, ...contextualSeeds, ...contextualOnly], rules,
    { addressScope: 'native_methods' });
  const projected = firings.flatMap(firing => firing.produced.filter(wire => outputTypes.has(wire.type)));
  check(new Set(projected.map(wire => wire.id)).size === projected.length
    && projected.every(wire => !occupied.has(wire.id)), 'generated address collision');
  const used = new Set(projected.flatMap(wire => ['method', 'parameter', 'policy'].flatMap(slot => attrValues(wire, slot))));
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
  const assumptions = circuit.byType(assumptionType);
  return { status: attrFirst(receipt, 'status'), receipt, candidates, bindings, blockers, circuit, ...(assumptive && { assumptions }), ...(contextual && { contextualAssumptions: circuit.byType(contextType) }) };
}
