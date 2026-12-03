import { defineStageLibrary } from '../../kernel/src/strategy.mjs';

export const execution = defineStageLibrary('execution', ['tool_execution', 'effect_verification']);

export { executeNativeObservations } from './native-observations.mjs';
