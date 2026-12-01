/**
 * Acceptance contract for the INTEGRATION of the no-LLM metrics into eval + /eval (M4).
 *
 * The two metric families have their own contracts (test/fluency-metrics.test.mjs,
 * test/vsa-coherence.test.mjs). This file covers only what M4 added:
 *   1. the aggregate `nat*` = weighted mean of the families' scores minus the anti-repeat penalty,
 *      with every constant read from knowledge/rules/eval/metrics-*.sop (no numbers in JS),
 *   2. the last-run.json / last-run.md / `/eval` rendering, including the backward-compatible
 *      fallback for a legacy last-run that has no `metrics` key at all,
 *   3. tools/calibrate-metrics.mjs — Spearman rho against the LLM judge, graceful when the judge
 *      scores are absent (they always arrive later, via `npm run eval:judge:apply`).
 *
 * The scorers run against the committed fixtures (test/fixtures/fluency-lm-tiny.sqlite and
 * test/fixtures/vsa-tiny.sqlite), scored with the REAL policy files, so the numbers below are
 * acceptance bounds, never the scorer's own defaults.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createMetricScorer,
  loadNatPolicy,
  tokenJaccard,
} from '../eval/metrics/index.mjs';
import {
  buildAverageLines,
  buildLastRunMd,
  buildResultsTableLines,
  computeStrategyAverages,
  formatMetricsAverage,
  formatMetricsFragment,
  formatScoreCell,
} from '../eval/run-eval.mjs';
import {
  averageRanks,
  calibrateFile,
  calibrateRun,
  collectPairs,
  describeRho,
  formatCalibrationReport,
  loadCalibrationPolicy,
  parseArgs,
  spearmanRho,
} from '../tools/calibrate-metrics.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const FIXTURE_LM = p('test/fixtures/fluency-lm-tiny.sqlite');
const FIXTURE_VSA = p('test/fixtures/vsa-tiny.sqlite');
const FLUENCY_POLICY = p('knowledge/rules/eval/metrics-fluency.sop');
const COHERENCE_POLICY = p('knowledge/rules/eval/metrics-coherence.sop');
const CALIBRATE_TOOL = p('tools/calibrate-metrics.mjs');

const PENGUIN_REPLY = 'No — even though penguin is a bird, penguin cannot fly (penguin can swim).';
const MOON_REPLY = 'A moon is a natural satellite that orbits a planet.';

// ---- helpers mirroring the documented contract (not the implementation) ---------------------

const clamp10 = (x) => Math.min(10, Math.max(0, x));
const round2 = (x) => Math.round(x * 100) / 100;

/** nat* as defined in eval/metrics/index.mjs: weighted mean over the available families. */
function expectedNatStar({ flu, coh, weights, penalty = 0, repeat = false }) {
  const parts = [];
  if (Number.isFinite(flu)) parts.push({ w: weights.fluency, v: flu });
  if (Number.isFinite(coh)) parts.push({ w: weights.coherence, v: coh });
  const total = parts.reduce((s, x) => s + x.w, 0);
  if (total <= 0) return null;
  const raw = parts.reduce((s, x) => s + x.w * x.v, 0) / total;
  return round2(clamp10(repeat ? raw - penalty : raw));
}

function tempDir() {
  return mkdtempSync(join(tmpdir(), 'm4-metrics-'));
}

function withScorer(opts = {}, fn) {
  const scorer = createMetricScorer({ lmPath: FIXTURE_LM, vsaPath: FIXTURE_VSA, ...opts });
  try {
    return fn(scorer);
  } finally {
    scorer.close();
  }
}

// =============================================================================
// 1. nat* aggregation + policy loading (data, not constants)
// =============================================================================

test('nat* policy: both family shares and the anti-repeat knobs come from the .sop data', () => {
  const pol = loadNatPolicy();
  assert.equal(typeof pol.weights.fluency, 'number');
  assert.equal(typeof pol.weights.coherence, 'number');
  assert.ok(pol.weights.fluency > 0 && pol.weights.coherence > 0, 'both families must carry a share');
  assert.ok(Number.isFinite(pol.repeatJaccard) && pol.repeatJaccard > 0 && pol.repeatJaccard <= 1);
  assert.ok(Number.isFinite(pol.repeatPenalty) && pol.repeatPenalty > 0);

  // The same knobs, read straight from the files, are what the loader returns.
  const fluText = readFileSync(FLUENCY_POLICY, 'utf8');
  const natWire = fluText.split('\n').find((l) => l.includes('kind=fluency') && l.includes('weight='));
  assert.ok(natWire, 'metrics-fluency.sop must declare the fluency share of nat*');
  assert.match(natWire, new RegExp(`weight=${pol.weights.fluency}\\b`));
  assert.match(fluText, new RegExp(`param\\.repeat_jaccard=${pol.repeatJaccard}\\b`));
  assert.match(fluText, new RegExp(`param\\.repeat_penalty=${pol.repeatPenalty}\\b`));
  const cohText = readFileSync(COHERENCE_POLICY, 'utf8');
  assert.match(cohText, /eval\.metric_policy[^\n]*kind=coherence[^\n]*weight=/);
});

test('nat* policy: a missing weight or a duplicated kind is a data bug, not a silent default', () => {
  const dir = tempDir();
  try {
    const fluText = readFileSync(FLUENCY_POLICY, 'utf8');
    const cohText = readFileSync(COHERENCE_POLICY, 'utf8');

    const noWeight = join(dir, 'no-weight.sop');
    writeFileSync(noWeight, fluText.replace(/(kind=fluency) weight=[\d.]+/, '$1'));
    assert.throws(
      () => loadNatPolicy({ fluencyPolicyPath: noWeight, coherencePolicyPath: COHERENCE_POLICY }),
      /no usable weight|kind=fluency/,
    );

    const dupKind = join(dir, 'dup-kind.sop');
    writeFileSync(dupKind, `${fluText}\n@dup.of eval.metric_policy name=fluency2 kind=fluency weight=0.5\n  param.repeat_jaccard=0.85 param.repeat_penalty=1.5\n`);
    assert.throws(
      () => loadNatPolicy({ fluencyPolicyPath: dupKind, coherencePolicyPath: COHERENCE_POLICY }),
      /Duplicate eval\.metric_policy for kind "fluency"/,
    );

    // A non-numeric weight is caught by the closed schema, before any scorer sees it.
    const badWeight = join(dir, 'bad-weight.sop');
    writeFileSync(badWeight, fluText.replace(/(kind=fluency) weight=[\d.]+/, '$1 weight=lots'));
    assert.throws(
      () => loadNatPolicy({ fluencyPolicyPath: badWeight, coherencePolicyPath: COHERENCE_POLICY }),
      /Invalid eval\.metric_policy/,
    );
    assert.ok(cohText.includes('kind=coherence'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('nat* is the weighted mean of the two family scores for a turn', () => {
  const weights = loadNatPolicy().weights;
  withScorer({}, (scorer) => {
    assert.equal(scorer.available.fluency, true, 'the committed tiny LM fixture must load');
    assert.equal(scorer.available.coherence, true, 'the committed tiny VSA fixture must load');
    const turn = scorer.scoreTurn({ turn: 1, userText: 'Can penguins fly?', replyText: PENGUIN_REPLY });
    assert.ok(Number.isFinite(turn.flu) && Number.isFinite(turn.coh));
    assert.equal(turn.repeat, false);
    assert.equal(
      turn.natAuto,
      expectedNatStar({ flu: turn.flu, coh: turn.coh, weights }),
      'nat* must be exactly the policy-weighted mean, clamped to 0..10 and rounded to 2 decimals',
    );
    // A weighted mean can never leave the interval spanned by its inputs.
    assert.ok(turn.natAuto >= Math.min(turn.flu, turn.coh) - 0.01);
    assert.ok(turn.natAuto <= Math.max(turn.flu, turn.coh) + 0.01);
  });
});

test('a reply that repeats an earlier one loses exactly the policy repeat_penalty', () => {
  const nat = loadNatPolicy();
  withScorer({}, (scorer) => {
    const first = scorer.scoreTurn({ turn: 1, userText: 'What is the moon?', replyText: MOON_REPLY });
    const again = scorer.scoreTurn({
      turn: 2,
      userText: 'Say that again?',
      replyText: MOON_REPLY,
      priorReplies: [MOON_REPLY],
    });
    assert.equal(again.repeat, true);
    assert.ok(again.flags.includes('REPEAT'), 'a repeated reply is flagged REPEAT');
    assert.equal(
      again.natAuto,
      expectedNatStar({
        flu: again.flu,
        coh: again.coh,
        weights: nat.weights,
        penalty: nat.repeatPenalty,
        repeat: true,
      }),
      'the repeat penalty is subtracted once, after the weighted mean',
    );
    assert.ok(again.natAuto < first.natAuto, 'repeating must cost naturalness');
  });
});

test('the weights are data: overriding the policy files moves nat* with no JS change', () => {
  const dir = tempDir();
  try {
    // fluency carries 100% of nat* and repeating costs the whole scale.
    const fluOnly = join(dir, 'fluency.sop');
    writeFileSync(
      fluOnly,
      readFileSync(FLUENCY_POLICY, 'utf8')
        .replace(/(kind=fluency) weight=[\d.]+/, '$1 weight=1')
        .replace(/param\.repeat_penalty=[\d.]+/, 'param.repeat_penalty=99'),
    );
    const cohZero = join(dir, 'coherence.sop');
    writeFileSync(cohZero, readFileSync(COHERENCE_POLICY, 'utf8').replace(/(kind=coherence) weight=[\d.]+/, '$1 weight=0'));

    withScorer({ fluencyPolicyPath: fluOnly, coherencePolicyPath: cohZero }, (scorer) => {
      assert.deepEqual(scorer.natPolicy.weights, { fluency: 1, coherence: 0 });
      const turn = scorer.scoreTurn({ userText: 'Can penguins fly?', replyText: PENGUIN_REPLY });
      assert.ok(
        Math.abs(turn.natAuto - round2(turn.flu)) <= 0.01,
        `with coherence weight 0, nat* must equal the fluency score (got ${turn.natAuto} vs ${turn.flu})`,
      );
      const parrot = scorer.scoreTurn({
        userText: 'And again?',
        replyText: PENGUIN_REPLY,
        priorReplies: [PENGUIN_REPLY],
      });
      assert.equal(parrot.repeat, true);
      assert.equal(parrot.natAuto, 0, 'a penalty past the bottom of the scale clamps to 0, never negative');
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('summarize: family means plus weird/repeat COUNTS (never punished twice)', () => {
  const scorer = createMetricScorer({ lmPath: FIXTURE_LM, vsaPath: FIXTURE_VSA });
  try {
    const turns = [
      { turn: 1, flu: 8, coh: 6, natAuto: 7, weird: false, repeat: false },
      { turn: 2, flu: 4, coh: 2, natAuto: 3, weird: true, repeat: true },
    ];
    const s = scorer.summarize(turns);
    assert.equal(s.fluency, 6);
    assert.equal(s.coherence, 4);
    assert.equal(s.natAuto, 5);
    assert.equal(s.weirdTurns, 1);
    assert.equal(s.repeatCount, 1);
    assert.equal(s.totalTurns, 2);
    assert.equal(s.repeatRate, 0.5);
    assert.equal(s.turns.length, 2, 'the per-turn records are kept for last-run.json');

    const empty = scorer.summarize([]);
    assert.equal(empty.fluency, null);
    assert.equal(empty.natAuto, null);
    assert.equal(empty.totalTurns, 0);
    assert.equal(empty.repeatRate, 0);
    assert.deepEqual(empty.turns, []);
    assert.equal(scorer.summarize(null).totalTurns, 0);
  } finally {
    scorer.close();
  }
});

test('without the LM or the VSA index the families degrade to null, never to 0', () => {
  const scorer = createMetricScorer({ lmPath: p('build/definitely-absent-lm.sqlite'), vsaPath: p('build/definitely-absent-vsa.sqlite') });
  try {
    assert.deepEqual(scorer.available, { fluency: false, coherence: false });
    const turn = scorer.scoreTurn({ userText: 'Hi', replyText: 'Hi Andrei, lovely to meet you.' });
    assert.equal(turn.flu, null);
    assert.equal(turn.coh, null);
    assert.equal(turn.natAuto, null, 'no measurable family means no nat* — 0 would be a false verdict');
    const s = scorer.summarize([turn]);
    assert.equal(s.fluency, null);
    assert.equal(s.coherence, null);
    assert.equal(s.natAuto, null);
  } finally {
    scorer.close();
  }
});

test('tokenJaccard is the anti-repeat proximity of two replies', () => {
  assert.equal(tokenJaccard(['a', 'b'], ['a', 'b']), 1);
  assert.equal(tokenJaccard(['a', 'b'], ['c', 'd']), 0);
  assert.equal(tokenJaccard([], ['a']), 0);
  assert.equal(tokenJaccard(['a', 'b', 'c'], ['a', 'b']), 2 / 3);
});

// =============================================================================
// 2. Rendering (last-run.md + /eval) and the legacy fallback
// =============================================================================

const METRICS = { fluency: 6.8, coherence: 8.5, natAuto: 7.6, weirdTurns: 0, totalTurns: 4, repeatCount: 0 };

function slot({ metrics = METRICS, naturalness = null, correctness = null, passed = 2, total = 2 } = {}) {
  const s = { auto: { passed, total, checks: [] }, naturalness, correctness, judgeNote: '' };
  if (metrics) s.metrics = metrics;
  return s;
}

function runWith({ results, strategies = ['decision-table'], cases = ['smoke'], nlu = ['spacy'] }) {
  return { runAt: '2026-12-01T00:00:00.000Z', seed: 101, nlu, strategies, cases, results };
}

test('a case cell renders auto, nat* (f/c + weird) and the judge slots', () => {
  assert.equal(
    formatScoreCell(slot()),
    'auto 2/2 · nat* 7.6 (f6.8 · c8.5 · weird 0/4) · nat — · corr —',
  );
  assert.equal(
    formatScoreCell(slot({ naturalness: 9, correctness: 8 })),
    'auto 2/2 · nat* 7.6 (f6.8 · c8.5 · weird 0/4) · nat 9 · corr 8',
  );
});

test('legacy last-run without metrics still renders: the metrics fragment disappears, nothing breaks', () => {
  assert.equal(formatMetricsFragment(null), '');
  assert.equal(formatMetricsFragment(undefined), '');
  assert.equal(formatMetricsFragment({}), '', 'a metrics object with no finite number renders nothing');
  assert.equal(formatMetricsAverage(null), '');
  assert.equal(formatScoreCell(slot({ metrics: null })), 'auto 2/2 · nat — · corr —');

  const legacy = runWith({ results: { spacy: { smoke: { 'decision-table': slot({ metrics: null }) } } } });
  const md = buildLastRunMd(legacy);
  const row = md.split('\n').find((line) => line.startsWith('| smoke |'));
  assert.ok(row && !row.includes('nat*'), 'a legacy run must not grow a nat* column out of nowhere');
  assert.match(md, /auto 2\/2 · nat — · corr —/);
  assert.deepEqual(buildAverageLines(legacy, 'spacy').length, 1);
  assert.ok(!buildAverageLines(legacy, 'spacy')[0].includes('nat*'));
});

test('last-run.md carries the per-case nat* and the per-strategy average', () => {
  const run = runWith({ results: { spacy: { smoke: { 'decision-table': slot({ naturalness: 8, correctness: 7 }) } } } });
  const md = buildLastRunMd(run);
  assert.match(md, /\| smoke \| auto 2\/2 · nat\* 7\.6 \(f6\.8 · c8\.5 · weird 0\/4\) · nat 8 · corr 7 \|/);
  assert.match(md, /- decision-table: naturalness 8 · correctness 7 \(1\/1 judged\) · nat\* 7\.6 \(flu 6\.8 · coh 8\.5 · rep 0% · weird 0\/4\)/);
  assert.match(md, /`nat\* N/);
  assert.deepEqual(buildResultsTableLines(run, 'spacy')[1], '| --- | --- |');
});

test('per-strategy averages aggregate the metrics across cases; unmeasured cases do not zero-fill', () => {
  const metricsA = { fluency: 8, coherence: 6, natAuto: 7, weirdTurns: 1, totalTurns: 2, repeatCount: 1 };
  const metricsB = { fluency: 4, coherence: 2, natAuto: 5, weirdTurns: 0, totalTurns: 2, repeatCount: 0 };
  const run = runWith({
    cases: ['c1', 'c2', 'c3'],
    results: {
      spacy: {
        c1: { 'decision-table': slot({ metrics: metricsA, naturalness: 9, correctness: 8 }) },
        c2: { 'decision-table': slot({ metrics: metricsB }) },
        c3: { 'decision-table': slot({ metrics: null, naturalness: 5 }) },
      },
    },
  });
  const [avg] = computeStrategyAverages(run, 'spacy');
  assert.equal(avg.naturalness, 7, 'judge means use only the judged cases');
  assert.equal(avg.judged, 2);
  assert.equal(avg.total, 3);
  assert.equal(avg.metrics.cases, 2, 'only the cases that were actually measured');
  assert.equal(avg.metrics.fluency, 6);
  assert.equal(avg.metrics.coherence, 4);
  assert.equal(avg.metrics.natAuto, 6);
  assert.equal(avg.metrics.weirdTurns, 1);
  assert.equal(avg.metrics.repeatCount, 1);
  assert.equal(avg.metrics.totalTurns, 4);
  assert.equal(avg.metrics.repeatRate, 0.25);
  assert.match(buildAverageLines(run, 'spacy')[0], /nat\* 6 \(flu 6 · coh 4 · rep 25% · weird 1\/4\)/);
});

// =============================================================================
// 3. tools/calibrate-metrics.mjs
// =============================================================================

const CALIB_POLICY = loadCalibrationPolicy();

function judged(natAuto, naturalness, extra = {}) {
  return {
    auto: { passed: 1, total: 1, checks: [] },
    metrics: { fluency: natAuto, coherence: natAuto, natAuto, weirdTurns: 0, totalTurns: 1, repeatCount: 0 },
    naturalness,
    correctness: null,
    ...extra,
  };
}

test('calibration policy is data: bands and the minimum pair count come from the .sop file', () => {
  assert.equal(CALIB_POLICY.bands.length, 3);
  for (const band of CALIB_POLICY.bands) assert.ok(band.min >= 0 && band.min <= 1);
  assert.ok(CALIB_POLICY.minCases >= 2);
  assert.match(readFileSync(FLUENCY_POLICY, 'utf8'), /kind=calibration/);

  const dir = tempDir();
  try {
    const bad = join(dir, 'bad.sop');
    writeFileSync(bad, readFileSync(FLUENCY_POLICY, 'utf8').replace(/param\.min_cases=\d+/, 'param.min_cases=1'));
    assert.throws(() => loadCalibrationPolicy({ policyPath: bad }), /min_cases/);
    const missing = join(dir, 'none.sop');
    writeFileSync(missing, '# no calibration wire here\n');
    assert.throws(() => loadCalibrationPolicy({ policyPath: missing }), /No eval\.metric_policy kind=calibration/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('spearmanRho is rank agreement: monotone = 1, inverted = -1, constant = undefined', () => {
  assert.equal(spearmanRho([1, 2, 3, 4], [1, 4, 9, 16]), 1, 'monotone non-linear still ranks perfectly');
  assert.equal(spearmanRho([1, 2, 3, 4], [40, 30, 20, 10]), -1);
  assert.equal(spearmanRho([1, 1], [5, 9]), null, 'a constant side has no ranking');
  assert.equal(spearmanRho([1], [2]), null, 'one pair is not a correlation');
  assert.equal(spearmanRho([1, 2], null), null);
  assert.deepEqual(averageRanks([10, 20, 20, 30]), [1, 2.5, 2.5, 4], 'ties share their mean rank');
  const rho = spearmanRho([1, 2, 3, 4, 5], [2, 1, 4, 3, 6]);
  assert.ok(rho > 0.7 && rho < 1, `near-monotone pairs rank high (got ${rho})`);
});

test('describeRho words the coefficient with the policy bands, negative included', () => {
  const strong = CALIB_POLICY.bands.at(-1).min;
  assert.equal(describeRho(strong, CALIB_POLICY), 'strong');
  assert.equal(describeRho(0.0, CALIB_POLICY), 'below weak');
  assert.equal(describeRho(-strong, CALIB_POLICY), 'strong (negative)');
  assert.equal(describeRho(null, CALIB_POLICY), 'n/a');
});

test('collectPairs pairs only the slots that have BOTH a metric and an applied judge score', () => {
  const run = runWith({
    nlu: ['spacy'],
    strategies: ['decision-table', 'guided-synthesis'],
    cases: ['c1', 'c2'],
    results: {
      spacy: {
        c1: {
          'decision-table': judged(7.1, 8),
          'guided-synthesis': slot({ metrics: { ...METRICS, natAuto: 6 }, naturalness: null }),
        },
        c2: {
          'decision-table': slot({ metrics: null, naturalness: 9 }),
          'guided-synthesis': judged(5.5, 6),
        },
      },
    },
  });
  const pairs = collectPairs(run, { metric: 'natAuto' });
  assert.deepEqual(pairs.map((x) => [x.caseId, x.strategy, x.value, x.judge]), [
    ['c1', 'decision-table', 7.1, 8],
    ['c2', 'guided-synthesis', 5.5, 6],
  ]);
  assert.throws(() => collectPairs(run, { metric: 'nope' }), /Unknown metric/);
  assert.deepEqual(collectPairs(null), []);
});

test('calibrateRun reports rho only from min_cases pairs on, and keeps an `all` row', () => {
  const few = runWith({
    strategies: ['decision-table', 'guided-synthesis'],
    cases: ['c1', 'c2'],
    results: {
      spacy: {
        c1: { 'decision-table': judged(7, 8), 'guided-synthesis': judged(5, 6) },
        c2: { 'decision-table': judged(6, 7), 'guided-synthesis': judged(4, 5) },
      },
    },
  });
  const thin = calibrateRun(few, { metric: 'natAuto', policy: CALIB_POLICY });
  assert.equal(thin.pairs.length, 4);
  const allThin = thin.rows.find((r) => r.label === 'all');
  if (thin.pairs.length < CALIB_POLICY.minCases) {
    assert.equal(allThin.rho, null);
    assert.match(allThin.band, /needs \d+ pairs/);
  }

  const many = runWith({
    strategies: ['decision-table'],
    cases: ['c1', 'c2', 'c3', 'c4'],
    results: {
      spacy: {
        c1: { 'decision-table': judged(9, 9) },
        c2: { 'decision-table': judged(7, 8) },
        c3: { 'decision-table': judged(5, 6) },
        c4: { 'decision-table': judged(3, 4) },
      },
    },
  });
  const result = calibrateRun(many, { metric: 'natAuto', policy: CALIB_POLICY });
  assert.equal(result.rows.length, 2, 'one row per strategy plus `all`');
  assert.equal(result.rows[0].label, 'decision-table');
  assert.equal(result.rows[0].pairs, 4);
  assert.equal(result.rows[0].rho, 1, 'nat* ordering the cases like the judge is a perfect rho');
  assert.equal(result.rows[0].band, 'strong');
  assert.equal(result.rows.at(-1).label, 'all');

  const inverted = runWith({
    strategies: ['decision-table'],
    cases: ['c1', 'c2', 'c3', 'c4'],
    results: {
      spacy: {
        c1: { 'decision-table': judged(3, 9) },
        c2: { 'decision-table': judged(5, 8) },
        c3: { 'decision-table': judged(7, 6) },
        c4: { 'decision-table': judged(9, 4) },
      },
    },
  });
  const neg = calibrateRun(inverted, { metric: 'natAuto', policy: CALIB_POLICY });
  assert.equal(neg.rows[0].rho, -1);
  assert.match(neg.rows[0].band, /negative/);
});

test('the calibration report says WHY there is nothing to correlate when the judge is absent', () => {
  const noJudge = runWith({
    results: { spacy: { smoke: { 'decision-table': slot({ naturalness: null }) } } },
  });
  const result = calibrateRun(noJudge, { metric: 'natAuto', policy: CALIB_POLICY });
  assert.deepEqual(result.rows, []);
  const text = formatCalibrationReport(result, { runAt: noJudge.runAt, seed: 101 }).join('\n');
  assert.match(text, /nothing to correlate yet/);
  assert.match(text, /eval:judge:apply/, 'the report names the step that brings the scores in');
  assert.match(text, /seed 101/);

  const withJudge = runWith({
    strategies: ['decision-table'],
    cases: ['c1', 'c2', 'c3', 'c4'],
    results: {
      spacy: {
        c1: { 'decision-table': judged(9, 9) },
        c2: { 'decision-table': judged(7, 8) },
        c3: { 'decision-table': judged(5, 6) },
        c4: { 'decision-table': judged(3, 4) },
      },
    },
  });
  const table = formatCalibrationReport(calibrateRun(withJudge, { metric: 'natAuto', policy: CALIB_POLICY })).join('\n');
  assert.match(table, /\| Strategy \| pairs \| rho \| band \| metric mean \| judge mean \|/);
  assert.match(table, /\| decision-table \| 4 \| 1\.00 \| strong \| 6\.00 \| 6\.75 \|/);
  assert.match(table, /Bands: /);
});

test('calibrateFile reads a run from disk and never zero-fills a missing side', () => {
  const dir = tempDir();
  try {
    const path = join(dir, 'last-run.json');
    writeFileSync(path, JSON.stringify(runWith({
      strategies: ['decision-table'],
      cases: ['c1', 'c2'],
      results: {
        spacy: {
          c1: { 'decision-table': judged(8, 9) },
          c2: { 'decision-table': slot({ naturalness: null }) },
        },
      },
    })));
    const { run, result } = calibrateFile({ lastRunPath: path, metric: 'natAuto', policy: CALIB_POLICY });
    assert.equal(run.seed, 101);
    assert.equal(result.pairs.length, 1, 'the unjudged slot is skipped, not scored as 0');
    assert.throws(() => calibrateFile({ lastRunPath: join(dir, 'absent.json') }), /No last-run file/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('parseArgs accepts the documented flags and rejects anything else', () => {
  assert.deepEqual(parseArgs([]), { lastRun: parseArgs([]).lastRun, metric: 'natAuto', json: false, help: false });
  assert.equal(parseArgs(['--metric', 'fluency']).metric, 'fluency');
  assert.equal(parseArgs(['--json']).json, true);
  assert.equal(parseArgs(['--last-run', '/tmp/x.json']).lastRun, '/tmp/x.json');
  assert.throws(() => parseArgs(['--metric', 'nonsense']), /Unknown --metric/);
  assert.throws(() => parseArgs(['--wat']), /unknown argument/);
});

test('the calibrate CLI exits 0 with an explanation when the judge scores are still missing', () => {
  const dir = tempDir();
  try {
    const path = join(dir, 'last-run.json');
    writeFileSync(path, JSON.stringify(runWith({
      results: { spacy: { smoke: { 'decision-table': slot({ naturalness: null }) } } },
    })));
    const out = execFileSync('node', [CALIBRATE_TOOL, '--last-run', path], { encoding: 'utf8' });
    assert.match(out, /nothing to correlate yet/);

    // and it does report a table once both sides are present
    writeFileSync(path, JSON.stringify(runWith({
      strategies: ['decision-table'],
      cases: ['c1', 'c2', 'c3', 'c4'],
      results: {
        spacy: {
          c1: { 'decision-table': judged(9, 9) },
          c2: { 'decision-table': judged(7, 8) },
          c3: { 'decision-table': judged(5, 6) },
          c4: { 'decision-table': judged(3, 4) },
        },
      },
    })));
    const judgedOut = execFileSync('node', [CALIBRATE_TOOL, '--last-run', path], { encoding: 'utf8' });
    assert.match(judgedOut, /\| all \| 4 \| 1\.00 \| strong \|/);
    const json = JSON.parse(execFileSync('node', [CALIBRATE_TOOL, '--last-run', path, '--json'], { encoding: 'utf8' }));
    assert.equal(json.pairs.length, 4);
    assert.equal(json.metric, 'natAuto');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('response.md stays a transcript: metrics never leak into the case markdown', () => {
  const src = readFileSync(p('eval/run-eval.mjs'), 'utf8');
  const start = src.indexOf('export function buildResponseMd');
  assert.ok(start > 0, 'buildResponseMd must exist');
  const body = src.slice(start, src.indexOf('\n}\n', start));
  assert.ok(!/metrics|natAuto|nat\*|fluency/.test(body), 'response.md is the transcript only — the task forbids a metrics line per turn');
});
