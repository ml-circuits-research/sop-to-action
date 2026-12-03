import { defineStageLibrary } from '../../kernel/src/strategy.mjs';

export const planning = defineStageLibrary('planning', ['syntax_to_plan', 'plan_refinement']);

export { admitPlanningArguments } from './argument-admission.mjs';
export { requestPlanningArguments } from './argument-requests.mjs';
