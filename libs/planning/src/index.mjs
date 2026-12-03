import { defineStageLibrary } from '../../kernel/src/strategy.mjs';

export const planning = defineStageLibrary('planning', ['syntax_to_plan', 'plan_refinement']);
