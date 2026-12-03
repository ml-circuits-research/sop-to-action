import { isDeepStrictEqual } from 'node:util';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';
import {
  conversationPolicyTypes, conversationPossessiveType, conversationRoleType, deriveConversationRoles,
} from './conversation-roles.mjs';
import { semanticGoalCircuits } from './goal-circuits.mjs';
import { deriveGoalRoleAlternatives, goalRoleAlternativeType } from './goal-role-alternatives.mjs';
import { deriveInformationDemands, informationDemandType, informationFormType } from './information-demands.mjs';
import { deriveResponseConstraints, ownedResponseConstraintType, responseConstraintType } from './response-constraints.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const goalRules = loadGraphRules(knowledge('stages/syntax-goals/rules'));
const outcomeRules = loadGraphRules(knowledge('stages/semantic-outcome/rules'));
const reasonRules = loadGraphRules(knowledge('stages/syntax-goals/outcome'));
const schema = new SchemaValidator([
  new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url),
  ...['command-roles', 'interpretation-outcome', 'syntax-goals', 'response-constraints', 'conversation-roles', 'information-demands', 'goal-role-alternatives'].map(name => knowledge('schema/semantic/' + name)),
]);

const contextTypes = new Set(['turn.input', 'turn.syntax_input', 'turn.context', 'dialogue.current']);
const projectionTypes = new Map([
  ['sem.syntax_goal_candidate', 0], ['sem.coordinated_goal_candidate', 0], ['sem.request_goal', 1], ['sem.syntax_goal_group', 2], ['sem.interpretation_outcome', 3],
  [responseConstraintType, 4], [ownedResponseConstraintType, 4], ...[...conversationPolicyTypes].map(type => [type, 5]),
  [goalRoleAlternativeType, 10], [conversationRoleType, 6], [conversationPossessiveType, 7], [informationFormType, 8], [informationDemandType, 9],
]);
const wireFields = new Set(['id', 'type', 'attrs']);

function validate(wires, referenceWires = []) {
  const checked = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!checked.ok) throw new TypeError('Invalid syntax-only goal circuit: ' + checked.violations[0].kind);
}

export function dataValue(slot) {
  if (!slot || !Object.hasOwn(slot, 'value')) throw new TypeError('Syntax-only wires require own data properties');
  return slot.value;
}

export function dataArray(array) {
  if (!Array.isArray(array)) throw new TypeError('Expected an array of native SOP wires or values');
  return Array.from({ length: array.length }, (_, index) =>
    dataValue(Object.getOwnPropertyDescriptor(array, index)));
}

function admitWire(wire) {
  if (!wire || typeof wire !== 'object' || Array.isArray(wire)) throw new TypeError('Expected a native SOP wire');
  const fields = Object.getOwnPropertyDescriptors(wire);
  const id = dataValue(fields.id);
  const type = dataValue(fields.type);
  if (typeof id !== 'string' || !id || typeof type !== 'string') throw new TypeError('Invalid native SOP wire address or type');
  if (!type.startsWith('syntax.') && !contextTypes.has(type) && !projectionTypes.has(type)) {
    throw new TypeError('Unsupported wire type at the syntax-only boundary: ' + type);
  }
  if (Reflect.ownKeys(fields).some(key => !wireFields.has(key))) {
    throw new TypeError('Unsupported field on syntax-only wire: ' + type);
  }
  const supplied = fields.attrs ? dataValue(fields.attrs) : undefined;
  if (supplied != null && (typeof supplied !== 'object' || Array.isArray(supplied))) {
    throw new TypeError('Invalid syntax-only wire attributes');
  }
  const attrs = {};
  for (const key of Reflect.ownKeys(supplied ?? {})) {
    if (typeof key !== 'string' || !schema.declaresSlot(type, key)) {
      throw new TypeError('Unsupported attribute at the syntax-only boundary: ' + type);
    }
    const tokens = dataArray(dataValue(Object.getOwnPropertyDescriptor(supplied, key)));
    if (!tokens.length || tokens.some(token => typeof token !== 'string' || !token)) {
      throw new TypeError('Invalid syntax-only wire values');
    }
    attrs[key] = tokens;
  }
  return { id, type, attrs };
}

function run(wires, rules) {
  return runGraphProgram(wires, rules, { addressScope: 'syntax_goals' }).wires;
}

// Accept only formalizer syntax and the declared text-free context. Inputs are
// inspected as data records so rejected accessors never supply a value.
export function interpretSyntaxSemanticGoals(semanticCircuit) {
  const input = Array.isArray(semanticCircuit) ? semanticCircuit
    : dataValue(semanticCircuit && Object.getOwnPropertyDescriptor(semanticCircuit, 'wires'));
  const admitted = dataArray(input).map(admitWire);
  if (new Set(admitted.map(wire => wire.id)).size !== admitted.length) {
    throw new TypeError('Syntax-only interpretation requires distinct native addresses');
  }
  const original = admitted.filter(wire => !projectionTypes.has(wire.type));
  const turns = original.filter(wire => wire.type === 'turn.input' || wire.type === 'turn.syntax_input');
  const currents = original.filter(wire => wire.type === 'dialogue.current');
  if (turns.length > 1 || currents.length > 1) throw new TypeError('Syntax-only interpretation requires one current turn');

  validate(original);
  const factory = new Circuit(original);
  const turn = turns[0] ?? factory.makeWire(factory.nextId('syntax.turn.'), 'turn.syntax_input');
  if (!turns.length) original.push(turn);

  const syntax = original.filter(wire => wire.type.startsWith('syntax.'));
  const [current] = currents;
  const scope = factory.makeWire(factory.nextId('syntax.input.'), 'ground.syntax_goal_input', {
    turn: turn.id, current: current?.id, speaker: attrFirst(current, 'speaker'),
  }, { turn: 'ref', current: 'ref' });
  const syntaxInventory = factory.makeWire(factory.nextId('syntax.inventory.'), 'ground.semantic_interpretation_input', {
    turn: turn.id, syntax: syntax.map(wire => wire.id).sort(),
  }, { turn: 'ref', syntax: 'ref' });
  const goals = run([...syntax, scope], goalRules);
  const interpreted = run([...goals, syntaxInventory], outcomeRules);
  const resolved = run(interpreted, reasonRules);
  const informationDemands = deriveInformationDemands(original, resolved);
  const projected = [
    ...resolved.filter(wire => projectionTypes.has(wire.type)),
    ...deriveResponseConstraints(resolved),
    ...deriveConversationRoles(original, scope),
    ...informationDemands,
    ...deriveGoalRoleAlternatives([...resolved, ...informationDemands]),
  ]
    .sort((left, right) => projectionTypes.get(left.type) - projectionTypes.get(right.type) || left.id.localeCompare(right.id));

  const expected = admitted.filter(wire => projectionTypes.has(wire.type));
  if (expected.length && !isDeepStrictEqual(expected, projected)) {
    throw new TypeError('Invalid or conflicting syntax-only goal projection');
  }
  const emittedIds = new Set(original.map(wire => wire.id));
  if (projected.some(wire => emittedIds.has(wire.id))) throw new TypeError('Syntax goal address collides with native evidence');
  validate(projected, original);
  const byId = new Map(projected.map(wire => [wire.id, wire]));
  for (const root of projected.filter(wire => wire.type === 'sem.request_goal')) {
    const candidate = byId.get(attrFirst(root, 'candidate'));
    const [anchor, forbidden] = candidate?.type === 'sem.coordinated_goal_candidate'
      ? ['coordination', 'clause'] : ['clause', 'coordination'];
    if (!attrFirst(root, anchor) || attrFirst(root, anchor) !== attrFirst(candidate, anchor) || attrFirst(root, forbidden)) {
      throw new TypeError('Syntax-only request goals require one matching candidate anchor');
    }
  }
  const circuit = new Circuit([...original, ...projected]);
  const [outcome] = circuit.byType('sem.interpretation_outcome');
  const roots = circuit.byType('sem.request_goal');
  return { status: attrFirst(outcome, 'status'), outcome, circuit, roots, goalCircuits: semanticGoalCircuits(circuit),
    responseConstraints: circuit.byType(responseConstraintType), ownedResponseConstraints: circuit.byType(ownedResponseConstraintType),
    conversationRoles: circuit.byType(conversationRoleType),
    conversationPossessives: circuit.byType(conversationPossessiveType), informationDemands: circuit.byType(informationDemandType),
    goalRoleAlternatives: circuit.byType(goalRoleAlternativeType) };
}
