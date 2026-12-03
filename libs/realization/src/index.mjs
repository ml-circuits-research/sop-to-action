import { defineStageLibrary } from '../../kernel/src/strategy.mjs';

export const realization = defineStageLibrary('realization', ['result_to_reply', 'realization']);

export { realizeNativeObservations } from './native-observations.mjs';
