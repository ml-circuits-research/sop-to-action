import { isDeepStrictEqual } from 'node:util';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';
import { projectCommandCandidates } from './command-candidate.mjs';
import { projectCommandRoles } from './command-roles.mjs';
import { semanticGoalCircuits } from './goal-circuits.mjs';
import { governingArgumentType, projectGoverningArguments } from './governing-arguments.mjs';
import { interpretGoverningSemanticGoals } from './governing-goals.mjs';
import { projectInterpretationOutcome } from './interpretation-outcome.mjs';
import { isNominalQuantifierProjection, projectNominalQuantifiers } from './nominal-quantifiers.mjs';
import { projectQuestionGoals } from './question-goals.mjs';

const governingGoalRules = loadGraphRules(new URL('../../../knowledge/stages/governing-goals/request-goal.sop', import.meta.url));
const outcomeType = 'sem.interpretation_outcome';
const governingTypes = new Set(['sem.governing_request', 'sem.governing_dependent', governingArgumentType]);

function evidenceFirstRoles(commands) {
  const projected = projectCommandRoles(commands, { grouping: 'evidence_first' });
  const referenced = new Set(semanticGoalCircuits(projected).flatMap(slice => slice.wires.map(wire => wire.id)));
  return new Circuit(projected.wires.filter(wire => commands.get(wire.id) || referenced.has(wire.id)));
}

function summarize(circuit) {
  const [outcome] = circuit.byType(outcomeType);
  return {
    status: attrFirst(outcome, 'status'),
    outcome,
    circuit,
    roots: circuit.byType('sem.request_goal'),
    goalCircuits: semanticGoalCircuits(circuit),
  };
}

function projectCanonical(input, strategy, preference) {
  const commands = projectCommandCandidates(input);
  const roles = strategy === 'evidence-first' ? evidenceFirstRoles(commands)
    : projectCommandRoles(commands, strategy === 'baseline' ? { catalog: [] } : { preference });
  return summarize(projectInterpretationOutcome(projectQuestionGoals(roles)));
}

function projectGoverningFallback(input, includeArguments) {
  const canonical = projectCanonical(input, 'evidence-first');
  if (canonical.status !== 'no_licensed_goal') return canonical;
  const governing = interpretGoverningSemanticGoals(input);
  if (!governing.roots.length) return canonical;
  const evidence = includeArguments ? projectGoverningArguments(governing.circuit.wires) : governing.circuit.wires;
  const seed = [...canonical.circuit.wires.filter(wire => wire.type !== outcomeType), ...evidence.slice(input.length)];
  const { wires } = runGraphProgram(seed, governingGoalRules, { addressScope: 'governing_fallback' });
  const result = summarize(projectInterpretationOutcome(wires));
  if (result.roots.length !== governing.roots.length) {
    throw new TypeError('Missing common goal for governing evidence');
  }
  return result;
}

function isGoverningProjection(wire, candidateIds) {
  return governingTypes.has(wire.type) || wire.type === outcomeType
    || (wire.type === 'sem.request_goal' && candidateIds.has(attrFirst(wire, 'candidate')));
}

function governingFallback(input, includeArguments) {
  if (!input.some(wire => governingTypes.has(wire.type))) return projectGoverningFallback(input, includeArguments);
  // Verify previously returned governing evidence and its outcome by deriving
  // them from the same original reader circuit.
  const candidates = new Set(input.filter(wire => wire.type === 'sem.governing_request').map(wire => wire.id));
  const projected = wire => isGoverningProjection(wire, candidates);
  const original = input.filter(wire => !projected(wire));
  const result = projectGoverningFallback(original, includeArguments);
  if (!isDeepStrictEqual(input.filter(projected), result.circuit.wires.slice(original.length))) {
    throw new TypeError('Invalid or conflicting governing goal projection');
  }
  return result;
}

export function interpretLegacySemanticGoals(semanticCircuit, { strategy = 'evidence-first', preference, quantifiers = false } = {}) {
  if (!['evidence-first', 'baseline', 'linguistic-frames', 'governing-fallback', 'governing-arguments'].includes(strategy)) {
    throw new TypeError('Unknown semantic goal strategy: ' + strategy);
  }
  if (strategy !== 'linguistic-frames' && preference !== undefined) {
    throw new TypeError('Frame preferences require the linguistic-frames semantic goal strategy');
  }

  if (typeof quantifiers !== 'boolean') throw new TypeError('The quantifiers option must be a boolean');
  const input = Array.isArray(semanticCircuit) ? semanticCircuit : semanticCircuit.wires;
  if (quantifiers && input.some(isNominalQuantifierProjection)) {
    return summarize(projectInterpretationOutcome(input));
  }
  const interpreted = strategy === 'governing-fallback' || strategy === 'governing-arguments'
    ? governingFallback(input, strategy === 'governing-arguments')
    : projectCanonical(input, strategy, preference);
  if (!quantifiers) return interpreted;
  const source = interpreted.circuit.wires;
  const quantified = projectNominalQuantifiers(source);
  return quantified === source ? interpreted : summarize(projectInterpretationOutcome(quantified));
}
