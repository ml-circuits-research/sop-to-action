import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { hasNativeRelationOrientation } from '../../semantics/src/native-property-catalog.mjs';
import { admitGoalPreservation } from './goal-preservation-contract.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const rules = loadGraphRules(knowledge('stages/native-refinement/rules'));
const policy = parseSop(readFileSync(knowledge('stages/native-refinement/policy'), 'utf8'));
const gapRules = loadGraphRules(knowledge('stages/native-capability-gaps/planning'));
const schema = new SchemaValidator([knowledge('schema/planning/native-refinement'), knowledge('schema/planning/native-capability-gaps')]);
export const capabilityGapType = 'plan.capability_gap';
const receiptType = 'plan.refinement_receipt';
const refinementType = 'plan.goal_refinement';
export const readStepTypes = new Set(['plan.declarative_read_step', 'plan.captured_record_step']);
const subgoalType = 'plan.provisional_subgoal';
const outputTypes = new Set([receiptType, refinementType, ...readStepTypes, subgoalType, 'plan.refinement_blocker']);

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid A4 refinement: ' + message);
}

function validate(wires, referenceWires = []) {
  const { ok, violations } = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(ok, violations[0]?.kind);
}

validate(policy);
const priorities = policy.filter(wire => wire.type === 'plan.native_refinement_priority');
export const refinementReplay = new Map(policy.filter(wire => wire.type === 'plan.native_refinement_replay')
  .map(wire => [attrFirst(wire, 'method'), attrFirst(wire, 'step_type')]));
for (const slot of ['rank', 'reason']) {
  check(new Set(priorities.map(wire => attrFirst(wire, slot))).size === priorities.length, 'ambiguous blocker policy');
}

export function projectRefinementWires(wires) {
  const reserved = new Set(wires.map(wire => wire.id));
  const installedPolicy = policy.map(wire => {
    let id = wire.id;
    while (reserved.has(id)) id += '.policy';
    reserved.add(id);
    return id === wire.id ? wire : { ...wire, id };
  });
  const { firings } = runGraphProgram([...wires, ...installedPolicy], rules, { addressScope: 'native_refinement' });
  return firings.flatMap(firing => firing.produced.filter(wire => outputTypes.has(wire.type)));
}

export function projectPlanningCapabilityGaps(wires) {
  const { firings } = runGraphProgram(wires, gapRules, { addressScope: 'planning_capability_gaps' });
  return firings.flatMap(firing => firing.produced);
}

/** Refine a verified native planning handoff into advisory evidence and pending work. */
export function refinePlanningGoals(source) {
  const preservation = admitGoalPreservation(source);
  const wires = preservation.circuit.wires;
  for (const scope of preservation.circuit.byType('sem.native_relation_scope')) {
    const lexeme = preservation.circuit.get(attrFirst(scope, 'lexeme'));
    const orientation = preservation.circuit.get(attrFirst(scope, 'orientation'));
    check(hasNativeRelationOrientation(lexeme, orientation), 'relation scope lacks an installed orientation');
  }
  const ids = new Set(wires.map(wire => wire.id));
  const refinementWires = projectRefinementWires(wires);
  const capabilityGaps = projectPlanningCapabilityGaps([...wires, ...refinementWires]);
  const produced = [...refinementWires, ...capabilityGaps];
  check(produced.every(wire => !ids.has(wire.id)), 'generated address conflicts with A3 evidence');
  validate(produced, wires);
  const circuit = new Circuit([...wires, ...produced]);
  const receipts = circuit.byType(receiptType);
  const [receipt] = receipts;
  const refinements = circuit.byType(refinementType);
  const steps = circuit.wires.filter(wire => readStepTypes.has(wire.type));
  const provisionalSubgoals = circuit.byType(subgoalType);
  const covered = new Set(refinements.map(wire => attrFirst(wire, 'obligation')));
  check(receipts.length === 1 && refinements.length === covered.size
    && preservation.obligations.length === covered.size && preservation.obligations.every(wire => covered.has(wire.id))
    && attrValues(receipt, 'refinement').length === refinements.length, 'projection must account for every obligation exactly once');
  return { status: attrFirst(receipt, 'status'), receipt, refinements, steps, provisionalSubgoals, capabilityGaps, circuit };
}
