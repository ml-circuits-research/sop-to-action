import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadStageCases } from './markdown.mjs';
import { createStageRunner } from './runner.mjs';

const timingPhases = ['compileMs', 'prepareMs', 'transformMs', 'checkMs'];

function timingTotals() {
  return { compiledContexts: 0, cacheHits: 0, compileMs: 0, prepareMs: 0, transformMs: 0, checkMs: 0 };
}

function addTiming(target, timing) {
  if (timing.compiledContext) target.compiledContexts++;
  if (timing.cacheHit) target.cacheHits++;
  for (const phase of timingPhases) target[phase] += timing[phase] ?? 0;
}

export function summarizeTiming(results) {
  const totals = timingTotals();
  const byStage = new Map();
  for (const { stage, timing } of results) {
    if (!timing) continue;
    if (!byStage.has(stage)) byStage.set(stage, { stage, ...timingTotals(), transforms: 0, warm: [] });
    const counters = byStage.get(stage);
    addTiming(totals, timing);
    addTiming(counters, timing);
    if (timing.transformMs !== undefined) {
      counters.transforms++;
      if (timing.cacheHit) counters.warm.push(timing.transformMs);
    }
  }
  return {
    ...totals,
    stages: [...byStage.values()].map(({ warm, ...stage }) => {
      warm.sort((a, b) => a - b);
      return { ...stage, warmTransforms: warm.length,
        warmP50Ms: warm[Math.ceil(warm.length * 0.50) - 1] ?? null,
        warmP95Ms: warm[Math.ceil(warm.length * 0.95) - 1] ?? null };
    }),
  };
}

export function runStageCorpus(fixtures = loadStageCases(), options) {
  const runner = createStageRunner(options);
  const results = fixtures.map(fixture => runner.run(fixture));
  const stages = new Map();
  let passed = 0;
  for (const [index, result] of results.entries()) {
    const { stage, family } = result;
    if (!stages.has(stage)) {
      stages.set(stage, { stage, cases: 0, passed: 0, failed: 0, outputCount: 0, waves: 0, firings: 0,
        families: new Set(), exactVariants: 0, patternVariants: 0,
        constraintsCases: 0, admissible: 0, admissibleWithoutExample: 0 });
    }
    const aggregate = stages.get(stage);
    aggregate.cases++;
    aggregate.outputCount += result.outputCount ?? 0;
    aggregate.waves += result.waves ?? 0;
    aggregate.firings += result.firings ?? 0;
    aggregate.families.add(family);
    if (fixtures[index].resultPolicy === 'constraints') {
      aggregate.constraintsCases++;
      if (result.passed) {
        aggregate.admissible++;
        if (!result.admissibility.matchedExamples.length) aggregate.admissibleWithoutExample++;
      }
    }
    for (const variant of fixtures[index].variants ?? (fixtures[index].resultPolicy === 'constraints' ? [] : [{ mode: 'pattern' }])) {
      if (variant.mode === 'exact') aggregate.exactVariants++;
      else aggregate.patternVariants++;
    }
    if (result.passed) {
      aggregate.passed++;
      passed++;
    } else {
      aggregate.failed++;
    }
  }
  return {
    passed, failed: results.length - passed,
    exactVariants: [...stages.values()].reduce((count, stage) => count + stage.exactVariants, 0),
    patternVariants: [...stages.values()].reduce((count, stage) => count + stage.patternVariants, 0),
    stages: [...stages.values()].map(({ families, ...counts }) => ({ ...counts, families: families.size })),
    ...(options?.measureTiming && { timing: summarizeTiming(results) }),
    cases: results,
  };
}

function main(args) {
  const all = loadStageCases();
  let fixtures = all;
  const filters = args.filter(option => !['--smoke', '--timing'].includes(option));
  const smoke = args.includes('--smoke');
  const measureTiming = args.includes('--timing');
  if (args.length - filters.length > Number(smoke) + Number(measureTiming)) {
    throw new Error('Specify --smoke and --timing at most once');
  }
  if (filters.length) {
    const [option, value] = filters;
    const property = new Map([['--stage', 'stage'], ['--case', 'id']]).get(option);
    if (filters.length !== 2 || !property || !value) {
      throw new Error('Usage: node libs/evaluation/run.mjs [--stage NAME | --case ID] [--smoke] [--timing]');
    }
    fixtures = fixtures.filter(fixture => fixture[property] === value);
    if (!fixtures.length) throw new Error('No stage corpus cases match ' + option + ' ' + value);
  }
  const eligible = fixtures.length;
  if (smoke) {
    const families = new Set();
    fixtures = fixtures.filter(({ stage, family }) => {
      const key = stage + '/' + family;
      if (families.has(key)) return false;
      families.add(key);
      return true;
    });
  }
  const report = runStageCorpus(fixtures, { measureTiming });
  console.log(JSON.stringify({
    selection: { mode: smoke ? 'first-per-stage-family' : 'all-matching', corpus: all.length,
      eligible, selected: fixtures.length },
    ...report,
  }, null, 2));
  if (report.failed) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
