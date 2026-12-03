import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';
import { dataArray, dataValue } from '../../semantics/src/syntax-goals.mjs';
import { recordAttachments } from './goal-record-evidence.mjs';
import {
  alternativeType, obligationType, receiptType, outputTypes, policy, check, validate, snapshot, sameMembership, checkScope,
} from './goal-preservation-contract.mjs';

const rules = loadGraphRules(new URL('../../../knowledge/stages/goal-preservation/rules.sop', import.meta.url));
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
  ['event_frame', 'sem.native_event_frame'],
  ['event_role', 'sem.native_event_role'],
  ['event_role_preference', 'sem.native_event_role_preference'],
  ...recordAttachments,
];

/** Preserve one typed A2 interpretation as open planning obligations. */
export function preserveSemanticGoals(source) {
  const input = Array.isArray(source) ? source : dataValue(source && Object.getOwnPropertyDescriptor(source, 'wires'));
  const wires = dataArray(input).map(wire => snapshot(wire));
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
  const producedById = new Map();
  for (const firing of firings) {
    for (const wire of firing.produced) if (outputTypes.has(wire.type)) producedById.set(wire.id, wire);
  }
  const produced = [...producedById.values()];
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
