import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStageStrategies } from '../stages.mjs';
import { summarizeDiagnostics } from './diagnostics.mjs';
import { loadStageCases } from './markdown.mjs';
import { createStageRunner } from './runner.mjs';
import { buildReviewManifest, defaultSeed, reviewCandidate, selectStageSample, summarizeCriteria } from './report.mjs';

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

export function runStageCorpus(fixtures = loadStageCases(), { reviewLimit, seed = defaultSeed, ...options } = {}) {
  const runner = createStageRunner(options);
  const candidates = [];
  const results = fixtures.map(fixture => {
    if (reviewLimit === undefined) return runner.run(fixture);
    const receipt = runner.run(fixture, { captureExecution: true });
    const candidate = reviewCandidate(fixture, receipt);
    if (candidate) candidates.push(candidate);
    const { execution, defaultIds, ...publicReceipt } = receipt;
    return publicReceipt;
  });
  const objective = summarizeCriteria(results);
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
    const { resultPolicy = 'alternatives', variants } = fixtures[index];
    for (const variant of variants ?? (resultPolicy === 'alternatives' ? [{ mode: 'pattern' }] : [])) {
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
    stages: [...stages.values()].map(({ families, ...counts }) => ({
      ...counts, families: families.size, criteria: objective.get(counts.stage) ?? [],
    })),
    diagnostics: summarizeDiagnostics(fixtures, results),
    ...(reviewLimit !== undefined && { reviewManifest: buildReviewManifest(results, candidates, reviewLimit, seed) }),
    ...(options.measureTiming && { timing: summarizeTiming(results) }),
    cases: results,
  };
}

const usage = 'Usage: node libs/evaluation/run.mjs [--library OWNER | --stage NAME | --case ID] [--smoke | --sample N] [--seed SEED] [--timing] [--review-limit N]';

function cliOptions(args) {
  const values = new Map();
  for (let index = 0; index < args.length; index++) {
    const name = args[index];
    if (values.has(name)) throw new Error('Specify ' + name + ' at most once');
    if (name === '--smoke' || name === '--timing') values.set(name, true);
    else if (['--library', '--stage', '--case', '--sample', '--seed', '--review-limit'].includes(name)) {
      const value = args[++index];
      if (!value || value.startsWith('--')) throw new Error(usage);
      values.set(name, value);
    } else throw new Error(usage);
  }
  if (['--library', '--stage', '--case'].filter(option => values.has(option)).length > 1 || (values.has('--smoke') && values.has('--sample'))) {
    throw new Error(usage);
  }
  for (const option of ['--sample', '--review-limit']) {
    if (!values.has(option)) continue;
    const raw = values.get(option);
    if (!/^[1-9][0-9]*$/u.test(raw) || !Number.isSafeInteger(Number(raw))) {
      throw new Error(option + ' requires a positive integer');
    }
    values.set(option, Number(raw));
  }
  return values;
}

function main(args) {
  const options = cliOptions(args);
  const all = loadStageCases();
  let fixtures = all;
  if (options.has('--library')) {
    const library = options.get('--library');
    const registry = createStageStrategies();
    fixtures = fixtures.filter(fixture => registry.owner(fixture.stage) === library);
    if (!fixtures.length) throw new Error('No installed rewrite cases for library ' + library);
  }
  const filter = options.has('--stage') ? ['--stage', 'stage'] : options.has('--case') && ['--case', 'id'];
  if (filter) {
    const [option, property] = filter;
    const value = options.get(option);
    fixtures = fixtures.filter(fixture => fixture[property] === value);
    if (!fixtures.length) throw new Error('No stage corpus cases match ' + option + ' ' + value);
  }
  const smoke = options.has('--smoke');
  const measureTiming = options.has('--timing');
  const sample = options.get('--sample');
  const seed = options.get('--seed') ?? defaultSeed;
  const reviewLimit = options.get('--review-limit');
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
  if (sample !== undefined) fixtures = selectStageSample(fixtures, sample, seed);
  const report = runStageCorpus(fixtures, { measureTiming, reviewLimit, seed });
  console.log(JSON.stringify({
    selection: { mode: smoke ? 'first-per-stage-family' : sample === undefined ? 'all-matching' : 'seeded-per-stage',
      corpus: all.length, eligible, selected: fixtures.length,
      ...(options.has('--library') && { library: options.get('--library') }),
      ...(sample !== undefined && { perStage: sample, seed }) },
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
