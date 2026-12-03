import { executeWaves } from './wave-executor.mjs';

export function defineStageLibrary(name, stages) {
  return Object.freeze({
    name,
    stages: Object.freeze([...stages]),
    reference: Object.freeze({ id: name + '.node', executeWaves }),
  });
}
