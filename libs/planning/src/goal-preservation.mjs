import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { dataArray, dataValue } from '../../semantics/src/syntax-goals.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const rules = loadGraphRules(knowledge('stages/goal-preservation/rules'));
const policy = parseSop(readFileSync(knowledge('stages/goal-preservation/policy'), 'utf8'));
const schema = new SchemaValidator([
  new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url),
  ...['command-roles', 'interpretation-outcome', 'syntax-goals', 'response-constraints', 'conversation-roles',
    'information-demands', 'participant-options', 'native-relation-evidence', 'relation-evidence', 'goal-role-alternatives'].map(name => knowledge('schema/semantic/' + name)),
  knowledge('schema/data/edge'),
  knowledge('schema/planning/goal-preservation'),
]);
const obligationType = 'plan.goal_obligation';
const alternativeType = 'plan.goal_constraint_alternative';
const receiptType = 'plan.goal_preservation';
const turnTypes = new Set(['turn.input', 'turn.syntax_input']);
const outputTypes = new Set([obligationType, alternativeType, receiptType, 'plan.goal_gap']);
const goalAttachments = [
  ['information_demand', 'sem.information_demand'],
  ['owned_constraint', 'sem.owned_response_constraint_candidate'],
  ['participant_site', 'sem.participant_site'],
  ['participant_option', 'sem.participant_option'],
  ['participant_preference', 'sem.participant_preference'],
  ['relation_scope', 'sem.native_relation_scope'],
  ['relation_assessment', 'sem.native_relation_assessment'],
  ['relation_request', 'sem.native_relation_request'],
  ['relation_receipt', 'sem.native_relation_receipt'],
  ['relation_evidence', 'sem.native_relation_evidence'],
  ['goal_role_alternative', 'sem.goal_role_alternative'],
];
const wireFields = new Set(['id', 'type', 'attrs']);

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid A3 preservation input: ' + message);
}

function validate(wires, referenceWires = []) {
  const { ok, violations } = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(ok, violations[0]?.kind);
}

validate(policy);

function snapshot(wire) {
  check(wire && typeof wire === 'object' && !Array.isArray(wire), 'expected a wire');
  const fields = Object.getOwnPropertyDescriptors(wire);
  check(Reflect.ownKeys(fields).every(key => wireFields.has(key)), 'unexpected wire field');
  const id = dataValue(fields.id);
  const type = dataValue(fields.type);
  check(typeof id === 'string' && id.length && typeof type === 'string' && schema.types.has(type)
    && !type.startsWith('plan.') && !type.startsWith('sem.command_'), 'expected a typed A2 wire');
  const attrs = dataValue(fields.attrs);
  check(attrs && typeof attrs === 'object' && !Array.isArray(attrs), 'expected wire attributes');
  const slots = Object.getOwnPropertyDescriptors(attrs);
  const values = Reflect.ownKeys(slots).map(key => {
    check(typeof key === 'string' && schema.declaresSlot(type, key), 'unexpected attribute on ' + type);
    const tokens = dataArray(dataValue(slots[key]));
    check(tokens.length && tokens.every(token => typeof token === 'string' && token), 'invalid attribute values');
    return [key, tokens];
  });
  return { id, type, attrs: Object.fromEntries(values) };
}

function sameMembership(list, expected) {
  return list.length === expected.size && new Set(list).size === expected.size && list.every(id => expected.has(id));
}

function checkScope(circuit) {
  const outcomes = circuit.byType('sem.interpretation_outcome');
  check(outcomes.length === 1, 'expected one current interpretation outcome');
  const [outcome] = outcomes;
  const status = attrFirst(outcome, 'status');
  const turn = attrFirst(outcome, 'turn');
  const currentTurns = circuit.wires.filter(wire => turnTypes.has(wire.type));
  check(currentTurns.length === 1 && currentTurns[0].id === turn, 'expected the outcome’s own turn');
  const currentSyntax = new Set(attrValues(outcome, 'syntax'));
  const archivedSyntax = new Set(circuit.byType('sem.participant_frame').flatMap(frame => attrValues(frame, 'syntax')));
  check(sameMembership(attrValues(outcome, 'syntax'), new Set(circuit.wires.filter(wire =>
    wire.type.startsWith('syntax.') && !archivedSyntax.has(wire.id)).map(wire => wire.id))),
  'current syntax inventory differs from the outcome');
  const currentClauses = new Set([...currentSyntax].filter(id => circuit.get(id).type === 'syntax.clause'));
  check(sameMembership(attrValues(outcome, 'clause'), currentClauses), 'current clause inventory differs from the outcome');

  const goals = circuit.byType('sem.request_goal');
  const rootIds = new Set(goals.map(wire => wire.id));
  check(sameMembership(attrValues(outcome, 'goal'), rootIds)
    && (status === 'goal_hypotheses') === Boolean(goals.length)
    && (status === 'missing_syntax') === !currentSyntax.size, 'outcome and current goal inventory disagree');
  const usedAnchors = new Set();
  for (const goal of goals) {
    const candidate = circuit.get(attrFirst(goal, 'candidate'));
    const [anchor, other] = candidate.type === 'sem.coordinated_goal_candidate'
      ? ['coordination', 'clause'] : ['clause', 'coordination'];
    const anchorId = attrFirst(goal, anchor);
    check(['sem.syntax_goal_candidate', 'sem.coordinated_goal_candidate'].includes(candidate.type)
      && attrFirst(goal, 'turn') === turn && attrFirst(candidate, 'turn') === turn
      && currentSyntax.has(anchorId) && !usedAnchors.has(anchorId)
      && attrFirst(candidate, anchor) === anchorId && !attrFirst(goal, other),
    'goal and candidate must share one current native anchor');
    usedAnchors.add(anchorId);
    for (const key of ['unresolved_clause', 'unattached_clause', 'request_form_clause', 'matrix_form_clause',
      'scoped_clause', 'dependent_relation', 'coordination_relation']) {
      check(attrValues(candidate, key).every(id => currentSyntax.has(id)), 'candidate cites non-current syntax');
    }
  }
  const groups = circuit.byType('sem.syntax_goal_group');
  const group = groups[0];
  check(groups.length === Number(goals.length > 1) && group?.id === attrFirst(outcome, 'goal_group')
    && (!group || (attrFirst(group, 'turn') === turn && sameMembership(attrValues(group, 'goal'), rootIds)
      && attrValues(group, 'unattached_clause').every(id => currentClauses.has(id)))),
  'goal group differs from the outcome');
  for (const evidence of circuit.byType('sem.native_relation_evidence')) {
    const receipt = circuit.get(attrFirst(evidence, 'receipt'));
    check(attrFirst(evidence, 'request') === attrFirst(receipt, 'request')
      && attrValues(receipt, 'edge').includes(attrFirst(evidence, 'edge')),
    'relation evidence disagrees with its knowledge receipt');
  }
  for (const evidence of circuit.byType('sem.owned_response_constraint_candidate')) {
    check(currentClauses.has(attrFirst(evidence, 'clause')), 'owned response restriction cites a non-current clause');
  }
  for (const evidence of circuit.byType('sem.response_constraint_candidate')) {
    const source = attrFirst(evidence, 'source');
    const targets = attrValues(evidence, 'target');
    check(group && attrFirst(evidence, 'group') === group.id && rootIds.has(source)
      && targets.every(target => rootIds.has(target) && target !== source)
      && new Set(targets).size === targets.length
      && (attrFirst(evidence, 'scope') === 'single_possible_target') === (targets.length === 1)
      && attrFirst(circuit.get(source), 'clause') === attrFirst(evidence, 'clause'),
    'constraint alternatives must cite distinct targets in the same goal group');
  }
  return goals.length;
}

/** Preserve one typed A2 interpretation as open planning obligations. */
export function preserveSemanticGoals(source) {
  const input = Array.isArray(source) ? source : dataValue(source && Object.getOwnPropertyDescriptor(source, 'wires'));
  const wires = dataArray(input).map(snapshot);
  const occupied = new Set(wires.map(wire => wire.id));
  check(occupied.size === wires.length, 'duplicate wire address');
  const reserved = new Set(occupied);
  const installedPolicy = policy.map(wire => {
    let id = wire.id;
    while (reserved.has(id)) id += '.policy';
    reserved.add(id);
    return id === wire.id ? wire : { ...wire, id };
  });
  validate(wires);
  const goalCount = checkScope(new Circuit(wires));
  const { firings, wires: projected } = runGraphProgram([...wires, ...installedPolicy], rules, { addressScope: 'goal_preservation' });
  const produced = firings.flatMap(firing => firing.produced.filter(wire => outputTypes.has(wire.type)));
  check(produced.every(wire => !occupied.has(wire.id)), 'generated address conflicts with A2 evidence');
  validate(produced, wires);
  const circuit = new Circuit([...wires, ...produced]);
  const receipts = circuit.byType(receiptType);
  const obligations = circuit.byType(obligationType);
  const constraintAlternatives = circuit.byType(alternativeType);
  const [receipt] = receipts;
  const scopeOwners = new Map();
  for (const wire of projected.filter(wire => wire.type === 'ground.preserved_scope')) {
    const clause = attrFirst(wire, 'clause');
    const goal = attrFirst(wire, 'goal');
    check(!scopeOwners.has(clause) || scopeOwners.get(clause) === goal, 'current clause claimed by multiple goals');
    scopeOwners.set(clause, goal);
  }
  for (const [slot, type] of goalAttachments) {
    const admitted = new Set(circuit.byType(type).map(wire => wire.id));
    check(sameMembership(obligations.flatMap(wire => attrValues(wire, slot)), admitted),
      'goal evidence lacks a unique scoped owner: ' + type);
  }
  check(receipts.length === 1 && obligations.length === goalCount
    && constraintAlternatives.length === circuit.byType('sem.response_constraint_candidate').length,
  'projection must preserve every admitted goal and alternative');
  return { status: attrFirst(receipt, 'status'), receipt, obligations, constraintAlternatives, circuit };
}
