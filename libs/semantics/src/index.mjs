import { defineStageLibrary } from '../../kernel/src/strategy.mjs';

export const semantics = defineStageLibrary('semantics', ['source_analysis', 'syntax_to_semantics', 'expression_analysis', 'expression_validation']);

export { projectCommandCandidates } from './command-candidate.mjs';
export { projectCommandRoles } from './command-roles.mjs';
export { semanticGoalCircuits } from './goal-circuits.mjs';
export { projectQuestionGoals } from './question-goals.mjs';
export { interpretSemanticGoals } from './interpret-goals.mjs';
export { projectNativeRelationEvidence } from './native-relation-evidence.mjs';
export { createNativeSemanticSession, projectNativeSemanticTurn } from './native-session.mjs';
export { interpretScopedSemanticGoals } from './scoped-goals.mjs';
export { projectNativeEventFrames } from './native-event-frames.mjs';
export { projectNativeEventRolePreferences } from './native-event-role-preferences.mjs';
export { projectNativeRecordEvidence } from './native-record-evidence.mjs';
