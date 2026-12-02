import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkFixedTurn, readFixedPool } from '../fixed.mjs';
import { evaluateExternalTurn } from './indicators.mjs';
import { digest, readPool, sampleCases } from './sample.mjs';

const USAGE = 'npm run eval -- [--pool fixed|wildchat-1m|wildbench-100] [--percent N] [--sample-seed NAME] [--seed N] [--nlu NAME] [--report PATH]';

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
    return await session.turn(user);
  } catch (error) {
    const kind = typeof error?.code === 'string' ? error.code : error?.name ?? 'Error';
    return { meta: { status: 'error', errorIds: [`turn_exception:${kind}`] } };
  }
}

function tally(results) {
  const summary = {
    turns: 0, measuredTurns: 0, outcomes: {}, nluStatuses: {}, nluCandidates: 0,
    stages: {}, checks: {}, signals: {}, errorIds: {},
  };
  for (const { transcript } of results) {
    for (const turn of transcript) {
      summary.turns++;
      count(summary.outcomes, turn.outcome);
      count(summary.nluStatuses, turn.nlu.status);
      summary.nluCandidates += turn.nlu.candidates ?? 0;
      for (const { name, status, outputCount } of turn.stages) {
        const stage = summary.stages[name] ??= { activations: 0, outputs: 0, statuses: {} };
        stage.activations++;
        stage.outputs += outputCount ?? 0;
        count(stage.statuses, status);
      }
      if (turn.checks.some(({ ok }) => typeof ok === 'boolean')) summary.measuredTurns++;
      for (const { name, ok } of turn.checks) {
        const check = summary.checks[name] ??= { passed: 0, failed: 0, unscored: 0 };
        check[ok === null ? 'unscored' : ok ? 'passed' : 'failed']++;
      }
      for (const signal of new Set(turn.signals)) count(summary.signals, signal);
      for (const id of turn.errorIds) count(summary.errorIds, id);
    }
  }
  return summary;
}

async function loadSynthesizer(options) {
  const { createSynthesizer } = await import('../../src/index.mjs');
  return createSynthesizer(options);
}

export async function runExternal({
  pool = 'wildchat-1m',
  percent = pool === 'wildchat-1m' ? 1 : 100,
  sampleSeed = randomBytes(8).toString('hex'),
  seed = 101,
  nlu = 'brainvss',
  reportPath,
  createSynthesizer = loadSynthesizer,
} = {}) {
  if (!/^[a-zA-Z0-9_.-]{1,80}$/u.test(sampleSeed)) throw new Error('Invalid sample seed');
  if (!Number.isSafeInteger(seed)) throw new Error('Invalid dialogue seed');
  const { cases, manifestDigest } = pool === 'fixed' ? readFixedPool() : readPool(pool);
  const selected = sampleCases(cases, percent, sampleSeed);
  const results = [];
  const synth = await createSynthesizer({ nluStrategy: nlu, seed, storage: 'sqlite' });
  try {
    for (const item of selected) {
      const sessionSeed = Number.parseInt(digest(seed + '\0' + item.id).slice(0, 8), 16);
      const session = synth.createSession({ sessionSeed });
      const transcript = [];
      for (const user of item.turns) {
        const result = await executeTurn(session, user);
        const n = transcript.length + 1;
        const assistant = result.reply ?? null;
        const { checks, signals } = evaluateExternalTurn({ user, reply: assistant, circuit: result.circuit, history: transcript });
        if (pool === 'fixed') checks.push(...checkFixedTurn(item, n, assistant, transcript));
        transcript.push({
          n, user, assistant, checks, signals,
          outcome: result.meta?.status ?? 'unreported',
          nlu: { status: result.meta?.nluStatus ?? 'unreported', candidates: candidateCount(result.meta?.candidates) },
          stages: (result.stages ?? []).map(({ name, status, outputCount }) => ({
            name, status: status ?? 'unreported', outputCount: outputCount ?? null,
          })),
          errorIds: turnErrorIds(result),
        });
      }
      results.push({ id: item.id, category: item.category, sessionSeed, transcript });
    }
  } finally {
    await synth.close();
  }
  const run = {
    pool, manifestDigest, poolSize: cases.length, percent, sampleSeed, seed, nlu: synth.nluEngine ?? nlu, storage: 'sqlite',
    results, summary: tally(results),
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
    ['--seed', 'seed'], ['--nlu', 'nlu'], ['--report', 'reportPath'],
  ]);
  for (let i = 0; i < args.length; i += 2) {
    const key = names.get(args[i]);
    const value = args[i + 1];
    if (!key || !value || value.startsWith('--')) throw new Error(USAGE);
    options[key] = key === 'percent' || key === 'seed' ? Number(value) : value;
  }
  return options;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.slice(2).includes('--help')) console.log(USAGE);
  else {
    const { results, pool, poolSize, sampleSeed, summary } = await runExternal(parseArgs(process.argv.slice(2)));
    console.log(JSON.stringify({ pool, poolSize, sampled: results.length, sampleSeed, ...summary }, null, 2));
  }
}
