/**
 * eval/mining/lib/eval-report.mjs — the `/eval` table and the `tools/calibrate-metrics.mjs` output
 * for one MEASURED mining state (baseline or candidate), rendered with the SAME code the CLI and
 * the calibration tool use, so the run report shows exactly what `/eval` and
 * `npm run eval:calibrate` would show for that state.
 *
 * Nothing here re-implements a metric or a formatter: the numbers come from
 * eval/mining/lib/probe-runner.mjs (measureCases), the table from eval/run-eval.mjs's
 * buildResultsTableLines/buildAverageLines, the judge merge from eval/apply-judge-scores.mjs, and
 * the calibration from tools/calibrate-metrics.mjs. Read-only: no file in eval/ is written.
 */
import { existsSync, readFileSync } from 'node:fs';
import { DEFAULT_SCORES_PATH, mergeJudgeScores } from '../../apply-judge-scores.mjs';
import { buildAverageLines, buildResultsTableLines } from '../../run-eval.mjs';
import { calibrateRun, formatCalibrationReport } from '../../../tools/calibrate-metrics.mjs';

/** The judge's scores.json, or null when the judge has not scored anything yet. */
export function readJudgeScores(scoresPath = DEFAULT_SCORES_PATH) {
  if (!existsSync(scoresPath)) return null;
  try {
    return JSON.parse(readFileSync(scoresPath, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * A `last-run.json`-shaped object built from one probe-runner case measurement, so the `/eval`
 * formatter and the calibration tool can consume a mining measurement unchanged.
 */
export function lastRunShape({ measurement, nlu = 'spacy', seed = 101, runAt = null, scores = null }) {
  const cases = measurement?.cases || {};
  const strategies = [...new Set(Object.values(cases).flatMap((byStrategy) => Object.keys(byStrategy)))].sort();
  const slot = {};
  for (const [caseId, byStrategy] of Object.entries(cases)) {
    slot[caseId] = {};
    for (const [strategy, result] of Object.entries(byStrategy)) {
      slot[caseId][strategy] = {
        auto: { passed: result.passed, total: result.total },
        metrics: result.metrics,
      };
    }
  }
  const run = {
    runAt: runAt || measurement?.meta?.capturedAt || null,
    seed,
    nlu: [nlu],
    strategies,
    cases: Object.keys(cases).sort(),
    results: { [nlu]: slot },
  };
  return scores ? mergeJudgeScores(run, scores).run : run;
}

/** The `/eval` lines for one measured state: header, results table, per-strategy averages. */
export function evalTableLines(run) {
  const lines = [];
  lines.push(`Run: ${run.runAt || 'not recorded'} | seed ${run.seed} | nlu: ${run.nlu.join(', ')}`);
  lines.push(`strategies: ${run.strategies.join(', ') || '(none)'} | cases: ${run.cases.length}`);
  for (const nluName of run.nlu) {
    lines.push('');
    lines.push(`### Results — nlu: ${nluName}`);
    lines.push('');
    lines.push(...buildResultsTableLines(run, nluName));
    lines.push('');
    lines.push(`Per-strategy averages (nlu: ${nluName}):`);
    lines.push('');
    lines.push(...buildAverageLines(run, nluName));
  }
  return lines;
}

/** `tools/calibrate-metrics.mjs`'s report for one measured state, verbatim. */
export function calibrationLines(run, { metric = 'natAuto' } = {}) {
  try {
    const result = calibrateRun(run, { metric });
    return formatCalibrationReport(result, { runAt: run.runAt, seed: run.seed });
  } catch (err) {
    return [`Calibration unavailable: ${err.message}`];
  }
}
