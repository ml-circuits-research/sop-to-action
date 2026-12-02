import { loadWireStages } from '../../src/core/wire-stages.mjs';

export const installedStageOrder = [...loadWireStages(new URL('../../knowledge/stages/program.sop', import.meta.url)).keys()];

const advisory = new Set(['syntax_to_semantics', 'session_export']);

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

function bucket(stageOrder) {
  const observedAdvisories = stageOrder.filter(name => advisory.has(name));
  return {
    turns: 0, through: Object.fromEntries(stageOrder.map(name => [name, 0])), firstStop: {}, complete: 0,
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

function observe(bucket, through, stop) {
  bucket.turns++;
  for (const name of through) bucket.through[name]++;
  if (stop) bucket.firstStop[stop] = (bucket.firstStop[stop] ?? 0) + 1;
  else bucket.complete++;
}

// Advisory emptiness permits planning to continue. Required empty stages stop
// progress even if the unsupported reply later renders successfully.
export function stageProgress(results, stageOrder = installedStageOrder) {
  const all = bucket(stageOrder);
  const advisories = [...stageOrder.entries()].filter(([, name]) => advisory.has(name));
  const byCategory = new Map();
  for (const { category = 'unclassified', transcript } of results) {
    if (!byCategory.has(category)) byCategory.set(category, bucket(stageOrder));
    for (const turn of transcript) {
      const through = [];
      let stop = stageOrder.length ? undefined : 'stages/unobserved';
      const categoryBucket = byCategory.get(category);
      for (const [index, name] of advisories) {
        const observation = boundary(turn.stages?.[index], name);
        observeAdvisory(all, name, observation);
        observeAdvisory(categoryBucket, name, observation);
      }
      for (const [index, name] of stageOrder.entries()) {
        const observation = boundary(turn.stages?.[index], name);
        if (observation === 'nonempty') through.push(name);
        else if (!(advisory.has(name) && observation === 'empty')) {
          stop = name + '/' + observation;
          break;
        }
      }
      observe(all, through, stop);
      observe(categoryBucket, through, stop);
    }
  }
  return { stageOrder, all, byCategory: Object.fromEntries(byCategory) };
}
