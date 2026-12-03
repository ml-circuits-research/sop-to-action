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
const schema = new SchemaValidator([knowledge('schema/planning/native-refinement')]);
const receiptType = 'plan.refinement_receipt';
const refinementType = 'plan.goal_refinement';
const stepType = 'plan.declarative_read_step';
const subgoalType = 'plan.provisional_subgoal';
const outputTypes = new Set([receiptType, refinementType, stepType, subgoalType, 'plan.refinement_blocker']);

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid A4 refinement: ' + message);
}

function validate(wires, referenceWires = []) {
  const { ok, violations } = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(ok, violations[0]?.kind);
}

validate(policy);
for (const slot of ['rank', 'reason']) {
  check(new Set(policy.map(wire => attrFirst(wire, slot))).size === policy.length, 'ambiguous blocker policy');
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
  const reserved = new Set(ids);
  const installedPolicy = policy.map(wire => {
    let id = wire.id;
    while (reserved.has(id)) id += '.policy';
    reserved.add(id);
    return id === wire.id ? wire : { ...wire, id };
  });
  const { firings } = runGraphProgram([...wires, ...installedPolicy], rules, { addressScope: 'native_refinement' });
  const produced = firings.flatMap(firing => firing.produced.filter(wire => outputTypes.has(wire.type)));
  check(produced.every(wire => !ids.has(wire.id)), 'generated address conflicts with A3 evidence');
  validate(produced, wires);
  const circuit = new Circuit([...wires, ...produced]);
  const receipts = circuit.byType(receiptType);
  const [receipt] = receipts;
  const refinements = circuit.byType(refinementType);
  const steps = circuit.byType(stepType);
  const provisionalSubgoals = circuit.byType(subgoalType);
  const covered = new Set(refinements.map(wire => attrFirst(wire, 'obligation')));
  check(receipts.length === 1 && refinements.length === covered.size
    && preservation.obligations.length === covered.size && preservation.obligations.every(wire => covered.has(wire.id))
    && attrValues(receipt, 'refinement').length === refinements.length, 'projection must account for every obligation exactly once');
  return { status: attrFirst(receipt, 'status'), receipt, refinements, steps, provisionalSubgoals, circuit };
}
