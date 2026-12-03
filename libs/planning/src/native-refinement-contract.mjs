import { Circuit } from '../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, readVal } from '../../kernel/src/sop.mjs';
import { dataArray, dataValue } from '../../semantics/src/syntax-goals.mjs';
import { hasNativeRelationOrientation } from '../../semantics/src/native-property-catalog.mjs';
import { admitGoalPreservation, sameMembership } from './goal-preservation-contract.mjs';

import {
  capabilityGapType, informationPreparationType, projectInformationPreparations, projectPlanningCapabilityGaps,
  projectRefinementWires, readStepTypes, refinementReplay,
} from './native-refinement.mjs';

const schema = new SchemaValidator(['native-refinement', 'native-capability-gaps', 'native-information-preparation'].map(name =>
  new URL('../../../knowledge/schema/planning/' + name + '.sop', import.meta.url)));
const receiptType = 'plan.refinement_receipt';
const refinementType = 'plan.goal_refinement';
const subgoalType = 'plan.provisional_subgoal';
const blockerType = 'plan.refinement_blocker';
const admittedTypes = new Set([receiptType, refinementType, ...readStepTypes, subgoalType, blockerType, capabilityGapType, informationPreparationType]);
const ids = wires => new Set(wires.map(wire => wire.id));

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid A4 handoff: ' + message);
}

function own(record, key) {
  return dataValue(record && Object.getOwnPropertyDescriptor(record, key));
}

function snapshot(wire, type) {
  const fields = Object.getOwnPropertyDescriptors(wire);
  check(Reflect.ownKeys(fields).every(key => ['id', 'type', 'attrs'].includes(key)), 'unexpected refinement wire field');
  const id = dataValue(fields.id);
  const raw = dataValue(fields.attrs);
  check(typeof id === 'string' && id && raw && typeof raw === 'object' && !Array.isArray(raw), 'invalid refinement wire');
  const slots = Object.getOwnPropertyDescriptors(raw);
  const attrs = Object.fromEntries(Reflect.ownKeys(slots).map(key => {
    check(typeof key === 'string' && schema.declaresSlot(type, key), 'unexpected attribute on ' + type);
    const tokens = dataArray(dataValue(slots[key]));
    check(tokens.length && tokens.every(token => typeof token === 'string' && token), 'invalid refinement attribute values');
    return [key, tokens];
  }));
  return { id, type, attrs };
}

/** Admit a structurally valid A4 handoff without invoking its producer. */
export function admitNativeRefinement(source) {
  const wires = dataArray(Array.isArray(source) ? source : own(source, 'wires'));
  const prior = [];
  const refinementWires = [];
  for (const wire of wires) {
    const type = own(wire, 'type');
    if (admittedTypes.has(type)) refinementWires.push(snapshot(wire, type));
    else prior.push(wire);
  }
  const preservation = admitGoalPreservation(prior);
  // Match by address after admission to retain caller order and typed values.
  const original = new Map([...preservation.circuit.wires, ...refinementWires].map(wire => [wire.id, wire]));
  check(original.size === wires.length, 'duplicate wire address');
  const checked = schema.validate(refinementWires, { strictUnknownTypes: true, referenceWires: preservation.circuit.wires });
  check(checked.ok, checked.violations[0]?.kind);
  const circuit = new Circuit(wires.map(wire => original.get(own(wire, 'id'))));
  const receipts = circuit.byType(receiptType);
  check(receipts.length === 1, 'expected one refinement receipt');
  const [receipt] = receipts;
  const refinements = circuit.byType(refinementType);
  const steps = refinementWires.filter(wire => readStepTypes.has(wire.type));
  const blockers = circuit.byType(blockerType);
  const subgoals = circuit.byType(subgoalType);
  const turn = field(preservation.receipt, 'turn');
  check(field(receipt, 'preservation') === preservation.receipt.id && field(receipt, 'turn') === turn
    && sameMembership(attrValues(receipt, 'refinement'), ids(refinements))
    && sameMembership(refinements.map(wire => field(wire, 'obligation')), ids(preservation.obligations)),
  'receipt must cover each original obligation exactly once');
  for (const [slot, linked] of [['step', steps], ['blocker', blockers], ['provisional_subgoal', subgoals]]) {
    check(sameMembership(refinements.flatMap(wire => attrValues(wire, slot)), ids(linked)), 'refinement inventory mismatch: ' + slot);
  }
  const refined = refinements.filter(wire => field(wire, 'status') === 'refined');
  const status = !refinements.length ? preservation.status
    : !refined.length ? 'pending' : refinements.length === refined.length ? 'refined' : 'mixed';
  check(field(receipt, 'status') === status, 'receipt status disagrees with its refinements');
  const replayTypes = new Set(refinementReplay.values());
  const replayed = new Set(refinements.filter(wire => refinementReplay.has(field(wire, 'method'))
    || replayTypes.has(circuit.get(field(wire, 'step'))?.type)));
  if (replayed.size) {
    const projected = new Circuit(projectRefinementWires(preservation.circuit.wires));
    const expectedByOwner = new Map(projected.byType(refinementType).map(wire => [field(wire, 'obligation'), wire]));
    for (const refinement of replayed) {
      const expected = expectedByOwner.get(field(refinement, 'obligation'));
      const expectedStep = projected.get(field(expected, 'step'));
      const blockers = attrValues(refinement, 'blocker').map(id => circuit.get(id));
      const expectedBlockers = attrValues(expected, 'blocker').map(id => projected.get(id));
      check(expected && refinementReplay.has(field(expected, 'method'))
        && ['method', 'status', 'reason'].every(slot => field(expected, slot) === field(refinement, slot))
        && shape(expectedStep) === shape(circuit.get(field(refinement, 'step')))
        && sameMembership(blockers.map(shape), new Set(expectedBlockers.map(shape)))
        && !attrValues(refinement, 'provisional_subgoal').length,
      'record refinement changes the licensed scope or captured evidence');
    }
  }
  for (const refinement of refinements) {
    const obligation = circuit.get(field(refinement, 'obligation'));
    check(field(refinement, 'turn') === field(obligation, 'turn') && field(obligation, 'turn') === turn,
      'refinement cites another turn');
    if (replayed.has(refinement)) continue;
    if (field(refinement, 'status') === 'refined') admitRead(circuit, refinement, obligation);
    else admitPending(circuit, refinement, obligation);
  }
  const capabilityGaps = circuit.byType(capabilityGapType);
  if (capabilityGaps.length) {
    const expected = projectPlanningCapabilityGaps(circuit.wires.filter(wire => wire.type !== capabilityGapType));
    check(sameMembership(capabilityGaps.map(shape), new Set(expected.map(shape))),
      'capability gap changes the original obligation or its available evidence');
  }
  const informationPreparations = circuit.byType(informationPreparationType);
  if (informationPreparations.length) {
    const expected = projectInformationPreparations(circuit.wires.filter(wire => wire.type !== informationPreparationType));
    check(sameMembership(informationPreparations.map(shape), new Set(expected.map(shape))),
      'information preparation changes its original demand or scope');
  }
  return { circuit, receipt, refinements, steps, capabilityGaps, informationPreparations, status };
}

function shape(wire) {
  return wire && JSON.stringify([wire.type, Object.keys(wire.attrs).sort().map(slot =>
    [slot, wire.attrs[slot].map(token => JSON.stringify(readVal(token))).sort()])]);
}

function admitPending(circuit, refinement, obligation) {
  const references = attrValues(refinement, 'blocker').map(id => circuit.get(id));
  check(!field(refinement, 'step') && references.length
    && references.every(blocker => field(blocker, 'obligation') === obligation.id)
    && references.some(blocker => field(blocker, 'reason') === field(refinement, 'reason')),
  'pending refinement must retain its own blockers and reason');
  const candidate = circuit.get(field(obligation, 'candidate'));
  const method = field(refinement, 'method');
  check(!method || (method === 'provisional_composite'
    ? field(obligation, 'refinement') === 'composite_relationship' && field(candidate, 'activation') === 'unresolved'
    : method === 'observed_relation_read' && field(obligation, 'refinement') === 'information_question'
      && attrValues(obligation, 'relation_scope').length), 'pending method does not match its obligation');
  for (const blocker of references) admitBlocker(circuit, blocker, obligation, candidate);

  const supportedMembers = new Set(attrValues(candidate, 'request_form_clause'));
  const preservedRelations = new Set(['dependent_relation', 'coordination_relation'].flatMap(slot => attrValues(candidate, slot)));
  const members = new Set();
  for (const id of attrValues(refinement, 'provisional_subgoal')) {
    const subgoal = circuit.get(id);
    const clause = field(subgoal, 'clause');
    check(field(refinement, 'method') === 'provisional_composite'
      && field(subgoal, 'obligation') === obligation.id && field(subgoal, 'turn') === field(refinement, 'turn')
      && supportedMembers.has(clause) && !members.has(clause)
      && attrValues(subgoal, 'relation').every(relation => preservedRelations.has(relation))
      && attrValues(subgoal, 'nominal_qualifier').every(relation => attrValues(subgoal, 'relation').includes(relation))
      && attrValues(subgoal, 'owned_constraint').every(id => attrValues(obligation, 'owned_constraint').includes(id)
        && field(circuit.get(id), 'producer') === clause),
    'provisional subgoal cites evidence outside its own composite member');
    members.add(clause);
  }
}

function admitBlocker(circuit, blocker, obligation, candidate) {
  const goal = field(obligation, 'goal');
  const witness = circuit.get(field(blocker, 'witness'));
  const ownsScope = scope => field(scope, 'goal') === goal;
  const scopeOfRequest = request => circuit.get(field(circuit.get(request), 'scope'));
  const owners = new Map([
    ['sem.goal_role_alternative', wire => field(wire, 'goal') === goal],
    ['plan.goal_constraint_alternative', wire => field(wire, 'source') === obligation.id
      || attrValues(wire, 'target').includes(obligation.id)],
    ['sem.coordinated_goal_candidate', wire => wire.id === candidate.id],
    ['sem.syntax_goal_candidate', wire => wire.id === candidate.id],
    ['syntax.relation', wire => attrValues(candidate, 'dependent_relation').includes(wire.id)],
    ['plan.goal_gap', wire => field(wire, 'goal') === goal],
    ['sem.native_relation_scope', ownsScope],
    ['sem.native_relation_assessment', wire => ownsScope(circuit.get(field(wire, 'scope')))],
    ['sem.native_relation_receipt', wire => ownsScope(scopeOfRequest(field(wire, 'request')))],
  ]);
  check(!witness || owners.get(witness.type)?.(witness), 'blocker cites evidence from a different obligation');
  check(attrValues(blocker, 'evidence').every(id =>
    ownsScope(scopeOfRequest(field(circuit.get(id), 'request')))), 'blocker observes a different obligation');
}

function admitRead(circuit, refinement, obligation) {
  const step = circuit.get(field(refinement, 'step'));
  check(field(refinement, 'method') === 'observed_relation_read' && step
    && !field(refinement, 'reason') && !attrValues(refinement, 'blocker').length && !attrValues(refinement, 'provisional_subgoal').length
    && field(step, 'obligation') === obligation.id && field(step, 'turn') === field(obligation, 'turn')
    && field(obligation, 'refinement') === 'information_question',
  'refined read must cite its own available information obligation');

  const goal = field(obligation, 'goal');
  const candidate = circuit.get(field(obligation, 'candidate'));
  check(!attrValues(candidate, 'dependent_relation').length && !field(candidate, 'predicate_status')
    && !circuit.byType('sem.goal_role_alternative').some(wire => field(wire, 'goal') === goal && field(wire, 'activation') === 'unresolved')
    && !circuit.byType('plan.goal_constraint_alternative').some(wire =>
      field(wire, 'source') === obligation.id || attrValues(wire, 'target').includes(obligation.id)),
  'read has unresolved activation or response scope');

  const scope = circuit.get(field(step, 'scope'));
  const scopes = circuit.byType('sem.native_relation_scope').filter(wire => field(wire, 'goal') === goal);
  check(sameMembership(attrValues(obligation, 'relation_scope'), new Set([scope.id]))
    && sameMembership(scopes.map(wire => wire.id), new Set([scope.id])),
  'read scope does not uniquely belong to the obligation');
  const assessments = circuit.byType('sem.native_relation_assessment').filter(wire => field(wire, 'scope') === scope.id);
  check(assessments.length === 1 && assessments[0].id === field(step, 'assessment')
    && field(assessments[0], 'status') === 'supported', 'read requires unique supported assessment');

  const demand = circuit.get(field(step, 'value_demand'));
  const matrixDemands = circuit.byType('sem.information_demand').filter(wire =>
    field(wire, 'goal') === goal && field(wire, 'clause') === field(obligation, 'clause') && field(wire, 'scope') === 'matrix');
  check(matrixDemands.length === 1 && matrixDemands[0].id === demand.id && field(demand, 'kind') === 'value'
    && attrValues(obligation, 'information_demand').includes(demand.id),
  'read destination requires its own matrix value demand');

  const requests = ids(circuit.byType('sem.native_relation_request').filter(wire => field(wire, 'scope') === scope.id));
  check(!circuit.byType('sem.native_relation_receipt').some(wire =>
    requests.has(field(wire, 'request')) && field(wire, 'status') === 'budget_exceeded'), 'read has unresolved knowledge budget');
  const evidence = circuit.byType('sem.native_relation_evidence').filter(wire => requests.has(field(wire, 'request')));
  const source = circuit.get(field(scope, 'lexeme'));
  const orientation = circuit.get(field(scope, 'orientation'));
  check(hasNativeRelationOrientation(source, orientation), 'read scope lacks an installed orientation');
  const subject = field(step, 'subject');
  const predicate = field(step, 'predicate');
  check(predicate === field(source, 'predicate') && sameMembership(attrValues(step, 'evidence'), ids(evidence))
    && sameMembership(attrValues(step, 'edge'), new Set(evidence.map(wire => field(wire, 'edge')))),
  'read evidence, edges or predicate differ from its scoped observations');
  for (const proof of evidence) {
    const receipt = circuit.get(field(proof, 'receipt'));
    const edge = circuit.get(field(proof, 'edge'));
    check(field(receipt, 'request') === field(proof, 'request') && field(receipt, 'status') === 'supported'
      && field(receipt, 'subject') === subject && attrValues(receipt, 'edge').includes(edge.id)
      && field(edge, 'subject') === subject && field(edge, 'predicate') === predicate && field(edge, 'source') === field(source, 'source'),
    'captured observation disagrees with its receipt, subject, predicate or source');
  }
}
