#!/usr/bin/env node
/**
 * apply-judge-scores.mjs — merge the LLM judge's scores.json into eval/last-run.json
 * and regenerate eval/last-run.md.
 *
 * The judge produces eval/judge/scores.json as:
 *   {"<case>": {"<strategy>": {"naturalness": 1-10, "correctness": 1-10, "note": "…"}}}
 * which fills naturalness / correctness / judgeNote in the last run's results.
 *
 * When the run evaluated several NLU engines, a per-NLU nested format is also
 * accepted: {"<nlu>": {"<case>": {"<strategy>": {…}}}}. A flat scores.json applies
 * to the first NLU of the run (the single-NLU default matches the contract exactly).
 *
 * Usage:
 *   npm run eval:judge:apply
 *   node eval/apply-judge-scores.mjs [--run <last-run.json>] [--scores <scores.json>]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildLastRunMd } from './run-eval.mjs';

const EVAL_DIR = fileURLToPath(new URL('.', import.meta.url));
export const DEFAULT_RUN_PATH = join(EVAL_DIR, 'last-run.json');
export const DEFAULT_SCORES_PATH = join(EVAL_DIR, 'judge', 'scores.json');

const USAGE = `Usage: node eval/apply-judge-scores.mjs [--run <path/to/last-run.json>] [--scores <path/to/scores.json>]

Defaults: --run ${DEFAULT_RUN_PATH} --scores ${DEFAULT_SCORES_PATH}

Reads the LLM judge's scores.json ({"<case>": {"<strategy>": {"naturalness": n,
"correctness": n, "note": "…"}}}), fills naturalness/correctness/judgeNote in
last-run.json, and regenerates last-run.md. Run npm run eval:chat first.`;

/**
 * True when every top-level key of `scores` is an NLU name of the run — i.e. the
 * judge produced the per-NLU nested format (only relevant for multi-NLU runs).
 */
export function isPerNluScores(scores, runNlus) {
  const keys = Object.keys(scores || {});
  return keys.length > 0 && runNlus.length > 0 && keys.every((k) => runNlus.includes(k));
}

function isValidScore(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 1 && n <= 10;
}

/**
 * Pure merge: returns { run, applied, warnings } where `run` is a deep clone of the
 * input run with naturalness/correctness/judgeNote filled from the judge scores.
 */
export function mergeJudgeScores(run, scores) {
  const next = structuredClone(run);
  const applied = [];
  const warnings = [];
  const runNlus = [...(next.nlu || [])];

  if (!next.results) {
    warnings.push('last-run.json has no "results" object — nothing to merge into');
    return { run: next, applied, warnings };
  }

  const scoreSets = [];
  if (runNlus.length && isPerNluScores(scores, runNlus)) {
    for (const nluName of runNlus) {
      if (scores[nluName]) scoreSets.push({ nlu: nluName, caseMap: scores[nluName] });
    }
  } else {
    // Flat contract format — applies to the first (primary) NLU of the run.
    if (runNlus.length) scoreSets.push({ nlu: runNlus[0], caseMap: scores });
    else warnings.push('last-run.json has no "nlu" list — cannot pick a merge target');
  }

  for (const { nlu, caseMap } of scoreSets) {
    const slot = next.results[nlu];
    if (!slot) {
      warnings.push(`no results for nlu "${nlu}" in last-run.json — skipped`);
      continue;
    }
    for (const [caseId, strategyMap] of Object.entries(caseMap || {})) {
      for (const [strategy, sc] of Object.entries(strategyMap || {})) {
        const target = slot[caseId]?.[strategy];
        if (!target) {
          warnings.push(`no result slot for case "${caseId}" strategy "${strategy}" (nlu "${nlu}") — skipped`);
          continue;
        }
        if (!sc || typeof sc !== 'object') {
          warnings.push(`case "${caseId}" strategy "${strategy}" (nlu "${nlu}"): expected an object — skipped`);
          continue;
        }
        if (Object.hasOwn(sc, 'runAt') && sc.runAt !== run.runAt) {
          warnings.push(`case "${caseId}" strategy "${strategy}" has scores for a different run — skipped`);
          continue;
        }
        if (!isValidScore(sc.naturalness) || !isValidScore(sc.correctness)) {
          warnings.push(`case "${caseId}" strategy "${strategy}" (nlu "${nlu}"): naturalness/correctness must be numbers in 1-10 — skipped`);
          continue;
        }
        target.naturalness = Number(sc.naturalness);
        target.correctness = Number(sc.correctness);
        target.judgeNote = String(sc.note ?? '');
        applied.push(`${nlu} / ${caseId} / ${strategy}: nat ${target.naturalness} · corr ${target.correctness}`);
      }
    }
  }
  return { run: next, applied, warnings };
}

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new Error(`cannot parse ${label} at ${path}: ${err.message}`);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  let runPath = DEFAULT_RUN_PATH;
  let scoresPath = DEFAULT_SCORES_PATH;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--run') runPath = argv[++i] ?? runPath;
    else if (a === '--scores') scoresPath = argv[++i] ?? scoresPath;
    else if (a === '--help' || a === '-h') {
      console.log(USAGE);
      return;
    } else {
      console.error(`[eval-judge] unknown argument "${a}" — see --help`);
      process.exitCode = 1;
      return;
    }
  }

  if (!existsSync(runPath)) {
    console.error('No eval run found — run `npm run eval:chat` first.');
    process.exitCode = 1;
    return;
  }
  if (!existsSync(scoresPath)) {
    console.error(`No judge scores found at ${scoresPath} — have the LLM judge complete the tasks in eval/judge/tasks/ into that file.`);
    process.exitCode = 1;
    return;
  }

  let run;
  let scores;
  try {
    run = readJson(runPath, 'last-run.json');
    scores = readJson(scoresPath, 'scores.json');
  } catch (err) {
    console.error(`[eval-judge] ${err.message}`);
    process.exitCode = 1;
    return;
  }

  const { run: merged, applied, warnings } = mergeJudgeScores(run, scores);
  for (const w of warnings) console.warn(`[eval-judge] ${w}`);
  if (!applied.length) {
    console.error('[eval-judge] no scores applied — see warnings above.');
    process.exitCode = 1;
    return;
  }

  writeFileSync(runPath, JSON.stringify(merged, null, 2) + '\n');
  const lastRunMdPath = join(dirname(runPath), 'last-run.md');
  writeFileSync(lastRunMdPath, buildLastRunMd(merged));
  console.log(`[eval-judge] applied ${applied.length} judge score(s) to ${runPath}`);
  for (const a of applied) console.log(`  - ${a}`);
  console.log(`[eval-judge] regenerated ${lastRunMdPath}`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  await main();
}
