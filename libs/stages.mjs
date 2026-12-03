import { executeWireStage } from './kernel/src/wire-stages.mjs';
import { executeWaves } from './kernel/src/wave-executor.mjs';
import { semantics } from './semantics/src/index.mjs';
import { completion } from './completion/src/index.mjs';
import { planning } from './planning/src/index.mjs';
import { lowering } from './lowering/src/index.mjs';
import { execution } from './execution/src/index.mjs';
import { realization } from './realization/src/index.mjs';
import { memory } from './memory/src/index.mjs';

const libraries = [semantics, completion, planning, lowering, execution, realization, memory];
const byName = new Map(libraries.map(library => [library.name, library]));
const byStage = new Map();
for (const library of libraries) {
  for (const stage of library.stages) {
    if (byStage.has(stage)) throw new Error('Duplicate library ownership for stage ' + stage);
    byStage.set(stage, library);
  }
}

const programFields = new Set(['ruleWorlds', 'contextWorlds', 'bindingWorlds']);
const worldPath = /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.sop$/u;

function record(value) {
  return value !== null && typeof value === 'object'
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function normalizeProgram(program, name) {
  if (program === undefined) return undefined;
  if (!record(program) || !Object.keys(program).length) {
    throw new TypeError('Invalid strategy program for ' + name);
  }
  return Object.freeze(Object.fromEntries(Object.entries(program).map(([stage, declaration]) => {
    const owned = byStage.get(stage);
    if (!owned || (stage !== name && owned.name !== name)) {
      throw new Error('Strategy ' + name + ' cannot override program for ' + stage);
    }
    if (!record(declaration) || !Object.keys(declaration).length) {
      throw new TypeError('Invalid strategy program for ' + stage);
    }
    const worlds = Object.entries(declaration).map(([field, paths]) => {
      if (!programFields.has(field) || !Array.isArray(paths) || (field === 'ruleWorlds' && !paths.length)
          || [...paths].some(path => typeof path !== 'string' || !worldPath.test(path))
          || new Set(paths).size !== paths.length) {
        throw new TypeError('Invalid strategy ' + field + ' for ' + stage);
      }
      return [field, Object.freeze([...paths])];
    });
    return [stage, Object.freeze(Object.fromEntries(worlds))];
  })));
}

export function createStageStrategies(overrides = {}) {
  const selected = new Map();
  for (const [name, strategy] of Object.entries(overrides)) {
    if (!byName.has(name) && !byStage.has(name)) throw new Error('Unknown stage library or stage ' + name);
    if (!record(strategy) || typeof strategy.id !== 'string' || !strategy.id.trim()
        || (strategy.executeWaves === undefined ? strategy.program === undefined : typeof strategy.executeWaves !== 'function')) {
      throw new TypeError('Invalid strategy for stage library ' + name);
    }
    const program = normalizeProgram(strategy.program, name);
    selected.set(name, Object.freeze({
      id: strategy.id,
      executeWaves: strategy.executeWaves ?? executeWaves,
      ...(program && { program }),
    }));
  }

  function owner(stageName) {
    const library = byStage.get(stageName);
    if (!library) throw new Error('No library owns stage ' + stageName);
    return library.name;
  }

  function libraryStrategy(name) {
    const library = byName.get(name);
    if (!library) throw new Error('Unknown stage library ' + name);
    return selected.get(name) ?? library.reference;
  }

  function strategy(stageName) {
    return selected.get(stageName) ?? libraryStrategy(owner(stageName));
  }

  return Object.freeze({
    owner,
    strategy,
    libraryStrategy,
    program(stageName) {
      return strategy(stageName).program?.[stageName];
    },
    execute({ input, stage, registry, options }) {
      const implementation = strategy(stage.name);
      return executeWireStage(input, stage, registry, { ...options, waveStrategy: implementation.executeWaves });
    },
  });
}
