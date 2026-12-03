import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { dataArray, dataValue } from '../../semantics/src/syntax-goals.mjs';
import { eventCatalogTypes, validateEventEvidence, validateEventRolePreferences } from './goal-event-evidence.mjs';
import { recordAttachments, validateRecordEvidence } from './goal-record-evidence.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const policy = parseSop(readFileSync(knowledge('stages/goal-preservation/policy'), 'utf8'));
const schema = new SchemaValidator([
  new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url),
  ...['command-roles', 'interpretation-outcome', 'syntax-goals', 'response-constraints', 'conversation-roles',
    'information-demands', 'participant-options', 'native-relation-evidence', 'relation-evidence', 'goal-role-alternatives', 'native-event-frames', 'native-event-role-preferences', 'native-record-evidence'].map(name => knowledge('schema/semantic/' + name)),
  knowledge('schema/data/edge'),
  knowledge('schema/data/record'),
  knowledge('schema/planning/goal-preservation'),
]);
const obligationType = 'plan.goal_obligation';
const alternativeType = 'plan.goal_constraint_alternative';
const receiptType = 'plan.goal_preservation';
const turnTypes = new Set(['turn.input', 'turn.syntax_input']);
const outputTypes = new Set([obligationType, alternativeType, receiptType, 'plan.goal_gap']);
const wireFields = new Set(['id', 'type', 'attrs']);

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid A3 preservation input: ' + message);
}

function validate(wires, referenceWires = []) {
  const { ok, violations } = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(ok, violations[0]?.kind);
}

validate(policy);

function snapshot(wire, allowedPlanning = null) {
  check(wire && typeof wire === 'object' && !Array.isArray(wire), 'expected a wire');
  const fields = Object.getOwnPropertyDescriptors(wire);
  check(Reflect.ownKeys(fields).every(key => wireFields.has(key)), 'unexpected wire field');
  const id = dataValue(fields.id);
  const type = dataValue(fields.type);
  check(typeof id === 'string' && id.length && typeof type === 'string' && schema.types.has(type)
    && !type.startsWith('ground.') && (!type.startsWith('plan.') || allowedPlanning?.has(type))
    && (!type.startsWith('sem.command_') || eventCatalogTypes.has(type)),
  allowedPlanning ? 'expected a typed A3 wire' : 'expected a typed A2 wire');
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
  validateEventEvidence(circuit, currentSyntax, check);
  validateEventRolePreferences(circuit, check);
  validateRecordEvidence(circuit, check);
  return goals.length;
}

// Structural A3 admission. Consumers rely on provenance and typed ownership,
// independent of the producer, address allocator, and ordering of the wires.
export function admitGoalPreservation(source) {
  const input = Array.isArray(source) ? source : dataValue(source && Object.getOwnPropertyDescriptor(source, 'wires'));
  const wires = dataArray(input).map(wire => snapshot(wire, outputTypes));
  check(new Set(wires.map(wire => wire.id)).size === wires.length, 'duplicate wire address');
  validate(wires);
  const circuit = new Circuit(wires);
  checkScope(new Circuit(wires.filter(wire => !outputTypes.has(wire.type))));
  const receipts = circuit.byType(receiptType);
  check(receipts.length === 1, 'expected one A3 preservation receipt');
  const [receipt] = receipts;
  const [outcome] = circuit.byType('sem.interpretation_outcome');
  check(attrFirst(receipt, 'outcome') === outcome.id && ['turn', 'status', 'goal_group', 'reason'].every(key =>
    attrFirst(receipt, key) === attrFirst(outcome, key)), 'receipt disagrees with its A2 outcome');
  const obligations = circuit.byType(obligationType);
  const alternatives = circuit.byType(alternativeType);
  check(sameMembership(attrValues(receipt, 'obligation'), new Set(obligations.map(wire => wire.id)))
    && sameMembership(attrValues(receipt, 'constraint_alternative'), new Set(alternatives.map(wire => wire.id))),
  'receipt inventory disagrees with its obligations or alternatives');
  check(sameMembership(obligations.map(wire => attrFirst(wire, 'goal')), new Set(attrValues(outcome, 'goal'))),
    'expected one obligation per current goal');
  check(sameMembership(alternatives.map(wire => attrFirst(wire, 'evidence')),
    new Set(circuit.byType('sem.response_constraint_candidate').map(wire => wire.id))),
  'constraint alternatives must preserve each A2 reading');
  for (const alternative of alternatives) {
    const evidence = circuit.get(attrFirst(alternative, 'evidence'));
    const originalGoal = slot => attrValues(alternative, slot).map(id => attrFirst(circuit.get(id), 'goal'));
    check(attrFirst(alternative, 'turn') === attrFirst(receipt, 'turn')
      && attrFirst(alternative, 'goal_group') === attrFirst(evidence, 'group')
      && attrFirst(alternative, 'scope') === attrFirst(evidence, 'scope')
      && originalGoal('source')[0] === attrFirst(evidence, 'source')
      && sameMembership(originalGoal('target'), new Set(attrValues(evidence, 'target'))),
    'constraint alternative changes the source or possible targets');
  }
  const scopedClauses = new Set();
  for (const obligation of obligations) {
    for (const id of validateObligation(circuit, obligation)) {
      check(!scopedClauses.has(id), 'current clause claimed by multiple goals');
      scopedClauses.add(id);
    }
  }
  for (const [slot, type] of [['event_frame', 'sem.native_event_frame'], ['event_role', 'sem.native_event_role'],
    ['event_role_preference', 'sem.native_event_role_preference'], ...recordAttachments]) {
    check(sameMembership(obligations.flatMap(wire => attrValues(wire, slot)),
      new Set(circuit.byType(type).map(wire => wire.id))), slot.split('_', 1)[0] + ' evidence must reach its own obligation: ' + slot);
  }
  const citedGaps = obligations.flatMap(wire => attrValues(wire, 'gap'));
  check(sameMembership(citedGaps, new Set(circuit.byType('plan.goal_gap').map(wire => wire.id))),
    'a gap must belong to its own obligation');
  return { circuit, receipt, obligations, constraintAlternatives: alternatives, status: attrFirst(receipt, 'status') };
}

function validateObligation(circuit, obligation) {
  const goal = circuit.get(attrFirst(obligation, 'goal'));
  const candidate = circuit.get(attrFirst(goal, 'candidate'));
  const turn = attrFirst(goal, 'turn');
  const matrix = attrFirst(goal, 'clause');
  const refinement = matrix
    ? attrFirst(policy.find(wire => attrFirst(wire, 'form') === attrFirst(candidate, 'form')), 'refinement')
    : 'composite_relationship';
  check(['turn', 'candidate', 'clause', 'coordination'].every(key => attrFirst(obligation, key) === attrFirst(goal, key))
    && attrFirst(obligation, 'refinement') === refinement, 'obligation changes its goal anchor, turn or category');

  const scope = new Set(matrix ? [matrix, ...attrValues(candidate, 'dependent_relation')
    .map(id => attrFirst(circuit.get(id), 'to'))] : attrValues(candidate, 'scoped_clause'));
  const linked = (wire, slot) => circuit.get(attrFirst(wire, slot));
  const throughOption = wire => linked(linked(wire, 'option'), 'site');
  const throughRequest = wire => linked(linked(wire, 'request'), 'scope');
  const ownsClause = (wire, slot = 'clause') => scope.has(attrFirst(wire, slot));
  const ownsGoal = wire => attrFirst(wire, 'goal') === goal.id;
  const scopedGoal = wire => ownsGoal(wire) && ownsClause(wire);
  const checks = [
    ['dependent_relation', wire => attrValues(candidate, 'dependent_relation').includes(wire.id)],
    ['coordination_relation', wire => attrValues(candidate, 'coordination_relation').includes(wire.id)],
    ['information_demand', scopedGoal],
    ['owned_constraint', wire => ownsGoal(wire) && ownsClause(wire, 'producer')],
    ['participant_site', scopedGoal],
    ['participant_option', wire => scopedGoal(linked(wire, 'site'))],
    ['participant_preference', wire => scopedGoal(throughOption(wire))],
    ['conversation_role', wire => attrFirst(wire, 'turn') === turn && ownsClause(wire)],
    ['relation_scope', scopedGoal],
    ['relation_assessment', wire => scopedGoal(linked(wire, 'scope'))],
    ['relation_request', wire => scopedGoal(linked(wire, 'scope'))],
    ['relation_receipt', wire => scopedGoal(throughRequest(wire))],
    ['relation_evidence', wire => scopedGoal(throughRequest(wire))],
    ['goal_role_alternative', ownsGoal],
    ['event_frame', scopedGoal],
    ['event_role', wire => {
      const event = linked(wire, 'event');
      return scopedGoal(event) && attrValues(obligation, 'event_frame').includes(event.id);
    }],
    ['event_role_preference', wire => {
      const event = linked(wire, 'event');
      return scopedGoal(event) && attrValues(obligation, 'event_frame').includes(event.id)
        && attrValues(obligation, 'event_role').includes(attrFirst(wire, 'role'));
    }],
    ['record_directive', wire => scopedGoal(wire) && attrFirst(wire, 'turn') === turn],
    ['record_scope', wire => scopedGoal(wire) && attrFirst(wire, 'turn') === turn
      && ['information_demand', 'record_directive'].some(slot => attrValues(obligation, slot).includes(attrFirst(wire, 'demand')))],
    ['record_request', wire => attrValues(obligation, 'record_scope').includes(attrFirst(wire, 'scope'))],
    ['record_receipt', wire => attrValues(obligation, 'record_request').includes(attrFirst(wire, 'request'))],
    ['record_evidence', wire => attrValues(obligation, 'record_request').includes(attrFirst(wire, 'request'))
      && attrValues(obligation, 'record_receipt').includes(attrFirst(wire, 'receipt'))],
    ['gap', ownsGoal],
  ];
  for (const [slot, belongs] of checks) {
    const references = attrValues(obligation, slot);
    check(new Set(references).size === references.length && references.every(id => belongs(circuit.get(id))),
      'obligation cites evidence outside its source: ' + slot);
  }
  return scope;
}

export { alternativeType, obligationType, receiptType, outputTypes, policy, check, validate, snapshot, sameMembership, checkScope };
