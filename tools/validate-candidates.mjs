#!/usr/bin/env node
/**
 * tools/validate-candidates.mjs — steps 3–6 of the M5 loop: STAGE → 6-GATE HOLDOUT VALIDATE →
 * ABLATE → PROMOTE/REJECT. Enforces docs/design/no-llm-metrics-agy.md §4 exactly; no LLM, no
 * network, no writes outside `knowledge/rules/candidates/<run-id>/`, the family `mined.sop`
 * appendices it promotes into, and `eval/mining/baselines|runs/`.
 *
 * What a run does, in order:
 *
 *   gate 1  every staged wire against its OWN closed schema (strictUnknownTypes), manifest.sop
 *           against schemas/w.s2a.mining.schema.sop, unique ids, rejected-hash blocklist, and
 *           `node --test` (skip with --skip-tests).
 *   base-   the BASELINE: probes + eval cases + intent eval measured with NO overlay, stored in
 *   line    eval/mining/baselines/<file>.json with the command that produced it. Captured before
 *           any candidate can activate (--capture-baseline re-measures deliberately).
 *   gate 2  zero correctness regression: no eval case×strategy loses an auto check; intent
 *           accuracy does not drop.
 *   gate 3  anti-cowardice: substantive answer rate on the 150 answerable probes >= base − 0.02;
 *           clarify/abstain rate <= base + 0.02.
 *   gate 4  no-LLM quality: no case gains a weird turn (coh < 4.0), and weird turns strictly DROP
 *           or mean nat* improves by >= +0.15; repeat rate does not rise.
 *   gate 5  generality & parsimony: support >= 5 (or >= 3 distinct failure prompts), zero entity
 *           leakage against catalog.entities, and leave-one-out ablation — a wire whose removal
 *           changes no gate metric is dropped as bloat.
 *   attrib- when gates 2–4 reject the BATCH, every wire is then measured alone and only the wires
 *   ution   that fail by themselves are rejected (with that gate); the rest continue to gate 5.
 *   gate 6  ledger: survivors APPEND to knowledge/rules/<family>/mined.sop (hand-authored files
 *           are never written), decision.md is written, rejected canonical hashes land in
 *           knowledge/rules/candidates/rejected-hashes.txt, and the run manifest is re-stated.
 *
 * Usage:
 *   node tools/validate-candidates.mjs --run-id m5-dev-1
 *   node tools/validate-candidates.mjs --run-id m5-dev-1 --capture-baseline
 *   node tools/validate-candidates.mjs --run-id m5-dev-1 --ablation none --no-promote
 *   node tools/validate-candidates.mjs --run-id m5-dev-1 --only sal.mined.gate.ask_prop
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSop, attrFirst } from '../src/core/sop.mjs';
import { KnowledgeCatalog } from '../src/knowledge/catalog.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import {
  PROBES_PATH,
  SUPPORT,
  TOLERANCE,
  ANSWERABLE_KINDS,
} from '../eval/mining/lib/spec.mjs';
import {
  BASELINE_DIR,
  CANDIDATES_ROOT,
  MINING_SCHEMA,
  REJECTED_HASHES,
  RUNS_DIR,
} from '../eval/mining/lib/spec.mjs';
import { measureCases, measureIntent, measureProbes } from '../eval/mining/lib/probe-runner.mjs';
import {
  appendRejectedHash,
  canonicalHash,
  candidateWireFiles,
  findEntityLeaks,
  formatBlock,
  readCandidateWires,
  readRejectedHashes,
} from '../eval/mining/lib/wires.mjs';
import { appendToAppendix, groupByFamily, LIVE_APPENDIX, liveAppendices, stageBatch, withOverlayEnv } from '../eval/mining/lib/overlay.mjs';
import {
  gate1SchemaIntegrity,
  gate2Correctness,
  gate3Cowardice,
  gate4Quality,
  gate5Generality,
  harmLeg,
  metricsVector,
} from '../eval/mining/lib/gates.mjs';
import { REPO_ROOT } from '../eval/mining/lib/corpora.mjs';
import {
  calibrationLines,
  evalTableLines,
  lastRunShape,
  readJudgeScores,
} from '../eval/mining/lib/eval-report.mjs';

const SCHEMA_DIR = join(REPO_ROOT, 'schemas');
const STAGING_ROOT = join(REPO_ROOT, '.cache/mining-staging');
const DEFAULT_BASELINE = join(BASELINE_DIR, 'baseline.json');
/** The judge's scores, merged into the `/eval` view so the calibration has something to correlate. */
const JUDGE_SCORES = join(REPO_ROOT, 'eval/judge/scores.json');
const ABLATION_SCOPES = new Set(['probes', 'full', 'none']);
const ATTRIBUTION_MODES = new Set(['per-wire', 'none']);
/** Attempts per measurement — a loop runs for ~35 min while other workers keep editing the tree. */
const MEASURE_ATTEMPTS = 4;

const USAGE = `Usage: node tools/validate-candidates.mjs --run-id <id> [options]

  --run-id <id>        candidate folder under knowledge/rules/candidates/ (required)
  --capture-baseline   re-measure and overwrite the stored baseline (no overlay, never promoted)
  --baseline <file>    baseline file to trust (default: eval/mining/baselines/baseline.json)
  --strategies <csv>   eval strategies for gate 2 (default: decision-table; "all" = every one)
  --nlu <name>         NLU strategy (default: spacy)
  --seed <n>           replay seed (default: 101)
  --ablation <mode>    probes | full | none   (default: probes — the gate-3/4 numbers, no cases)
  --attribution <mode> per-wire | none       (default: per-wire — when the batch fails gate 2/3/4,
                       measure each wire ALONE and reject only the wires that fail on their own)
  --only <csv>         restrict the batch to these wire ids
  --skip-tests         do not run node --test in gate 1 (says so in the ledger)
  --no-promote         stop after the gates; write decision.md but promote nothing
  --json               also dump the raw comparison as JSON
  --help               this text`;

function parseArgs(argv) {
  const opts = {
    runId: null,
    captureBaseline: false,
    baseline: DEFAULT_BASELINE,
    strategies: 'decision-table',
    nlu: 'spacy',
    seed: 101,
    ablation: 'probes',
    attribution: 'per-wire',
    only: [],
    skipTests: false,
    promote: true,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--run-id') opts.runId = String(argv[++i] || '').trim();
    else if (arg === '--capture-baseline') opts.captureBaseline = true;
    else if (arg === '--baseline') opts.baseline = String(argv[++i] || '').trim();
    else if (arg === '--strategies') opts.strategies = String(argv[++i] || 'decision-table');
    else if (arg === '--nlu') opts.nlu = String(argv[++i] || 'spacy');
    else if (arg === '--seed') opts.seed = Number(argv[++i]);
    else if (arg === '--ablation') opts.ablation = String(argv[++i] || 'probes');
    else if (arg === '--attribution') opts.attribution = String(argv[++i] || 'per-wire');
    else if (arg === '--only') opts.only = String(argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg === '--skip-tests') opts.skipTests = true;
    else if (arg === '--no-promote') opts.promote = false;
    else if (arg === '--json') opts.json = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (opts.help) return opts;
  if (!opts.runId) throw new Error('--run-id is required');
  if (!ABLATION_SCOPES.has(opts.ablation)) throw new Error(`--ablation must be one of ${[...ABLATION_SCOPES].join(', ')}`);
  if (!ATTRIBUTION_MODES.has(opts.attribution)) throw new Error(`--attribution must be one of ${[...ATTRIBUTION_MODES].join(', ')}`);
  return opts;
}

const log = (line = '') => process.stdout.write(`${line}\n`);

/** Wall-clock label for the log, so a long gate sequence is readable. */
function stamp(label) {
  const s = Number(process.hrtime.bigint() / 1000000n) / 1000;
  return `[${s.toFixed(1).padStart(7)}s] ${label}`;
}

/** `all` -> undefined (every strategy), a csv -> the list. */
function strategyList(value) {
  const list = String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!list.length || list.includes('all')) return undefined;
  return list;
}

/**
 * Measure one configuration. `wires` (empty for the baseline) is staged into a throw-away overlay,
 * so the live `knowledge/` tree is never modified by a measurement.
 */
async function measure({ label, wires = [], opts, scope = { probes: true, cases: true, intent: true } }) {
  const dir = join(STAGING_ROOT, label);
  const stage = stageBatch({ wires, dir });
  log(stamp(`${label}: measuring (${wires.length} wire(s), scope ${Object.entries(scope).filter(([, v]) => v).map(([k]) => k).join('+')})`));
  const run = () => withOverlayEnv(stage.env, async () => {
    const out = { label, wireCount: wires.length, wires: wires.map((w) => w.id), probes: null, cases: null, intent: null };
    if (scope.probes) {
      out.probes = await measureProbes({ strategy: 'decision-table', nlu: opts.nlu, seed: opts.seed });
      log(stamp(`${label}: probes substantive ${out.probes.summary.substantiveRate} · weird ${out.probes.summary.weirdTurns}/${out.probes.summary.total} · nat* ${out.probes.summary.natAuto}`));
    }
    if (scope.cases) {
      const strategies = strategyList(opts.strategies);
      out.cases = await measureCases({ strategies, nlu: opts.nlu, seed: opts.seed });
      log(stamp(`${label}: cases auto ${out.cases.summary.autoPassed}/${out.cases.summary.autoTotal} · weird ${out.cases.summary.weirdTurns}/${out.cases.summary.totalTurns} · nat* ${out.cases.summary.natAuto}`));
    }
    if (scope.intent) {
      out.intent = await measureIntent({ nlu: opts.nlu, seed: opts.seed });
      log(stamp(`${label}: intent ${out.intent.passed}/${out.intent.total} (${out.intent.rate})`));
    }
    return out;
  });
  // The tree can be mid-edit under a running loop (other workers write src/ and knowledge/), and a
  // measurement takes minutes, so a transient state (a rule file saved before the op it names, a
  // test being rewritten) is likely rather than rare. Each attempt is retried with a growing
  // backoff; only a failure that survives every attempt propagates, and the log says so.
  let attempt = 0;
  for (;;) {
    try {
      const measured = await run();
      if (attempt) log(stamp(`${label}: measured on attempt ${attempt + 1} after a transient failure`));
      return measured;
    } catch (err) {
      attempt += 1;
      if (attempt >= MEASURE_ATTEMPTS) throw err;
      const wait = 15000 * attempt;
      log(stamp(`${label}: measurement failed (${err.message}) — retry ${attempt}/${MEASURE_ATTEMPTS - 1} in ${wait / 1000}s`));
      await new Promise((resolve) => { setTimeout(resolve, wait); });
    }
  }
}

/** The baseline as stored on disk: measurements minus the bulky per-check detail. */
function slim(m) {
  return {
    label: m.label,
    wireCount: m.wireCount,
    probes: m.probes ? { summary: m.probes.summary, records: m.probes.records } : null,
    cases: m.cases
      ? {
        summary: m.cases.summary,
        turns: m.cases.turns,
        cases: Object.fromEntries(
          Object.entries(m.cases.cases).map(([caseId, byStrategy]) => [
            caseId,
            Object.fromEntries(Object.entries(byStrategy).map(([strategy, slot]) => [
              strategy,
              { passed: slot.passed, total: slot.total, failedTurns: slot.failedTurns, metrics: slot.metrics },
            ])),
          ]),
        ),
      }
      : null,
    intent: m.intent ? { passed: m.intent.passed, total: m.intent.total, rate: m.intent.rate, groups: m.intent.groups } : null,
  };
}

/** `git rev-parse HEAD` + dirty flag: which tree the numbers were measured on. */
function gitProvenance() {
  const head = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' });
  const dirty = spawnSync('git', ['status', '--porcelain'], { cwd: REPO_ROOT, encoding: 'utf8' });
  return {
    head: (head.stdout || '').trim() || 'unknown',
    dirty: Boolean((dirty.stdout || '').trim()),
  };
}

/** Capture (or refresh) the stored baseline with NO overlay active. */
async function captureBaseline({ opts, command, reason }) {
  const measured = await measure({ label: 'baseline', wires: [], opts });
  const doc = {
    meta: {
      capturedAt: new Date().toISOString(),
      command,
      reason,
      seed: opts.seed,
      nlu: opts.nlu,
      strategies: opts.strategies,
      probesTotal: measured.probes?.summary?.total ?? 0,
      probesFile: 'eval/mining/probe/probes.jsonl',
      git: gitProvenance(),
      note: 'Measured with NO mined appendix active (SOP_MINED_DIR/SOP_PREFS_DIR empty), so it is the '
        + 'pre-promotion reference every gate compares against. Regenerate with '
        + '`node tools/validate-candidates.mjs --run-id <id> --capture-baseline`.',
    },
    ...slim(measured),
  };
  mkdirSync(BASELINE_DIR, { recursive: true });
  writeFileSync(opts.baseline, `${JSON.stringify(doc, null, 1)}\n`);
  log(stamp(`baseline written → ${opts.baseline.replace(`${REPO_ROOT}/`, '')}`));
  return doc;
}

/** Gate 1's `node --test` leg. Runs the repo's own suite; returns a compact verdict. */
function runNodeTests() {
  log(stamp('gate1: node --test test/*.test.mjs'));
  const res = spawnSync(process.execPath, ['--test', 'test/*.test.mjs'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    shell: false,
  });
  const text = `${res.stdout || ''}\n${res.stderr || ''}`;
  const pass = Number((text.match(/^# pass (\d+)$/m) || [])[1] || 0);
  const fail = Number((text.match(/^# fail (\d+)$/m) || [])[1] || 0);
  const total = pass + fail;
  return { ok: res.status === 0 && fail === 0, pass, fail, total };
}

/** Manifest proposals of a run folder, keyed by wire id. */
function loadManifest(runDir) {
  const path = join(runDir, 'manifest.sop');
  if (!existsSync(path)) return { path, wires: [], proposals: new Map() };
  const wires = parseSop(readFileSync(path, 'utf8'));
  const proposals = new Map();
  for (const w of wires) {
    if (w.type === 'mining.proposal') proposals.set(String(attrFirst(w, 'wire_id', '')), w);
  }
  return { path, wires, proposals };
}

/** Rewrite manifest.sop: gate/status/reason per wire, plus the run-level status. */
function updateManifest({ manifest, runId, runStatus, decisions }) {
  const wires = manifest.wires.map((wire) => {
    if (wire.type === 'mining.run') {
      return { ...wire, attrs: { ...wire.attrs, status: [runStatus] } };
    }
    if (wire.type !== 'mining.proposal') return wire;
    const wireId = String(attrFirst(wire, 'wire_id', ''));
    const decision = decisions.get(wireId);
    if (!decision) return wire;
    const attrs = { ...wire.attrs };
    attrs.status = [decision.status];
    attrs.gate = [decision.gate];
    attrs.reason = [decision.reason];
    if (decision.targetFile) attrs.target_file = [decision.targetFile];
    if (decision.ablation) attrs.ablation = [decision.ablation];
    if (decision.entityLeaks?.length) attrs.entity_leak = decision.entityLeaks;
    return { ...wire, attrs };
  });
  const header = [
    `# Mined run ${runId} — the audit trail of ONE mining run (schema: schemas/w.s2a.mining.schema.sop).`,
    '# One mining.run header + one mining.proposal per staged candidate wire.',
    '# Gate/status are re-written by tools/validate-candidates.mjs after validation; a promoted wire',
    '# names its live target_file, a rejected one names the gate that killed it. Deterministic:',
    '# same run-id + same inputs = same bytes.',
  ];
  writeFileSync(manifest.path, formatBlock(header, wires));
}

/** One markdown table row per gate, shared by the console summary, decision.md and report.md. */
function gateTable(rows) {
  const lines = ['| Gate | Verdict | Evidence |', '| --- | --- | --- |'];
  for (const row of rows) lines.push(`| ${row.gate} | ${row.ok ? 'PASS' : 'FAIL'} | ${row.detail} |`);
  return lines.join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    log(USAGE);
    return;
  }
  const runDir = join(CANDIDATES_ROOT, opts.runId);
  if (!existsSync(runDir)) throw new Error(`No candidate run folder at ${runDir} — run tools/mine-rules.mjs first`);
  const command = `node tools/validate-candidates.mjs ${process.argv.slice(2).join(' ')}`;

  // ---- load the staged batch -------------------------------------------------------------
  const allWires = readCandidateWires(candidateWireFiles(runDir));
  const batchWires = opts.only.length ? allWires.filter((w) => opts.only.includes(w.id)) : allWires;
  const manifest = loadManifest(runDir);
  if (!batchWires.length) throw new Error(`No candidate wires in ${runDir} (--only matched nothing)`);
  log(`[validate] run ${opts.runId}: ${batchWires.length} candidate wire(s) of ${allWires.length} staged`);
  for (const w of batchWires) log(`  · ${w.id.padEnd(38)} ${w.type}`);

  const wireHashes = new Map(batchWires.map((w) => [w.id, canonicalHash(w)]));
  const decisions = new Map();
  const gateRows = [];
  const rejected = [];
  const promoted = [];

  // ---- gate 1: schema & unit integrity ---------------------------------------------------
  const manifestViolations = existsSync(MINING_SCHEMA)
    ? (new SchemaValidator([MINING_SCHEMA]).validate(manifest.wires, { strictUnknownTypes: true }).violations || [])
    : [];
  const testRun = opts.skipTests ? { ok: true, pass: 0, fail: 0, total: 0, skipped: true } : runNodeTests();
  const g1 = gate1SchemaIntegrity(batchWires, {
    schemaDir: SCHEMA_DIR,
    manifestViolations,
    testRun,
    rejectHashes: readRejectedHashes(REJECTED_HASHES),
    wireHashes,
  });
  gateRows.push({ gate: '1 schema & units', ok: g1.ok, detail: g1.checks.map((c) => `${c.name}: ${c.ok ? 'ok' : 'FAIL'}`).join('; ') });
  log(stamp(`gate 1: ${g1.ok ? 'PASS' : 'FAIL'}`));
  for (const c of g1.checks) if (!c.ok) log(`    ! ${c.name} — ${c.detail}`);
  if (opts.skipTests) log('    (node --test skipped by --skip-tests — the ledger records that)');

  // A wire can die inside gate 1 (unknown type, schema violation, blocklisted hash).
  const typeFailures = new Set(g1.checks.filter((c) => c.name.startsWith('schema:') && !c.ok).map((c) => c.name.slice('schema:'.length)));
  const badIds = new Set(g1.blocked || []);
  const schemaValid = batchWires.filter((w) => !typeFailures.has(w.type) && !badIds.has(w.id));
  const unitOk = g1.checks.filter((c) => !c.name.startsWith('schema:') && c.name !== 'not blocklisted').every((c) => c.ok);
  for (const w of batchWires) {
    if (badIds.has(w.id)) {
      decisions.set(w.id, { status: 'rejected', gate: 'gate1_schema', reason: 'canonical hash already in rejected-hashes.txt' });
      rejected.push({ wire: w, gate: 'gate1_schema', reason: 'canonical hash already in rejected-hashes.txt' });
    } else if (typeFailures.has(w.type)) {
      decisions.set(w.id, { status: 'rejected', gate: 'gate1_schema', reason: `schema violation for ${w.type}` });
      rejected.push({ wire: w, gate: 'gate1_schema', reason: `schema violation for ${w.type}` });
    }
  }

  if (!unitOk) {
    // Unit integrity (a red test suite / a broken manifest) kills the WHOLE batch: nothing may be
    // promoted while the repo's own suite is red — that is what gate 1 is for.
    const why = g1.checks.filter((c) => !c.ok).map((c) => c.name).join(', ');
    for (const w of schemaValid) {
      decisions.set(w.id, { status: 'rejected', gate: 'gate1_schema', reason: `unit integrity failed (${why}) — wire itself not judged` });
      // NOT a wire-specific verdict: never blocklist a candidate the run never actually judged.
      rejected.push({ wire: w, gate: 'gate1_schema', reason: `unit integrity failed (${why})`, recordHash: false });
    }
    return finish({ opts, runDir, manifest, decisions, gateRows, rejected, promoted, measurements: {}, g5: null });
  }

  // ---- baseline -------------------------------------------------------------------------
  let baseline;
  if (opts.captureBaseline || !existsSync(opts.baseline)) {
    baseline = await captureBaseline({
      opts,
      command,
      reason: opts.captureBaseline ? 'explicit --capture-baseline' : 'first run: baseline file was absent',
    });
  } else {
    baseline = JSON.parse(readFileSync(opts.baseline, 'utf8'));
    log(stamp(`baseline loaded: ${opts.baseline.replace(`${REPO_ROOT}/`, '')} (captured ${baseline.meta?.capturedAt || 'unknown'})`));
  }
  const live = liveAppendices();
  if (Object.values(live).some(Boolean)) {
    log(stamp(`note: live mined appendix present (${Object.entries(live).filter(([, on]) => on).map(([f]) => f).join(', ')}) — the stored baseline predates it; regenerate with --capture-baseline if the tree changed`));
  }

  // ---- the batch, measured through the staging overlay ----------------------------------
  let batch = await measure({ label: 'batch', wires: schemaValid, opts });
  const measurements = { baseline, batch };

  /** Gates 2–4 of ONE measurement against the stored baseline, in one object. */
  const qualityVerdict = (m) => ({
    g2: gate2Correctness(baseline, m),
    g3: gate3Cowardice(baseline.probes?.summary, m.probes?.summary),
    g4: gate4Quality(baseline, m),
  });
  const firstKiller = (v) => (!v.g2.ok ? 'gate2_eval' : !v.g3.ok ? 'gate3_cowardice' : !v.g4.ok ? 'gate4_quality' : null);
  const killerDetail = (v, killer) => (killer === 'gate2_eval' ? v.g2.detail : killer === 'gate3_cowardice' ? v.g3.detail : v.g4.detail);

  const batchVerdict = qualityVerdict(batch);
  gateRows.push({ gate: '2 zero regression', ok: batchVerdict.g2.ok, detail: batchVerdict.g2.detail });
  log(stamp(`gate 2: ${batchVerdict.g2.ok ? 'PASS' : 'FAIL'} — ${batchVerdict.g2.detail}`));
  for (const row of batchVerdict.g2.rows.filter((r) => !r.ok)) log(`    ! ${row.caseId}/${row.strategy}: ${row.baseline} → ${row.candidate}`);

  gateRows.push({ gate: '3 anti-cowardice', ok: batchVerdict.g3.ok, detail: batchVerdict.g3.detail });
  log(stamp(`gate 3: ${batchVerdict.g3.ok ? 'PASS' : 'FAIL'} — ${batchVerdict.g3.detail}`));

  gateRows.push({ gate: '4 no-LLM quality', ok: batchVerdict.g4.ok, detail: batchVerdict.g4.detail });
  log(stamp(`gate 4: ${batchVerdict.g4.ok ? 'PASS' : 'FAIL'} — ${batchVerdict.g4.detail}`));
  for (const row of batchVerdict.g4.perCase.filter((r) => !r.ok)) log(`    ! ${row.caseId}/${row.strategy}: weird ${row.baseline} → ${row.candidate}`);

  // A dirty batch is ATTRIBUTED before it is condemned. Every wire is measured ALONE, and the
  // verdict is per wire:
  //   · it does DAMAGE gates 2–4 measure  → rejected with that gate (wire-specific: hash blocked);
  //   · it is harmless but earns no gain   → rejected at gate 4's improvement leg (inert rule);
  //   · it holds gates 2–4 on its own      → survives to be re-validated as a set in gate 5.
  // The last case matters because gate 4's improvement leg is measured on the MEAN over 200 probes
  // and every case: one improving wire surrounded by inert ones is invisible in the batch mean.
  // What survives here is still re-measured jointly — a set can behave differently than its parts.
  let active = schemaValid;
  if (firstKiller(batchVerdict)) {
    const batchKiller = firstKiller(batchVerdict);
    if (opts.attribution === 'none' || schemaValid.length < 2) {
      const detail = killerDetail(batchVerdict, batchKiller);
      for (const w of schemaValid) {
        decisions.set(w.id, { status: 'rejected', gate: batchKiller, reason: `batch measurement failed ${batchKiller}: ${detail}` });
        // The BATCH failed and no wire was isolated, so the hash is not a dead end.
        rejected.push({ wire: w, gate: batchKiller, reason: detail, recordHash: false });
      }
      gateRows.push({ gate: '5 generality & parsimony', ok: false, detail: `not reached — ${batchKiller} rejected the batch` });
      gateRows.push({ gate: '6 ledger', ok: true, detail: 'rejections recorded (nothing promoted)' });
      return finish({ opts, runDir, manifest, decisions, gateRows, rejected, promoted, measurements, g5: null });
    }
    const survivorsOfAttribution = [];
    log(stamp(`attribution: measuring each of the ${schemaValid.length} wire(s) alone`));
    for (const wire of schemaValid) {
      const solo = await measure({ label: `solo-${wire.id}`, wires: [wire], opts });
      const verdict = qualityVerdict(solo);
      const { harm, detail } = harmLeg(verdict);
      if (harm) {
        log(stamp(`  ${wire.id}: HARM (${harm}) — ${detail}`));
        decisions.set(wire.id, { status: 'rejected', gate: harm, reason: `isolated: this wire alone does the damage — ${detail}` });
        rejected.push({ wire, gate: harm, reason: `isolated: this wire alone does the damage — ${detail}` });
        continue;
      }
      const killer = firstKiller(verdict);
      if (killer) {
        const why = killerDetail(verdict, killer);
        log(stamp(`  ${wire.id}: inert alone (no harm, no gain) — ${why}`));
        decisions.set(wire.id, { status: 'rejected', gate: killer, reason: `inert: no damage on its own, but no measurable gain on the held-out split either — ${why}` });
        rejected.push({ wire, gate: killer, reason: `inert: no damage and no measurable gain on the held-out split — ${why}` });
        continue;
      }
      log(stamp(`  ${wire.id}: holds gates 2–4 alone — kept for the joint re-check`));
      survivorsOfAttribution.push(wire);
    }
    active = survivorsOfAttribution;
    gateRows.push({
      gate: '2–4 attribution',
      ok: active.length > 0,
      detail: `${schemaValid.length} wire(s) measured alone: ${schemaValid.length - active.length} rejected, ${active.length} hold gates 2–4 alone`,
    });
    if (!active.length) {
      gateRows.push({ gate: '5 generality & parsimony', ok: false, detail: 'not reached — no wire holds gates 2–4 on its own' });
      gateRows.push({ gate: '6 ledger', ok: true, detail: 'every wire rejected with the gate that killed it (nothing promoted)' });
      return finish({ opts, runDir, manifest, decisions, gateRows, rejected, promoted, measurements, g5: null });
    }
    batch = await measure({ label: 'retained', wires: active, opts });
    measurements.batch = batch;
    const retainedVerdict = qualityVerdict(batch);
    const retainedKiller = firstKiller(retainedVerdict);
    gateRows.push({
      gate: '2–4 re-check (attributed subset)',
      ok: !retainedKiller,
      detail: retainedKiller
        ? `${retainedKiller} still fails on the ${active.length} wire(s) that hold it alone: ${killerDetail(retainedVerdict, retainedKiller)}`
        : `the ${active.length} surviving wire(s) hold gates 2–4 together`,
    });
    log(stamp(`gates 2–4 on the ${active.length}-wire attributed subset: ${retainedKiller ? `FAIL ${retainedKiller}` : 'PASS'}`));
    if (retainedKiller) {
      for (const w of active) {
        decisions.set(w.id, { status: 'rejected', gate: retainedKiller, reason: `joint failure: holds gates 2–4 alone but the set fails ${retainedKiller} — ${killerDetail(retainedVerdict, retainedKiller)}` });
        rejected.push({ wire: w, gate: retainedKiller, reason: 'joint failure of the wires that hold gates 2–4 alone', recordHash: false });
      }
      gateRows.push({ gate: '5 generality & parsimony', ok: false, detail: `not reached — ${retainedKiller} rejected the joint subset` });
      gateRows.push({ gate: '6 ledger', ok: true, detail: 'rejections recorded (nothing promoted)' });
      return finish({ opts, runDir, manifest, decisions, gateRows, rejected, promoted, measurements, g5: null });
    }
  }

  // ---- gate 5: support, entity leakage, leave-one-out ablation --------------------------
  const entities = entityVocabulary();
  const proposals = active.map((wire) => {
    const proposal = manifest.proposals.get(wire.id);
    const cueTexts = Object.entries(wire.attrs || {})
      .filter(([key]) => ['answer_cue', 'cue', 'text', 'reject_phrase', 'name'].includes(key))
      .flatMap(([, raw]) => (Array.isArray(raw) ? raw : [raw]).map((v) => String(v)));
    return {
      wire,
      support: Number(attrFirst(proposal || {}, 'support', 0)),
      distinctPrompts: Number(attrFirst(proposal || {}, 'distinct_prompts', 0)),
      entityLeaks: findEntityLeaks(cueTexts, entities),
    };
  });

  const ablations = new Map();
  if (opts.ablation !== 'none' && active.length > 1) {
    const scope = opts.ablation === 'full' ? { probes: true, cases: true, intent: true } : { probes: true, cases: false, intent: false };
    for (const proposal of proposals) {
      // A wire already dead on support or entity leakage cannot be rescued by its ablation, so it
      // is not measured: the loop never spends a held-out run on a candidate it has rejected.
      const eligible = (proposal.support ?? 0) >= SUPPORT.corpusMin || (proposal.distinctPrompts ?? 0) >= SUPPORT.failurePromptMin;
      if (!eligible || proposal.entityLeaks.length) continue;
      const without = active.filter((w) => w.id !== proposal.wire.id);
      ablations.set(proposal.wire.id, await measure({ label: `loa-${proposal.wire.id}`, wires: without, opts, scope }));
    }
  }
  const g5 = gate5Generality(proposals, { ablations, batch });
  gateRows.push({ gate: '5 generality & parsimony', ok: g5.ok, detail: g5.rows.map((r) => `${r.id}: ${r.ok ? 'ok' : `drop(${[!r.supportOk ? 'support' : '', !r.leakOk ? 'entity-leak' : '', !r.ablationOk ? 'redundant' : ''].filter(Boolean).join('+')})`}`).join('; ') });
  log(stamp(`gate 5: ${g5.ok ? 'PASS' : 'FAIL'} — ${g5.rows.length} wire(s), ${g5.dropped.length} dropped`));
  for (const row of g5.rows) log(`    ${row.ok ? '·' : '!'} ${row.id.padEnd(38)} support=${row.support} prompts=${row.distinctPrompts} leak=${row.entityLeaks.length ? row.entityLeaks.join(',') : 'none'} ablation: ${row.ablationNote}`);

  for (const row of g5.rows.filter((r) => !r.ok)) {
    const reasons = [];
    if (!row.supportOk) reasons.push(`support ${row.support} < ${SUPPORT.corpusMin} and prompts ${row.distinctPrompts} < ${SUPPORT.failurePromptMin}`);
    if (!row.leakOk) reasons.push(`entity leakage: ${row.entityLeaks.join(', ')}`);
    if (!row.ablationOk) reasons.push(row.ablationNote);
    const proposal = proposals.find((p) => p.wire.id === row.id);
    decisions.set(row.id, { status: 'rejected', gate: 'gate5_generality', reason: reasons.join('; '), ablation: row.ablationNote });
    rejected.push({ wire: proposal.wire, gate: 'gate5_generality', reason: reasons.join('; ') });
  }

  const survivors = g5.rows.filter((r) => r.ok).map((r) => proposals.find((p) => p.wire.id === r.id).wire);
  if (!survivors.length) {
    gateRows.push({ gate: '6 ledger', ok: true, detail: 'every wire dropped — honest all-rejected outcome' });
    log(stamp('gate 5: no survivor — nothing to promote'));
    return finish({ opts, runDir, manifest, decisions, gateRows, rejected, promoted, measurements, g5 });
  }

  // ---- re-measure the survivor subset (a subset can behave differently) ----------------
  let finalBatch = batch;
  if (survivors.length !== active.length) {
    finalBatch = await measure({ label: 'survivors', wires: survivors, opts });
    measurements.survivors = finalBatch;
    const f2 = gate2Correctness(baseline, finalBatch);
    const f3 = gate3Cowardice(baseline.probes?.summary, finalBatch.probes?.summary);
    const f4 = gate4Quality(baseline, finalBatch);
    gateRows.push({ gate: '2–4 re-check (survivor subset)', ok: f2.ok && f3.ok && f4.ok, detail: `${f2.ok ? 'gate2 ok' : `gate2 FAIL (${f2.detail})`}; ${f3.ok ? 'gate3 ok' : `gate3 FAIL (${f3.detail})`}; ${f4.ok ? 'gate4 ok' : `gate4 FAIL (${f4.detail})`}` });
    log(stamp(`gates 2–4 on the ${survivors.length}-wire survivor subset: ${f2.ok && f3.ok && f4.ok ? 'PASS' : 'FAIL'}`));
    if (!(f2.ok && f3.ok && f4.ok)) {
      const killer = !f2.ok ? 'gate2_eval' : !f3.ok ? 'gate3_cowardice' : 'gate4_quality';
      for (const w of survivors) {
        decisions.set(w.id, { status: 'rejected', gate: killer, reason: `the survivor subset failed ${killer} on re-measurement` });
        rejected.push({ wire: w, gate: killer, reason: 'survivor subset failed on re-measurement', recordHash: false });
      }
      gateRows.push({ gate: '6 ledger', ok: true, detail: 'rejections recorded (nothing promoted)' });
      return finish({ opts, runDir, manifest, decisions, gateRows, rejected, promoted, measurements, g5 });
    }
  }

  // ---- gate 6: promotion ledger ---------------------------------------------------------
  const { families, unsupported } = groupByFamily(survivors);
  for (const item of unsupported) {
    decisions.set(item.wire.id, { status: 'rejected', gate: 'gate6_ledger', reason: item.reason });
    rejected.push({ wire: item.wire, gate: 'gate6_ledger', reason: item.reason });
  }
  if (opts.promote) {
    for (const [family, wires] of families) {
      const target = LIVE_APPENDIX[family];
      const { appended, skipped } = appendToAppendix(target, wires);
      for (const id of appended) {
        decisions.set(id, { status: 'promoted', gate: 'gate6_ledger', reason: `appended to ${target.replace(`${REPO_ROOT}/`, '')} after passing all six gates`, targetFile: target.replace(`${REPO_ROOT}/`, '') });
        promoted.push({ id, target: target.replace(`${REPO_ROOT}/`, '') });
        log(stamp(`gate 6: promoted ${id} → ${target.replace(`${REPO_ROOT}/`, '')}`));
      }
      for (const id of skipped) {
        decisions.set(id, { status: 'promoted', gate: 'gate6_ledger', reason: `already live in ${target.replace(`${REPO_ROOT}/`, '')} (idempotent promotion)`, targetFile: target.replace(`${REPO_ROOT}/`, '') });
        promoted.push({ id, target: target.replace(`${REPO_ROOT}/`, '') });
      }
    }
  } else {
    for (const wire of survivors) {
      decisions.set(wire.id, { status: 'staged', gate: 'gate6_ledger', reason: 'passed all six gates but --no-promote kept it staged' });
    }
    log(stamp('gate 6: --no-promote — survivors stay staged'));
  }
  gateRows.push({
    gate: '6 ledger',
    ok: true,
    detail: `${promoted.length} promoted, ${rejected.length} rejected, decision.md + report.md written`,
  });
  return finish({ opts, runDir, manifest, decisions, gateRows, rejected, promoted, measurements, g5, finalBatch });
}

/** Entity vocabulary for gate 5 — the same `catalog.entities` the runtime uses, never a list here. */
function entityVocabulary() {
  try {
    const catalog = new KnowledgeCatalog({});
    return [...catalog.entities.keys()];
  } catch (err) {
    process.stderr.write(`[validate] WARNING: catalog unavailable (${err.message}) — entity scan empty\n`);
    return [];
  }
}

/** Write decision.md + report.md, restate the manifest, record rejected hashes, print the summary. */
function finish({ opts, runDir, manifest, decisions, gateRows, rejected, promoted, measurements, g5, finalBatch = null }) {
  // Rejected canonical hashes: the blocklist that stops a later run from re-proposing a dead end.
  // The blocklist records WIRE-SPECIFIC dead ends only. A batch-level gate (1 unit integrity,
  // 2/3/4 on the whole batch) judged the batch, not the wire, so blocking its hash would forbid a
  // candidate the loop never really tested.
  const hashes = [];
  for (const item of rejected) {
    if (item.recordHash === false) continue;
    const hash = canonicalHash(item.wire);
    if (appendRejectedHash(REJECTED_HASHES, hash, `${item.wire.id} (${item.gate})`)) hashes.push(hash);
  }
  const runStatus = promoted.length ? 'validated' : 'all-rejected';
  updateManifest({ manifest, runId: opts.runId, runStatus, decisions });

  const before = measurements.baseline;
  const after = finalBatch || measurements.batch;
  const rel = (p) => String(p).replace(`${REPO_ROOT}/`, '');
  // The `/eval`-shaped view of both states (judge scores merged when the judge has scored), plus the
  // calibration of `nat*` against those scores — the same renderers `/eval` and the calibration tool use.
  const scores = readJudgeScores(JUDGE_SCORES);
  const runAt = before?.meta?.capturedAt || null;
  const baselineRun = lastRunShape({ measurement: before?.cases, nlu: opts.nlu, seed: opts.seed, runAt, scores });
  const afterRun = after?.cases
    ? lastRunShape({ measurement: after.cases, nlu: opts.nlu, seed: opts.seed, runAt, scores })
    : null;
  const judgedSlots = baselineRun
    ? baselineRun.cases.reduce(
      (n, caseId) => n + Object.values(baselineRun.results[opts.nlu]?.[caseId] || {}).filter((s) => Number.isFinite(s.naturalness)).length,
      0,
    )
    : 0;

  const decisionLines = [
    `# Mined run ${opts.runId} — gate decisions`,
    '',
    `- command: \`${`node tools/validate-candidates.mjs ${process.argv.slice(2).join(' ')}`}\``,
    `- measured at: ${new Date().toISOString()}`,
    `- baseline: \`${rel(opts.baseline)}\` (captured ${before?.meta?.capturedAt || 'in this run'})`,
    `- held-out probes: \`eval/mining/probe/probes.jsonl\` (${before?.probes?.summary?.total ?? 0} locked prompts, never seen by the miner)`,
    `- eval strategies in gate 2: ${opts.strategies}`,
    `- leave-one-out scope: ${opts.ablation}`,
    `- run status: ${runStatus}`,
    '',
    '## Gates',
    '',
    gateTable(gateRows),
    '',
    '## Wires',
    '',
    '| Wire | Type | Support | Prompts | Gate reached | Status | Reason |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];
  const byId = new Map([...rejected.map((r) => [r.wire.id, { wire: r.wire, gate: r.gate, reason: r.reason }]), ...promoted.map((p) => [p.id, { wire: { id: p.id }, gate: 'gate6_ledger', reason: `promoted → ${p.target}` }])]);
  for (const [id, decision] of [...decisions.entries()].sort()) {
    const known = byId.get(id);
    const wire = known?.wire || { id };
    const proposal = manifest.proposals.get(id);
    decisionLines.push(`| \`${id}\` | ${wire.type || attrFirst(proposal || {}, 'wire_type', '?')} | ${attrFirst(proposal || {}, 'support', '—')} | ${attrFirst(proposal || {}, 'distinct_prompts', '—')} | ${decision.gate} | ${decision.status} | ${String(decision.reason).replace(/\|/g, '/')} |`);
  }
  if (g5) {
    decisionLines.push('', '## Leave-one-out ablation (gate 5)', '', '| Wire | Support | Entity leak | Removing it |', '| --- | --- | --- | --- |');
    for (const row of g5.rows) {
      decisionLines.push(`| \`${row.id}\` | ${row.support} (${row.distinctPrompts} prompts) | ${row.entityLeaks.length ? row.entityLeaks.join(', ') : 'none'} | ${row.ablationNote.replace(/\|/g, '/')} |`);
    }
  }
  decisionLines.push('', '## Before / after on the held-out split', '', '| Metric | Baseline | Candidate | Δ |', '| --- | --- | --- | --- |');
  const rowsFor = (b, a) => {
    const out = [];
    const push = (name, x, y) => {
      const delta = Number.isFinite(x) && Number.isFinite(y) ? Math.round((y - x) * 1000) / 1000 : '—';
      out.push(`| ${name} | ${x ?? '—'} | ${y ?? '—'} | ${delta} |`);
    };
    push('probes: substantive rate (150 answerable)', b?.probes?.summary?.substantiveRate, a?.probes?.summary?.substantiveRate);
    push('probes: clarify rate', b?.probes?.summary?.clarifyRate, a?.probes?.summary?.clarifyRate);
    push('probes: abstain rate', b?.probes?.summary?.abstainRate, a?.probes?.summary?.abstainRate);
    push('probes: weird turns (coh < 4)', b?.probes?.summary?.weirdTurns, a?.probes?.summary?.weirdTurns);
    push('probes: nat*', b?.probes?.summary?.natAuto, a?.probes?.summary?.natAuto);
    push('probes: repeat rate', b?.probes?.summary?.repeatRate, a?.probes?.summary?.repeatRate);
    push('cases: auto passed', b?.cases?.summary?.autoPassed, a?.cases?.summary?.autoPassed);
    push('cases: weird turns', b?.cases?.summary?.weirdTurns, a?.cases?.summary?.weirdTurns);
    push('cases: nat*', b?.cases?.summary?.natAuto, a?.cases?.summary?.natAuto);
    push('intent eval: rate', b?.intent?.rate, a?.intent?.rate);
    return out;
  };
  decisionLines.push(...rowsFor(before, after));
  if (measurements.batch && finalBatch) {
    decisionLines.push('', '_`batch` (all schema-valid wires) vs `survivors` (post-ablation) numbers are both in report.md._');
  }
  decisionLines.push('', `Rejected canonical hashes appended this run: ${hashes.length}.`, '');
  writeFileSync(join(runDir, 'decision.md'), decisionLines.join('\n'));

  // ---- report.md: the full loop demo, before/after --------------------------------------
  const report = [
    `# M5 mining loop — run ${opts.runId}`,
    '',
    'Mine → Stage → 6-gate holdout validate → Ablate → Promote/Reject, all no-LLM.',
    '',
    '## Ledger',
    '',
    `- promoted: ${promoted.length ? promoted.map((p) => `\`${p.id}\` → \`${p.target}\``).join(', ') : 'none (honest all-rejected outcome)'}`,
    `- rejected: ${rejected.length ? rejected.map((r) => `\`${r.wire.id}\` (${r.gate})`).join(', ') : 'none'}`,
    `- blocklist: \`${rel(REJECTED_HASHES)}\``,
    `- decision file: \`${rel(join(runDir, 'decision.md'))}\``,
    '',
    '## Gates',
    '',
    gateTable(gateRows),
    '',
    '## Before / after (held-out probes + eval cases)',
    '',
    '| Metric | Baseline | After | Δ |',
    '| --- | --- | --- | --- |',
    ...rowsFor(before, after).slice(1),
    '',
    `Baseline file: \`${rel(opts.baseline)}\` — ${before?.meta?.note || ''}`,
    '',
  ].join('\n');
  const evalSections = [
    '## `/eval` — the CLI table for both states',
    '',
    "Rendered with `/eval`'s own formatter (eval/run-eval.mjs buildResultsTableLines/buildAverageLines)",
    'over the mining measurements plus the applied judge scores. Read-only: `eval/last-run.json` is',
    'never touched, so a mining run does not disturb the shared eval artifacts.',
    '',
    '### Baseline (no mined appendix active)',
    '',
    ...evalTableLines(baselineRun),
    '',
    '### After validation (the validated batch live)',
    '',
    ...(afterRun ? evalTableLines(afterRun) : ['No candidate state was measured — the run stopped before one.']),
    '',
    '## Calibration (`node tools/calibrate-metrics.mjs` output)',
    '',
    scores
      ? `Judge scores: \`${rel(JUDGE_SCORES)}\` — ${judgedSlots} case×strategy slot(s) covered. They were awarded on a previous \`eval/last-run.json\`, so the pairing here is orientation only, not a measurement of the candidate state.`
      : `Judge scores: none at \`${rel(JUDGE_SCORES)}\` — calibration has nothing to correlate, which is exactly what the tool reports.`,
    '',
    '### Baseline',
    '',
    ...calibrationLines(baselineRun),
    '',
    '### After validation',
    '',
    ...(afterRun ? calibrationLines(afterRun) : ['No candidate state was measured.']),
    '',
  ];
  mkdirSync(join(RUNS_DIR, opts.runId), { recursive: true });
  writeFileSync(join(RUNS_DIR, opts.runId, 'report.md'), `${report}${evalSections.join('\n')}`);
  log('');
  log(`== run ${opts.runId}: ${runStatus} ==`);
  log(gateTable(gateRows));
  log('');
  if (promoted.length) log(`promoted: ${promoted.map((p) => `${p.id} → ${p.target}`).join(', ')}`);
  if (rejected.length) log(`rejected: ${rejected.map((r) => `${r.wire.id} (${r.gate})`).join(', ')}`);
  log(`decision → ${rel(join(runDir, 'decision.md'))}`);
  log(`report   → ${rel(join(RUNS_DIR, opts.runId, 'report.md'))}`);
  log(`blocklist: ${hashes.length} new hash(es) in ${rel(REJECTED_HASHES)}`);
  if (opts.json) {
    log(JSON.stringify({ runId: opts.runId, runStatus, gates: gateRows, promoted, rejected: rejected.map((r) => ({ id: r.wire.id, gate: r.gate, reason: r.reason })), before: { probes: before?.probes?.summary, cases: before?.cases?.summary, intent: before?.intent }, after: { probes: after?.probes?.summary, cases: after?.cases?.summary, intent: after?.intent } }, null, 2));
  }
  return { runStatus, promoted, rejected };
}

main().catch((err) => {
  process.stderr.write(`${err?.stack || err}\n`);
  process.exitCode = 1;
});
