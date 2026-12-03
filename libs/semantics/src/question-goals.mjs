import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';

const rules = loadGraphRules(new URL('../../../knowledge/stages/question-goals/rules.sop', import.meta.url));
const schema = new SchemaValidator([
  new URL('../../../knowledge/schema/semantic/command-roles.sop', import.meta.url),
  new URL('../../../knowledge/schema/semantic/question-goal.sop', import.meta.url),
]);
const projected = new Set(['sem.question_candidate', 'sem.question_relation']);
const internal = new Set([
  'ground.question_scope', 'ground.question_opening', 'ground.question_verb', 'ground.question_subject',
  'ground.question_nominal_scope', 'ground.question_nominal', 'ground.question_owner',
  'ground.question_target', 'ground.question_direct_target', 'ground.question_mention',
  'ground.question_modal_use', 'ground.question_intent', 'ground.question_mention_owner',
  'ground.question_property_role',
]);

// Consume a trusted current-turn syntax-to-semantics circuit, optionally
// carrying goals already projected by the command stage.
export function projectQuestionGoals(circuit) {
  const input = Array.isArray(circuit) ? circuit : circuit.wires;
  if (input.some(({ type }) => projected.has(type) || internal.has(type))) {
    throw new TypeError('Question projections are derived by this entry');
  }
  const { wires } = runGraphProgram(input, rules, { addressScope: 'question_goals' });
  const existing = new Set(input.map(wire => wire.id));
  const added = wires.filter(wire => !existing.has(wire.id) && !internal.has(wire.type));
  const checked = schema.validate(added, { strictUnknownTypes: true, referenceWires: wires });
  if (!checked.ok) throw new TypeError('Invalid question goal circuit: ' + JSON.stringify(checked.violations[0]));
  return new Circuit([...input, ...added]);
}
