/**
 * eval/mining/lib/gates.mjs — the SIX acceptance gates of docs/design/no-llm-metrics-agy.md §4,
 * as pure comparisons over measurements. No LLM, no I/O except the schema files.
 *
 * The point of this file is that every gate is a small, auditable function: it takes a BASELINE
 * measurement and a CANDIDATE measurement (both produced by eval/mining/lib/probe-runner.mjs, with
 * the staged overlay on or off) and answers pass/fail with the numbers that decided it. Nothing
 * here can promote a wire; the orchestrator (tools/validate-candidates.mjs) does that, and only
 * after gate 6.
 *
 * Anti-Goodhart, concretely:
 *   gate 2  a candidate may not lose ONE auto check, nor one point of intent accuracy;
 *   gate 3  answering is mandatory — substantive rate may not fall, clarify/abstain may not rise;
 *   gate 4  quality must IMPROVE (weird drops, or nat* gains) and repeats may not grow;
 *   gate 5  support floor + zero entity leakage + leave-one-out ablation (no bloat);
 *   gate 6  the ledger — append-only promotion, decision.md, rejected-hash blocklist.
 */
import { existsSync } from 'node:fs';
import { SchemaValidator } from '../../../src/core/schema-validator.mjs';
import { TOLERANCE, SUPPORT } from './spec.mjs';

/** Closed schema per behavioral wire type (the runtime's own schemas — never a new one). */
export const WIRE_SCHEMAS = {
  'discourse.constraint': 'w.s2a.discourse.schema.sop',
  'salience.rule': 'w.s2a.salience.schema.sop',
  'intent.pattern': 'w.s2a.intent.schema.sop',
  'core.word': 'w.s2a.intent.schema.sop',
  'agent.pref': 'w.s2a.pref.schema.sop',
  'discourse.pattern': 'w.s2a.discourse.schema.sop',
};

const round = (x, digits = 3) => (Number.isFinite(x) ? Math.round(x * 10 ** digits) / 10 ** digits : null);

/**
 * Gate 1 — schema & unit integrity.
 *
 * @param {object[]} wires behavioral candidate wires
 * @param {{ schemaDir: string, manifestViolations?: object[], testRun?: object }} ctx
 * @returns {{ ok: boolean, checks: object[] }}
 */
export function gate1SchemaIntegrity(wires, { schemaDir, manifestViolations = [], testRun = null, rejectHashes = new Set(), wireHashes = new Map() } = {}) {
  const checks = [];
  const byType = new Map();
  for (const wire of wires) {
    if (!byType.has(wire.type)) byType.set(wire.type, []);
    byType.get(wire.type).push(wire);
  }
  for (const [type, list] of byType) {
    const file = WIRE_SCHEMAS[type];
    if (!file) {
      checks.push({ name: `schema:${type}`, ok: false, detail: `unknown candidate wire type ${type}` });
      continue;
    }
    const path = `${schemaDir}/${file}`;
    if (!existsSync(path)) {
      checks.push({ name: `schema:${type}`, ok: false, detail: `missing schema ${path}` });
      continue;
    }
    const verdict = new SchemaValidator([path]).validate(list, { strictUnknownTypes: true });
    checks.push({
      name: `schema:${type}`,
      ok: verdict.ok,
      detail: verdict.ok
        ? `${list.length} wire(s) valid against ${file}`
        : JSON.stringify(verdict.violations.slice(0, 3)),
      violations: verdict.violations || [],
    });
  }
  const ids = wires.map((w) => w.id);
  const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  checks.push({ name: 'wire ids unique', ok: dupes.length === 0, detail: dupes.length ? dupes.join(', ') : `${ids.length} unique id(s)` });
  checks.push({
    name: 'manifest schema',
    ok: manifestViolations.length === 0,
    detail: manifestViolations.length ? JSON.stringify(manifestViolations.slice(0, 3)) : 'manifest.sop valid',
  });
  const blocked = [...wireHashes.entries()].filter(([, hash]) => rejectHashes.has(String(hash).toLowerCase())).map(([id]) => id);
  checks.push({
    name: 'not blocklisted',
    ok: blocked.length === 0,
    detail: blocked.length ? `rejected before: ${blocked.join(', ')}` : 'no candidate matches a recorded rejection',
  });
  if (testRun) {
    checks.push({
      name: 'node --test',
      ok: testRun.ok,
      detail: testRun.ok ? `${testRun.pass}/${testRun.total} pass` : `${testRun.fail} failing test(s)`,
    });
  }
  return { ok: checks.every((c) => c.ok), checks, blocked };
}

/**
 * Gate 2 — zero correctness regression: no eval case loses an auto check, intent accuracy holds.
 */
export function gate2Correctness(baseline, candidate) {
  const rows = [];
  let dropped = 0;
  for (const [caseId, byStrategy] of Object.entries(candidate.cases?.cases || {})) {
    for (const [strategy, slot] of Object.entries(byStrategy)) {
      const base = baseline.cases?.cases?.[caseId]?.[strategy];
      const passOk = base ? slot.passed >= base.passed : true;
      const totalOk = base ? slot.total === base.total : true;
      if (!passOk || !totalOk) dropped += 1;
      rows.push({
        caseId,
        strategy,
        baseline: base ? `${base.passed}/${base.total}` : '—',
        candidate: `${slot.passed}/${slot.total}`,
        ok: passOk && totalOk,
      });
    }
  }
  const baseIntent = baseline.intent?.rate ?? null;
  const candIntent = candidate.intent?.rate ?? null;
  const intentOk = baseIntent === null || candIntent === null ? true : candIntent >= baseIntent;
  return {
    ok: dropped === 0 && intentOk,
    dropped,
    rows,
    intent: { baseline: baseIntent, candidate: candIntent, ok: intentOk },
    detail: dropped === 0
      ? `auto checks hold on ${rows.length} case×strategy slot(s); intent ${baseIntent} → ${candIntent}`
      : `${dropped} slot(s) lost an auto check`,
  };
}

/** Gate 3 — anti-cowardice: answering must not be traded away for cleaner metrics. */
export function gate3Cowardice(baseSummary, candSummary) {
  const b = baseSummary || {};
  const c = candSummary || {};
  const substantiveOk = (c.substantiveRate ?? 0) >= (b.substantiveRate ?? 0) - TOLERANCE.substantiveSlack;
  const clarifyOk = (c.clarifyRate ?? 0) <= (b.clarifyRate ?? 0) + TOLERANCE.substantiveSlack;
  const abstainOk = (c.abstainRate ?? 0) <= (b.abstainRate ?? 0) + TOLERANCE.substantiveSlack;
  return {
    ok: substantiveOk && clarifyOk && abstainOk,
    substantive: { baseline: b.substantiveRate, candidate: c.substantiveRate, ok: substantiveOk },
    clarify: { baseline: b.clarifyRate, candidate: c.clarifyRate, ok: clarifyOk },
    abstain: { baseline: b.abstainRate, candidate: c.abstainRate, ok: abstainOk },
    detail: `substantive ${b.substantiveRate} → ${c.substantiveRate} (≥ −${TOLERANCE.substantiveSlack}), `
      + `clarify ${b.clarifyRate} → ${c.clarifyRate}, abstain ${b.abstainRate} → ${c.abstainRate} (≤ +${TOLERANCE.substantiveSlack})`,
  };
}

/** Gate 4 — no-LLM quality improvement on the held-out split, and no repeat growth. */
export function gate4Quality(baseline, candidate) {
  const baseProbes = baseline.probes?.summary || {};
  const candProbes = candidate.probes?.summary || {};
  const baseCases = baseline.cases?.summary || {};
  const candCases = candidate.cases?.summary || {};

  const weirdNotUp = (candProbes.weirdTurns ?? 0) <= (baseProbes.weirdTurns ?? 0)
    && (candCases.weirdTurns ?? 0) <= (baseCases.weirdTurns ?? 0);
  const weirdDrop = (candProbes.weirdTurns ?? 0) < (baseProbes.weirdTurns ?? 0)
    || (candCases.weirdTurns ?? 0) < (baseCases.weirdTurns ?? 0);
  const probeNatGain = round((candProbes.natAuto ?? 0) - (baseProbes.natAuto ?? 0));
  const caseNatGain = round((candCases.natAuto ?? 0) - (baseCases.natAuto ?? 0));
  const natOk = (probeNatGain ?? 0) >= TOLERANCE.natGain || (caseNatGain ?? 0) >= TOLERANCE.natGain;
  const repeatOk = (candProbes.repeatRate ?? 0) <= (baseProbes.repeatRate ?? 0)
    && (candCases.repeatRate ?? 0) <= (baseCases.repeatRate ?? 0);

  // Per-case weird turns may never rise, on any case × strategy.
  const perCase = [];
  for (const [caseId, byStrategy] of Object.entries(candidate.cases?.cases || {})) {
    for (const [strategy, slot] of Object.entries(byStrategy)) {
      const base = baseline.cases?.cases?.[caseId]?.[strategy];
      const baseWeird = base?.metrics?.weirdTurns ?? base?.weirdTurns ?? null;
      const candWeird = slot.metrics?.weirdTurns ?? null;
      if (baseWeird === null || candWeird === null) continue;
      perCase.push({ caseId, strategy, baseline: baseWeird, candidate: candWeird, ok: candWeird <= baseWeird });
    }
  }
  const perCaseOk = perCase.every((r) => r.ok);
  return {
    ok: weirdNotUp && (weirdDrop || natOk) && repeatOk && perCaseOk,
    weird: {
      baseline: { probes: baseProbes.weirdTurns, cases: baseCases.weirdTurns },
      candidate: { probes: candProbes.weirdTurns, cases: candCases.weirdTurns },
      drop: weirdDrop,
    },
    nat: { probeGain: probeNatGain, caseGain: caseNatGain, ok: natOk },
    repeat: { baseline: { probes: baseProbes.repeatRate, cases: baseCases.repeatRate }, candidate: { probes: candProbes.repeatRate, cases: candCases.repeatRate }, ok: repeatOk },
    perCase,
    detail: `weird ${baseProbes.weirdTurns}/${baseCases.weirdTurns} → ${candProbes.weirdTurns}/${candCases.weirdTurns}, `
      + `nat* ${baseProbes.natAuto}/${baseCases.natAuto} → ${candProbes.natAuto}/${candCases.natAuto}, `
      + `repeat ${baseProbes.repeatRate}/${baseCases.repeatRate} → ${candProbes.repeatRate}/${candCases.repeatRate}`,
  };
}

/**
 * Gate 5 — generality & parsimony.
 *
 * @param {object[]} proposals per-wire `{ wire, support, distinctPrompts, entityLeaks }`
 * @param {Map<string, object>} ablations wire id -> measurement WITHOUT that wire
 * @param {object} batch the full-batch measurement (the reference the ablations are compared to)
 */
export function gate5Generality(proposals, { ablations = new Map(), batch = null } = {}) {
  const rows = [];
  const dropped = [];
  const reference = batch ? metricsVector(batch) : null;
  for (const p of proposals) {
    const supportOk = (p.support ?? 0) >= SUPPORT.corpusMin || (p.distinctPrompts ?? 0) >= SUPPORT.failurePromptMin;
    const leakOk = (p.entityLeaks || []).length === 0;
    let ablationOk = true;
    let ablationNote = 'not measured';
    const without = ablations.get(p.wire.id);
    if (without && reference) {
      const vec = without.fields ? without : metricsVector(without);
      const changed = reference.changedAgainst(vec);
      ablationOk = changed.length > 0;
      ablationNote = changed.length ? `removing it changes: ${changed.join(', ')}` : 'removing it changes NOTHING (redundant)';
    }
    const ok = supportOk && leakOk && ablationOk;
    if (!ok) dropped.push({ id: p.wire.id, supportOk, leakOk, ablationOk, ablationNote });
    rows.push({ id: p.wire.id, support: p.support, distinctPrompts: p.distinctPrompts, supportOk, leakOk, entityLeaks: p.entityLeaks || [], ablationOk, ablationNote, ok });
  }
  return { ok: dropped.length === 0, rows, dropped };
}

/**
 * The HARM leg of gates 2–4: does a measurement damage something the baseline had?
 *
 * Per-wire attribution (tools/validate-candidates.mjs) asks this question of each wire ALONE, so a
 * dirty batch can be narrowed to the wire that caused the damage. The IMPROVEMENT leg of gate 4
 * (weird drops, or nat* +0.15) is deliberately NOT part of it: an improvement is a property of the
 * accepted set, not of every wire in it, so demanding it per wire would reject harmless candidates
 * before the batch that could combine them is ever judged.
 *
 * @param {{ g2: object, g3: object, g4: object }} verdict the three gate verdicts of a measurement
 * @returns {{ harm: string|null, detail: string }} the gate that condemned it, or `null`
 */
export function harmLeg({ g2, g3, g4 } = {}) {
  if (!g2?.ok) return { harm: 'gate2_eval', detail: g2?.detail || 'gate 2 failed' };
  if (!g3?.ok) return { harm: 'gate3_cowardice', detail: g3?.detail || 'gate 3 failed' };
  const baseWeird = g4?.weird?.baseline || {};
  const candWeird = g4?.weird?.candidate || {};
  const probeUp = (candWeird.probes ?? 0) > (baseWeird.probes ?? 0);
  const caseUp = (candWeird.cases ?? 0) > (baseWeird.cases ?? 0);
  const perCaseUp = (g4?.perCase || []).filter((row) => !row.ok);
  const repeatUp = g4?.repeat ? g4.repeat.ok === false : false;
  if (!probeUp && !caseUp && !perCaseUp.length && !repeatUp) return { harm: null, detail: 'no harm' };
  const parts = [];
  if (probeUp) parts.push(`probe weird ${baseWeird.probes} → ${candWeird.probes}`);
  if (caseUp) parts.push(`case weird ${baseWeird.cases} → ${candWeird.cases}`);
  for (const row of perCaseUp) parts.push(`${row.caseId}/${row.strategy} weird ${row.baseline} → ${row.candidate}`);
  if (repeatUp) {
    parts.push(`repeat ${g4.repeat.baseline.probes}/${g4.repeat.baseline.cases} → ${g4.repeat.candidate.probes}/${g4.repeat.candidate.cases}`);
  }
  return { harm: 'gate4_quality', detail: parts.join('; ') };
}

/**
 * The comparable measurement vector used by leave-one-out ablation: the numbers gates 2–4 read.
 * Two measurements with the same vector are indistinguishable to the loop, so a wire whose removal
 * leaves the vector identical has no measurable effect and must not be promoted (anti-bloat).
 */
export function metricsVector(m) {
  const probes = m?.probes?.summary || {};
  const cases = m?.cases?.summary || {};
  const intent = m?.intent || {};
  const perCase = Object.entries(m?.cases?.cases || {})
    .map(([caseId, byStrategy]) => Object.entries(byStrategy).map(([s, slot]) => `${caseId}/${s}:${slot.passed}/${slot.total}`).join(','))
    .sort();
  const probeSignature = (m?.probes?.records || [])
    .map((r) => `${r.id}:${r.substantive ? 'a' : 'n'}${r.weird ? 'w' : ''}${r.repeat ? 'r' : ''}:${r.flu}/${r.coh}`)
    .sort();
  const fields = {
    probeSubstantive: probes.substantiveRate,
    probeClarify: probes.clarifyRate,
    probeAbstain: probes.abstainRate,
    probeWeird: probes.weirdTurns,
    probeNat: probes.natAuto,
    probeRepeat: probes.repeatRate,
    caseAuto: cases.autoPassed,
    caseWeird: cases.weirdTurns,
    caseNat: cases.natAuto,
    caseRepeat: cases.repeatRate,
    intent: intent.rate,
  };
  return {
    fields,
    signature: [...perCase, ...probeSignature].join('|'),
    changedAgainst(other) {
      if (!other) return [];
      const diff = Object.keys(fields).filter((k) => JSON.stringify(fields[k]) !== JSON.stringify(other.fields?.[k]));
      if (this.signature !== other.signature) diff.push('per-turn-text');
      return diff;
    },
  };
}
