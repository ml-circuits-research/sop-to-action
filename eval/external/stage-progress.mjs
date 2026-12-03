import { loadWireStages } from '../../src/core/wire-stages.mjs';

export const installedStageOrder = [...loadWireStages(new URL('../../knowledge/stages/program.sop', import.meta.url)).keys()];

// Older traces did not record the manifest's optional-output contract.
const legacyAdvisory = new Set(['syntax_to_semantics', 'session_export']);
const optional = (stage, name) => typeof stage?.optionalOutput === 'boolean'
  ? stage.optionalOutput : legacyAdvisory.has(name);

export function recordedStageOrder(run) {
  if (Array.isArray(run.stageOrder) && run.stageOrder.length) return run.stageOrder;
  let longest = [];
  for (const { transcript } of run.results) {
    for (const { stages } of transcript) {
      if (stages?.length > longest.length) longest = stages.map(({ name }) => name);
    }
  }
  return longest;
}

function bucket(stageOrder, advisory) {
  const observedAdvisories = stageOrder.filter(name => advisory.has(name));
  return {
    turns: 0, through: Object.fromEntries(stageOrder.map(name => [name, 0])), firstStop: {}, complete: 0,
    firstStopPredecessor: {},
    ...(observedAdvisories.length && { advisory: Object.fromEntries(observedAdvisories.map(name => [
      name, { nonempty: 0, empty: 0, unobserved: 0, interrupted: {} },
    ])) }),
  };
}

function observeAdvisory(bucket, name, stage) {
  const counts = bucket.advisory[name];
  if (stage === 'empty' || stage === 'nonempty' || stage === 'unobserved') counts[stage]++;
  else counts.interrupted[stage] = (counts.interrupted[stage] ?? 0) + 1;
}

function boundary(stage, name) {
  if (stage?.name !== name || !stage?.status || stage.status === 'unreported') return 'unobserved';
  if (stage.status !== 'quiescent') return stage.status;
  if (!Number.isSafeInteger(stage.outputCount) || stage.outputCount < 0) return 'unobserved';
  return stage.outputCount === 0 ? 'empty' : 'nonempty';
}

function precedingOutput(stages, order, stopIndex) {
  const name = order[stopIndex - 1];
  if (!name) return { name: null, state: 'noPredecessor' };
  const stage = stages?.[stopIndex - 1];
  if (stage?.name !== name || !Array.isArray(stage.outputTypes)
      || !Number.isSafeInteger(stage.outputCount) || stage.outputCount < 0) {
    return { name, state: 'unobserved' };
  }
  const types = new Set();
  for (const type of stage.outputTypes) {
    if (typeof type !== 'string' || !type.trim()) return { name, state: 'unobserved' };
    types.add(type);
  }
  if (types.size > stage.outputCount || (types.size === 0 && stage.outputCount > 0)) {
    return { name, state: 'unobserved' };
  }
  return { name, state: types.size ? 'nonempty' : 'empty', types };
}

function observe(bucket, through, stop, preceding) {
  bucket.turns++;
  for (const name of through) bucket.through[name]++;
  if (!stop) {
    bucket.complete++;
    return;
  }
  bucket.firstStop[stop] = (bucket.firstStop[stop] ?? 0) + 1;
  const counts = bucket.firstStopPredecessor[stop] ??= {
    stage: preceding.name, nonempty: 0, empty: 0, unobserved: 0, noPredecessor: 0, types: {},
  };
  counts[preceding.state]++;
  for (const type of preceding.types ?? []) counts.types[type] = (counts.types[type] ?? 0) + 1;
}

// Advisory emptiness permits planning to continue. Required empty stages stop
// progress even if the unsupported reply later renders successfully.
export function stageProgress(results, stageOrder = installedStageOrder) {
  const advisory = new Set(legacyAdvisory);
  for (const { transcript } of results) for (const turn of transcript) {
    for (const stage of turn.stages ?? []) if (stage.optionalOutput === true) advisory.add(stage.name);
  }
  const all = bucket(stageOrder, advisory);
  const advisories = [...stageOrder.entries()].filter(([, name]) => advisory.has(name));
  const byCategory = new Map();
  for (const { category = 'unclassified', transcript } of results) {
    if (!byCategory.has(category)) byCategory.set(category, bucket(stageOrder, advisory));
    for (const turn of transcript) {
      const through = [];
      let stop = stageOrder.length ? undefined : 'stages/unobserved';
      let stopIndex = 0;
      const categoryBucket = byCategory.get(category);
      for (const [index, name] of advisories) {
        const observation = boundary(turn.stages?.[index], name);
        observeAdvisory(all, name, observation);
        observeAdvisory(categoryBucket, name, observation);
      }
      for (const [index, name] of stageOrder.entries()) {
        const observation = boundary(turn.stages?.[index], name);
        if (observation === 'nonempty') through.push(name);
        else if (!(optional(turn.stages?.[index], name) && observation === 'empty')) {
          stop = name + '/' + observation;
          stopIndex = index;
          break;
        }
      }
      const preceding = stop && precedingOutput(turn.stages, stageOrder, stopIndex);
      observe(all, through, stop, preceding);
      observe(categoryBucket, through, stop, preceding);
    }
  }
  return { stageOrder, all, byCategory: Object.fromEntries(byCategory) };
}
