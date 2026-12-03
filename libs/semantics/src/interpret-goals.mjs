import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';
import { projectCommandCandidates } from './command-candidate.mjs';
import { projectCommandRoles } from './command-roles.mjs';
import { semanticGoalCircuits } from './goal-circuits.mjs';
import { projectInterpretationOutcome } from './interpretation-outcome.mjs';
import { projectQuestionGoals } from './question-goals.mjs';

function evidenceFirstRoles(commands) {
  const projected = projectCommandRoles(commands, { grouping: 'evidence_first' });
  const referenced = new Set(semanticGoalCircuits(projected).flatMap(slice => slice.wires.map(wire => wire.id)));
  return new Circuit(projected.wires.filter(wire => commands.get(wire.id) || referenced.has(wire.id)));
}

export function interpretSemanticGoals(semanticCircuit, { strategy = 'evidence-first', preference } = {}) {
  if (strategy !== 'evidence-first' && strategy !== 'baseline' && strategy !== 'linguistic-frames') {
    throw new TypeError('Unknown semantic goal strategy: ' + strategy);
  }
  if (strategy !== 'linguistic-frames' && preference !== undefined) {
    throw new TypeError('Frame preferences require the linguistic-frames semantic goal strategy');
  }

  const input = Array.isArray(semanticCircuit) ? semanticCircuit : semanticCircuit.wires;
  const commands = projectCommandCandidates(input);
  const roles = strategy === 'evidence-first' ? evidenceFirstRoles(commands)
    : projectCommandRoles(commands, strategy === 'baseline' ? { catalog: [] } : { preference });
  const circuit = projectInterpretationOutcome(projectQuestionGoals(roles));
  const [outcome] = circuit.byType('sem.interpretation_outcome');
  const roots = circuit.byType('sem.request_goal');
  return {
    status: attrFirst(outcome, 'status'),
    outcome,
    circuit,
    roots,
    goalCircuits: semanticGoalCircuits(circuit),
  };
}
