import { defineStageLibrary } from '../../kernel/src/strategy.mjs';

export const execution = defineStageLibrary('execution', ['tool_execution', 'effect_verification']);
