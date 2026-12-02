import { loadWireStages } from '../../src/core/wire-stages.mjs';

export const installedStageOrder = [...loadWireStages(new URL('../../knowledge/stages/program.sop', import.meta.url)).keys()];

function bucket(stageOrder) {
  return { turns: 0, through: Object.fromEntries(stageOrder.map(name => [name, 0])), firstStop: {}, complete: 0 };
}

function observe(bucket, through, stop) {
  bucket.turns++;
  for (const name of through) bucket.through[name]++;
  if (stop) bucket.firstStop[stop] = (bucket.firstStop[stop] ?? 0) + 1;
  else bucket.complete++;
}

// "Through" counts a continuous prefix of completed stages with observable output.
// The unsupported reply can still render successfully after an empty planning stage.
export function stageProgress(results, stageOrder = installedStageOrder) {
  const all = bucket(stageOrder);
  const byCategory = new Map();
  for (const { category = 'unclassified', transcript } of results) {
    if (!byCategory.has(category)) byCategory.set(category, bucket(stageOrder));
    for (const turn of transcript) {
      const through = [];
      let stop;
      for (const [index, name] of stageOrder.entries()) {
        const stage = turn.stages?.[index];
        if (stage?.name !== name || !stage.status || stage.status === 'unreported') stop = name + '/unobserved';
        else if (stage.status !== 'quiescent') stop = name + '/' + stage.status;
        else if (!Number.isSafeInteger(stage.outputCount) || stage.outputCount < 0) stop = name + '/unobserved';
        else if (stage.outputCount === 0) stop = name + '/empty';
        if (stop) break;
        through.push(name);
      }
      observe(all, through, stop);
      observe(byCategory.get(category), through, stop);
    }
  }
  return { stageOrder, all, byCategory: Object.fromEntries(byCategory) };
}
