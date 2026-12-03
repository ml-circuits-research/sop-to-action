import { projectParticipantOptions } from './participant-options.mjs';
import { nativeSemanticStrategy } from './native-strategies.mjs';
import { dataValue } from './syntax-goals.mjs';

const optionNames = new Set(['strategy', 'priorFrames']);

/** Interpret native formalizer wires and typed context. */
export function interpretSemanticGoals(semanticCircuit, options = {}) {
  const fields = Object.getOwnPropertyDescriptors(options);
  if (Reflect.ownKeys(fields).some(key => !optionNames.has(key))) {
    throw new TypeError('Semantic interpretation accepts only a native strategy and typed context');
  }
  const strategy = fields.strategy ? dataValue(fields.strategy) : undefined;
  const policy = nativeSemanticStrategy(strategy);
  const priorFrames = fields.priorFrames ? dataValue(fields.priorFrames) : undefined;
  return { ...projectParticipantOptions(semanticCircuit, { priorFrames, linkedLocalContexts: policy.linkedLocalContexts }),
    strategy: policy.name };
}
