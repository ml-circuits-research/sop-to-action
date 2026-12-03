import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkFixedTurn, readFixedPool } from '../fixed.mjs';
import { scoreExactArithmetic, summarizeObjectiveArithmetic } from './arithmetic-oracle.mjs';
import { evaluateExternalTurn } from './indicators.mjs';
import { installedStageOrder, stageProgress } from './stage-progress.mjs';
import { readPool, sampleCases } from './sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from './syntax-snapshot.mjs';

const USAGE = 'npm run eval -- [--pool fixed|wildchat-1m|wildbench-100] [--percent N] [--sample-seed NAME] [--nlu NAME] [--report PATH] [--record-syntax FILE | --replay-syntax FILE]';

function count(buckets, key) {
  buckets[key] = (buckets[key] ?? 0) + 1;
}

function candidateCount(candidates) {
  if (Array.isArray(candidates)) return candidates.length;
  return Number.isInteger(candidates) ? candidates : null;
}

function turnErrorIds(result) {
  const declared = Array.isArray(result.meta?.errorIds) ? result.meta.errorIds : [];
  const fromStages = (result.stages ?? []).flatMap((stage) => stage.errorIds ?? []);
  const fromCircuit = (result.circuit?.wires ?? []).filter(({ type }) => /(?:^|\.)error$/u.test(type)).map(({ id }) => id);
  return [...new Set([...declared, ...fromStages, ...fromCircuit])].sort();
}

async function executeTurn(session, user) {
  try {
    return await session.turn(user, { captureOutputTypes: true });
  } catch (error) {
    const kind = typeof error?.code === 'string' ? error.code : error?.name ?? 'Error';
    return { meta: { status: 'error', errorIds: [`turn_exception:${kind}`] } };
  }
}

export function tally(results, stageOrder = installedStageOrder) {
  const summary = {
    turns: 0, measuredTurns: 0, outcomes: {}, nluStatuses: {}, nluCandidates: 0,
    stages: {}, checks: {}, passedChecksByOutcome: {}, signals: {}, errorIds: {},
  };
  for (const { transcript } of results) {
    for (const turn of transcript) {
      summary.turns++;
      count(summary.outcomes, turn.outcome);
      count(summary.nluStatuses, turn.nlu.status);
      summary.nluCandidates += turn.nlu.candidates ?? 0;
      for (const { name, status, outputCount } of turn.stages ?? []) {
        const stage = summary.stages[name] ??= { activations: 0, outputs: 0, statuses: {} };
        stage.activations++;
        stage.outputs += outputCount ?? 0;
        count(stage.statuses, status);
      }
      if (turn.checks.some(({ ok }) => typeof ok === 'boolean')) summary.measuredTurns++;
      for (const { name, ok } of turn.checks) {
        const check = summary.checks[name] ??= { passed: 0, failed: 0, unscored: 0 };
        check[ok === null ? 'unscored' : ok ? 'passed' : 'failed']++;
        if (ok === true) count(summary.passedChecksByOutcome[name] ??= {}, turn.outcome ?? 'unreported');
      }
      for (const signal of new Set(turn.signals)) count(summary.signals, signal);
      for (const id of turn.errorIds) count(summary.errorIds, id);
    }
  }
  summary.objectiveArithmetic = summarizeObjectiveArithmetic(results.flatMap(({ transcript }) => transcript));
  summary.stageProgress = stageProgress(results, stageOrder);
  return summary;
}

async function loadSynthesizer(options) {
  const { createSynthesizer } = await import('../../src/index.mjs');
  return createSynthesizer(options);
}

async function loadSyntaxReader(options) {
  const { createNluReader } = await import('../../src/nlu/reader.mjs');
  return createNluReader(options);
}

export async function runExternal(options = {}) {
  const { recordSyntax, replaySyntax, reportPath,
    createSynthesizer = loadSynthesizer, createSyntaxReader = loadSyntaxReader } = options;
  if (recordSyntax && replaySyntax) throw new Error('Choose either --record-syntax or --replay-syntax');
  const snapshotPath = recordSyntax ?? replaySyntax;
  if (snapshotPath && reportPath && resolve(snapshotPath) === resolve(reportPath)) {
    throw new Error('Use separate paths for the syntax snapshot and evaluation report');
  }
  const snapshot = replaySyntax ? loadSyntaxSnapshot(replaySyntax) : null;
  const pool = options.pool ?? snapshot?.pool ?? 'wildchat-1m';
  const percent = options.percent ?? snapshot?.percent ?? (pool === 'wildchat-1m' ? 1 : 100);
  const sampleSeed = options.sampleSeed ?? snapshot?.sampleSeed ?? randomBytes(8).toString('hex');
  const nlu = options.nlu ?? snapshot?.nlu ?? 'brainvss';
  if (!/^[a-zA-Z0-9_.-]{1,80}$/u.test(sampleSeed)) throw new Error('Invalid sample seed');
  const { cases, manifestDigest } = pool === 'fixed' ? readFixedPool() : readPool(pool);
  const selected = sampleCases(cases, percent, sampleSeed);
  const results = [];
  const binding = { pool, manifestDigest, percent, sampleSeed, nlu };
  const reader = snapshot
    ? replaySyntaxReader(snapshot, selected, binding)
    : recordSyntax ? recordingSyntaxReader(await createSyntaxReader({ strategy: nlu }), selected) : null;
  let synth;
  try {
    synth = await createSynthesizer({ nluStrategy: nlu, storage: 'sqlite', ...(reader && { nluReader: reader }) });
    for (const item of selected) {
      const session = synth.createSession();
      const transcript = [];
      for (const user of item.turns) {
        const result = await executeTurn(session, user);
        const n = transcript.length + 1;
        const assistant = result.reply ?? null;
        const { checks, signals } = evaluateExternalTurn({ user, reply: assistant, outcome: result.meta?.status, history: transcript });
        const objectiveArithmetic = scoreExactArithmetic({ user, reply: assistant, outcome: result.meta?.status });
        if (pool === 'fixed') checks.push(...checkFixedTurn(item, n, assistant, transcript));
        transcript.push({
          n, user, assistant, checks, signals,
          ...(objectiveArithmetic && { objectiveArithmetic }),
          outcome: result.meta?.status ?? 'unreported',
          nlu: { status: result.meta?.nluStatus ?? 'unreported', candidates: candidateCount(result.meta?.candidates) },
          stages: (result.stages ?? []).map(({ name, status, outputCount, outputTypes, optionalOutput }) => ({
            name, status: status ?? 'unreported', outputCount: outputCount ?? null,
            ...(Array.isArray(outputTypes) && { outputTypes }),
            ...(typeof optionalOutput === 'boolean' && { optionalOutput }),
          })),
          errorIds: turnErrorIds(result),
        });
      }
      results.push({ id: item.id, category: item.category, transcript });
    }
  } finally {
    try { await synth?.close(); } finally { await reader?.close?.(); }
  }
  if (recordSyntax) reader.save(recordSyntax, binding);
  if (replaySyntax) reader.finish();
  const run = {
    pool, manifestDigest, poolSize: cases.length, percent, sampleSeed, nlu: synth.nluEngine ?? nlu, storage: 'sqlite',
    ...(snapshotPath && { syntaxMode: replaySyntax ? 'replay' : 'record' }),
    stageOrder: installedStageOrder, results, summary: tally(results),
  };
  if (reportPath) {
    mkdirSync(dirname(reportPath), { recursive: true });
    writeFileSync(reportPath, JSON.stringify(run, null, 2) + '\n');
  }
  return run;
}

function parseArgs(args) {
  const options = {};
  const names = new Map([
    ['--pool', 'pool'], ['--percent', 'percent'], ['--sample-seed', 'sampleSeed'],
    ['--nlu', 'nlu'], ['--report', 'reportPath'],
    ['--record-syntax', 'recordSyntax'], ['--replay-syntax', 'replaySyntax'],
  ]);
  for (let i = 0; i < args.length; i += 2) {
    const key = names.get(args[i]);
    const value = args[i + 1];
    if (!key || !value || value.startsWith('--')) throw new Error(USAGE);
    options[key] = key === 'percent' ? Number(value) : value;
  }
  return options;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.slice(2).includes('--help')) console.log(USAGE);
  else {
    const { results, pool, poolSize, sampleSeed, syntaxMode, summary } = await runExternal(parseArgs(process.argv.slice(2)));
    console.log(JSON.stringify({ pool, poolSize, sampled: results.length, sampleSeed, ...(syntaxMode && { syntaxMode }), ...summary }, null, 2));
  }
}
