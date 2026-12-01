#!/usr/bin/env node
/**
 * tools/calibrate-metrics.mjs — relate the no-LLM `nat*` metric to the LLM judge's naturalness.
 *
 * `nat*` (eval/metrics/index.mjs, reported by eval/run-eval.mjs and `/eval`) is a cheap proxy for
 * naturalness: it is only useful if it RANKS replies the way a human/judge would. This tool
 * checks exactly that, without paying for a judge: it reads one `eval/last-run.json` that carries
 * BOTH the metrics and the applied judge scores, pairs `metric` with judge `naturalness` for every
 * (nlu, case, strategy) slot that has both, and reports the Spearman rank correlation rho per
 * strategy (plus an `all` row over every pair). Spearman, not Pearson: the judge's 1-10 integers
 * and nat*'s decimals only agree up to a monotone mapping, and rho is invariant to that.
 *
 * Usage:
 *   node tools/calibrate-metrics.mjs                       # eval/last-run.json, metric natAuto
 *   node tools/calibrate-metrics.mjs --metric fluency
 *   node tools/calibrate-metrics.mjs --last-run <path> --json
 *
 * Graceful by contract: judge scores arrive after the run (`npm run eval:judge:apply`), so a
 * last-run with metrics but no judge scores, or one with neither, prints a one-line explanation
 * and exits 0 — the tool never breaks a pipeline that has nothing to compare YET. Only
 * unreadable/invalid input (missing file, bad JSON, unknown --metric) exits non-zero.
 *
 * No constant of the comparison lives here: the wording bands (weak/moderate/strong) and the
 * minimum number of pairs come from the `eval.metric_policy kind=calibration` wire in
 * knowledge/rules/eval/metrics-fluency.sop (schema: schemas/w.s2a.eval-metrics.schema.sop).
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';

export const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DEFAULT_LAST_RUN = fileURLToPath(new URL('../eval/last-run.json', import.meta.url));
export const DEFAULT_POLICY_PATH = fileURLToPath(
  new URL('../knowledge/rules/eval/metrics-fluency.sop', import.meta.url),
);
const SCHEMA_PATH = fileURLToPath(new URL('../schemas/w.s2a.eval-metrics.schema.sop', import.meta.url));

/** The metric keys a slot's `metrics` object can be correlated with the judge. */
export const METRIC_KEYS = ['natAuto', 'fluency', 'coherence'];

const USAGE = `Usage: node tools/calibrate-metrics.mjs [--last-run <path>] [--metric ${METRIC_KEYS.join('|')}] [--json]

Reads eval/last-run.json (or --last-run), pairs the given no-LLM metric with the judge's
naturalness for every slot that has both, and prints the Spearman rho per strategy.
Judge scores are optional: without them the tool explains what to do and exits 0.`;

function round(x, digits = 3) {
  if (!Number.isFinite(x)) return x;
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

function mean(values) {
  const finite = values.filter((v) => Number.isFinite(v));
  return finite.length ? finite.reduce((a, b) => a + b, 0) / finite.length : null;
}

/**
 * The calibration contract: rho bands + minimum pair count, read from the policy data.
 * Returns { bands: [{ min, label }] sorted ascending, minCases }.
 */
export function loadCalibrationPolicy({ policyPath = DEFAULT_POLICY_PATH, schemaPath = SCHEMA_PATH } = {}) {
  const wires = parseSop(readFileSync(policyPath, 'utf8'))
    .filter((w) => w.type === 'eval.metric_policy' && attrFirst(w, 'kind') === 'calibration');
  if (!wires.length) throw new Error(`No eval.metric_policy kind=calibration wire in ${policyPath}`);
  if (wires.length > 1) throw new Error(`More than one calibration policy in ${policyPath}`);
  if (existsSync(schemaPath)) {
    const check = new SchemaValidator([schemaPath]).validate(wires, { strictUnknownTypes: true });
    if (!check.ok) {
      throw new Error(`Invalid calibration policy in ${policyPath}: ${JSON.stringify(check.violations.slice(0, 5))}`);
    }
  }
  const wire = wires[0];
  const bands = [
    { min: Number(attrFirst(wire, 'param.band_weak')), label: 'weak' },
    { min: Number(attrFirst(wire, 'param.band_moderate')), label: 'moderate' },
    { min: Number(attrFirst(wire, 'param.band_strong')), label: 'strong' },
  ];
  for (const band of bands) {
    if (!Number.isFinite(band.min) || band.min < 0 || band.min > 1) {
      throw new Error(`Calibration policy needs numeric param.band_* in [0,1] (got ${band.label}=${band.min})`);
    }
  }
  bands.sort((a, b) => a.min - b.min);
  const minCases = Number(attrFirst(wire, 'param.min_cases'));
  if (!Number.isFinite(minCases) || minCases < 2) {
    throw new Error('Calibration policy needs numeric param.min_cases >= 2');
  }
  return { bands, minCases };
}

/** The wording for a rho under the policy bands ("below weak" / "weak" / "moderate" / "strong"). */
export function describeRho(rho, { bands }) {
  if (!Number.isFinite(rho)) return 'n/a';
  const magnitude = Math.abs(rho);
  let label = 'below weak';
  for (const band of bands) if (magnitude >= band.min) label = band.label;
  if (label === 'below weak') return label;
  return rho < 0 ? `${label} (negative)` : label;
}

/** Average ranks (1-based) with ties sharing their mean rank — the Spearman precondition. */
export function averageRanks(values) {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array(values.length).fill(0);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && order[j + 1].v === order[i].v) j += 1;
    const shared = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[order[k].i] = shared;
    i = j + 1;
  }
  return ranks;
}

/**
 * Spearman rho = Pearson correlation of the average ranks. Null when fewer than 2 pairs or when
 * either side is constant (a rho is undefined then, and reporting 0 would be a lie).
 */
export function spearmanRho(xs, ys) {
  if (!Array.isArray(xs) || !Array.isArray(ys) || xs.length !== ys.length || xs.length < 2) return null;
  const rx = averageRanks(xs);
  const ry = averageRanks(ys);
  const mx = mean(rx);
  const my = mean(ry);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < rx.length; i++) {
    const dx = rx[i] - mx;
    const dy = ry[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return null;
  return round(sxy / Math.sqrt(sxx * syy), 3);
}

/**
 * Every (nlu, case, strategy) slot of a last-run that carries BOTH the requested metric and a
 * judge naturalness. Slots missing either side are skipped, not zero-filled.
 */
export function collectPairs(run, { metric = 'natAuto' } = {}) {
  if (!METRIC_KEYS.includes(metric)) throw new Error(`Unknown metric "${metric}" — use one of: ${METRIC_KEYS.join(', ')}`);
  const pairs = [];
  for (const nluName of run?.nlu || []) {
    for (const caseId of run?.cases || []) {
      for (const strategy of run?.strategies || []) {
        const slot = run?.results?.[nluName]?.[caseId]?.[strategy];
        if (!slot) continue;
        const value = slot.metrics?.[metric];
        const judge = slot.naturalness;
        if (!Number.isFinite(value) || !Number.isFinite(judge)) continue;
        pairs.push({ nlu: nluName, caseId, strategy, value, judge });
      }
    }
  }
  return pairs;
}

/** One calibration row: rho for a group of pairs, or an explicit "not enough pairs" note. */
function calibrationRow(label, pairs, policy) {
  const xs = pairs.map((p) => p.value);
  const ys = pairs.map((p) => p.judge);
  const rho = pairs.length >= policy.minCases ? spearmanRho(xs, ys) : null;
  return {
    label,
    pairs: pairs.length,
    rho,
    band: pairs.length >= policy.minCases ? describeRho(rho, policy) : `needs ${policy.minCases} pairs`,
    metricMean: round(mean(xs), 2),
    judgeMean: round(mean(ys), 2),
  };
}

/**
 * Calibration of one metric over one last-run: one row per strategy (in run order, cancelled if it
 * has no pairs) plus an `all` row. Returns { metric, rows, pairs, skipped } — `skipped` counts the
 * slots that had a judge score but no metric, and vice versa, so the caller can explain a thin N.
 */
export function calibrateRun(run, { metric = 'natAuto', policy = null } = {}) {
  const pol = policy || loadCalibrationPolicy();
  const pairs = collectPairs(run, { metric });
  const byStrategy = new Map();
  for (const pair of pairs) {
    if (!byStrategy.has(pair.strategy)) byStrategy.set(pair.strategy, []);
    byStrategy.get(pair.strategy).push(pair);
  }
  const rows = [];
  for (const strategy of run?.strategies || []) {
    const mine = byStrategy.get(strategy);
    if (!mine || !mine.length) continue;
    rows.push(calibrationRow(strategy, mine, pol));
  }
  if (pairs.length) rows.push(calibrationRow('all', pairs, pol));
  return { metric, rows, pairs, policy: pol };
}

/** The rendered report: a metadata line, the rho table, and one line saying what rho means. */
export function formatCalibrationReport(result, { runAt = null, seed = null } = {}) {
  const lines = [];
  const stamp = runAt ? `run ${runAt}${Number.isFinite(seed) ? ` · seed ${seed}` : ''} · ` : '';
  lines.push(`Metric calibration — ${stamp}metric "${result.metric}" vs judge naturalness (Spearman rho)`);
  if (!result.rows.length) {
    lines.push('');
    lines.push(`No slot has both "${result.metric}" and an applied judge score — nothing to correlate yet.`);
    lines.push('Metrics are written by `npm run eval:chat`; judge scores arrive via eval/judge/ (see eval/judge/tasks/*.md, then `npm run eval:judge:apply`).');
    return lines;
  }
  lines.push('');
  lines.push('| Strategy | pairs | rho | band | metric mean | judge mean |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  for (const row of result.rows) {
    lines.push(`| ${row.label} | ${row.pairs} | ${Number.isFinite(row.rho) ? row.rho.toFixed(2) : '—'} | ${row.band} | ${Number.isFinite(row.metricMean) ? row.metricMean.toFixed(2) : '—'} | ${Number.isFinite(row.judgeMean) ? row.judgeMean.toFixed(2) : '—'} |`);
  }
  lines.push('');
  lines.push(`rho = rank agreement (1 = the metric orders cases exactly like the judge, 0 = no relation, <0 = inverted). Bands: ${result.policy.bands.map((b) => `|rho|>=${b.min} ${b.label}`).join(' · ')}; a coefficient is reported only from ${result.policy.minCases} pairs on.`);
  return lines;
}

export function parseArgs(argv) {
  const opts = { lastRun: DEFAULT_LAST_RUN, metric: 'natAuto', json: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--last-run') opts.lastRun = argv[++i] ?? DEFAULT_LAST_RUN;
    else if (a === '--metric') opts.metric = argv[++i] ?? 'natAuto';
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else throw new Error(`unknown argument "${a}" — supported: --last-run <path>, --metric ${METRIC_KEYS.join('|')}, --json, --help`);
  }
  if (!METRIC_KEYS.includes(opts.metric)) {
    throw new Error(`Unknown --metric "${opts.metric}" — use one of: ${METRIC_KEYS.join(', ')}`);
  }
  return opts;
}

/** Read + calibrate one last-run file. Throws only on unreadable/invalid input. */
export function calibrateFile({ lastRunPath = DEFAULT_LAST_RUN, metric = 'natAuto', policy = null } = {}) {
  if (!existsSync(lastRunPath)) {
    throw new Error(`No last-run file at ${lastRunPath} — run \`npm run eval:chat\` first.`);
  }
  const run = JSON.parse(readFileSync(lastRunPath, 'utf8'));
  return { run, result: calibrateRun(run, { metric, policy }) };
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`[calibrate] ${err.message}`);
    process.exitCode = 1;
    return;
  }
  if (opts.help) {
    console.log(USAGE);
    return;
  }
  try {
    const { run, result } = calibrateFile({ lastRunPath: opts.lastRun, metric: opts.metric });
    if (opts.json) {
      console.log(JSON.stringify({ runAt: run.runAt ?? null, seed: run.seed ?? null, ...result, policy: result.policy }, null, 2));
      return;
    }
    for (const line of formatCalibrationReport(result, { runAt: run.runAt, seed: run.seed })) console.log(line);
  } catch (err) {
    console.error(`[calibrate] ${err.message}`);
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main();
