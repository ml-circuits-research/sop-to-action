import { defineStageLibrary } from '../../kernel/src/strategy.mjs';

export const lowering = defineStageLibrary('lowering', ['plan_to_tool']);
