/**
 * No-LLM metric facade: wires the two metric families (`fluency.mjs`, `coherence.mjs`) into ONE
 * per-turn / per-case measurement the eval runner and `/eval` can render, and defines the
 * aggregate `nat*` (the no-LLM naturalness proxy).
 *
 * Nothing here scores text itself: the families do, from their own policy files. This module only
 * (a) loads each family once per run, (b) extracts a turn's coherence context from the turn
 * circuit + session, (c) aggregates turns into the numbers written to `eval/last-run.json`, and
 * (d) applies the anti-repeat penalty.
 *
 * AGGREGATE (every constant comes from data, never from here):
 *   nat* turn = weighted mean over the families that measured the turn, weights = each family's
 *               `eval.metric_policy.weight` (metrics-fluency.sop kind=fluency, metrics-coherence.sop
 *               kind=coherence), minus `param.repeat_penalty` when the reply repeats an earlier
 *               reply of the same session (Jaccard of content tokens >= `param.repeat_jaccard`).
 *   case      = mean of the turn values; `weirdTurns` / `repeatCount` are COUNTED separately, so a
 *               weird or repetitive reply is never punished twice.
 *
 * Degradation is part of the contract: without `build/fluency-lm.sqlite` or `build/vsa.sqlite` the
 * affected family reports null and nat* re-normalizes over what is available (null, never 0).
 */

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../../src/core/sop.mjs';
import { SchemaValidator } from '../../src/core/schema-validator.mjs';
import { contentTokens } from '../../src/vsa/hdc.mjs';
import { VsaIndex } from '../../src/vsa/index.mjs';
import { DEFAULT_LM_PATH, DEFAULT_POLICY_PATH as DEFAULT_FLUENCY_POLICY, createFluencyScorer } from './fluency.mjs';
import { DEFAULT_POLICY_PATH as DEFAULT_COHERENCE_POLICY, loadCoherencePolicy, scoreCoherence } from './coherence.mjs';

export const DEFAULT_VSA_PATH = fileURLToPath(new URL('../../build/vsa.sqlite', import.meta.url));
export const DEFAULT_SCHEMA_PATH = fileURLToPath(
  new URL('../../schemas/w.s2a.eval-metrics.schema.sop', import.meta.url),
);

/** Upper bound on the retrieved-finding wires turned into context text (bounded work). */
const FINDING_WIRE_CAP = 8;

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
 * Read the aggregate contract from the two policy files: each family's share of nat* plus the
 * anti-repeat detector's knobs. Missing weights are a policy-data bug, not a default.
 *
 * Returns { weights: {fluency, coherence}, repeatJaccard, repeatPenalty }.
 */
export function loadNatPolicy({
  fluencyPolicyPath = DEFAULT_FLUENCY_POLICY,
  coherencePolicyPath = DEFAULT_COHERENCE_POLICY,
  schemaPath = DEFAULT_SCHEMA_PATH,
} = {}) {
  const wires = [];
  for (const path of [fluencyPolicyPath, coherencePolicyPath]) {
    const mine = parseSop(readFileSync(path, 'utf8')).filter((w) => w.type === 'eval.metric_policy');
    if (!mine.length) throw new Error(`No eval.metric_policy wire in ${path}`);
    if (existsSync(schemaPath)) {
      const check = new SchemaValidator([schemaPath]).validate(mine, { strictUnknownTypes: true });
      if (!check.ok) {
        throw new Error(`Invalid eval.metric_policy in ${path}: ${JSON.stringify(check.violations.slice(0, 5))}`);
      }
    }
    wires.push(...mine.map((wire) => ({ wire, path })));
  }

  const byKind = new Map();
  for (const entry of wires) {
    const kind = attrFirst(entry.wire, 'kind');
    if (!kind) throw new Error(`eval.metric_policy without kind in ${entry.path}`);
    if (byKind.has(kind)) {
      throw new Error(`Duplicate eval.metric_policy for kind "${kind}" (${byKind.get(kind).path} + ${entry.path})`);
    }
    byKind.set(kind, entry);
  }

  const weights = {};
  for (const kind of ['fluency', 'coherence']) {
    const entry = byKind.get(kind);
    if (!entry) throw new Error(`No eval.metric_policy kind=${kind} — nat* needs both family shares`);
    const weight = Number(attrFirst(entry.wire, 'weight'));
    if (!Number.isFinite(weight) || weight < 0) {
      throw new Error(`eval.metric_policy kind=${kind} has no usable weight in ${entry.path}`);
    }
    weights[kind] = weight;
  }

  const fluencyWire = byKind.get('fluency').wire;
  const repeatJaccard = Number(attrFirst(fluencyWire, 'param.repeat_jaccard'));
  const repeatPenalty = Number(attrFirst(fluencyWire, 'param.repeat_penalty'));
  if (!Number.isFinite(repeatJaccard) || !Number.isFinite(repeatPenalty)) {
    throw new Error('eval.metric_policy kind=fluency needs numeric param.repeat_jaccard and param.repeat_penalty');
  }
  return { weights, repeatJaccard, repeatPenalty };
}

/** Jaccard similarity of two token lists (0 when either side is empty). */
export function tokenJaccard(a, b) {
  const left = new Set(a);
  const right = new Set(b);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  return shared / (left.size + right.size - shared);
}

/**
 * The coherence context of one turn, derived from what the host already produced:
 * the user text, the turn's `turn.intent` targets/q_kind, the session's QUD topic, and the
 * retrieved knowledge text (`k.*` wires). No re-parsing of the reply.
 */
export function coherenceContext({ userText = '', circuit = null, session = null } = {}) {
  const intentTargets = [];
  let qKind = null;
  const findings = [];
  if (circuit && typeof circuit.byType === 'function') {
    for (const wire of circuit.byType('turn.intent')) {
      for (const target of attrValues(wire, 'target')) intentTargets.push(String(target));
      if (!qKind) qKind = attrFirst(wire, 'arg.q_kind', null) || attrFirst(wire, 'q_kind', null);
    }
    // Retrieved knowledge: the strategy's grounding wires carry the finding text it read.
    const pushFinding = (text) => {
      if (findings.length >= FINDING_WIRE_CAP || !text) return;
      findings.push(String(text));
    };
    if (typeof circuit.byType === 'function') {
      for (const wire of circuit.byType('solve.finding')) pushFinding(attrFirst(wire, 'text', ''));
    }
    if (typeof circuit.byTypePrefix === 'function') {
      for (const wire of circuit.byTypePrefix('k.')) {
        pushFinding(attrFirst(wire, 'text', '') || attrFirst(wire, 'gloss', '') || attrFirst(wire, 'answer', ''));
      }
    }
  }
  const qudContext = [];
  for (const item of session?.qud?.lastResultSet || []) {
    const text = item?.name || item?.text || item?.entity || '';
    if (text) qudContext.push(String(text));
  }
  if (session?.episodic?.lastFocus) qudContext.push(String(session.episodic.lastFocus));
  return { userText, intentTargets, qKind, qudContext, candidateFindingTexts: findings };
}

/**
 * Create the metric scorer for one eval run. Loads the fluency LM and the VSA index ONCE (they are
 * the expensive parts), then scores turns cheaply.
 *
 * Returns { available, lmModel, vsaModel, natPolicy, scoreTurn(input), summarize(turns), close() }.
 */
export function createMetricScorer({
  lmPath = DEFAULT_LM_PATH,
  vsaPath = process.env.SOP_VSA_INDEX || DEFAULT_VSA_PATH,
  fluencyPolicyPath = DEFAULT_FLUENCY_POLICY,
  coherencePolicyPath = DEFAULT_COHERENCE_POLICY,
} = {}) {
  const fluency = createFluencyScorer({ lmPath, policyPath: fluencyPolicyPath });
  const coherencePolicy = existsSync(coherencePolicyPath) ? loadCoherencePolicy(coherencePolicyPath) : null;
  let vsa = null;
  if (coherencePolicy && vsaPath && existsSync(vsaPath)) {
    try {
      const candidate = new VsaIndex({ path: vsaPath });
      vsa = candidate.absent ? null : candidate;
    } catch {
      vsa = null;
    }
  }
  const natPolicy = loadNatPolicy({ fluencyPolicyPath, coherencePolicyPath });
  const vsaModel = vsa ? String(vsa.meta?.()?.model || 'vsa') : null;

  /**
   * Score one assistant reply.
   * @param {object} input
   * @param {number} [input.turn]        turn number (recorded, never scored)
   * @param {string} input.userText      the user turn
   * @param {string} input.replyText     the realized reply
   * @param {object} [input.circuit]     the turn circuit (intent targets, q_kind, findings)
   * @param {object} [input.session]     the session state (QUD topic context)
   * @param {string[]} [input.priorReplies] earlier replies of the same session (anti-repeat)
   */
  function scoreTurn({
    turn = null,
    userText = '',
    replyText = '',
    circuit = null,
    session = null,
    priorReplies = [],
  } = {}) {
    const fl = fluency.scoreReply(replyText);
    const coh = scoreCoherence({
      replyText,
      vsa,
      policy: coherencePolicy,
      ...coherenceContext({ userText, circuit, session }),
    });

    const replyTokens = contentTokens(replyText);
    let repeat = false;
    for (const prior of priorReplies) {
      if (tokenJaccard(replyTokens, contentTokens(prior)) >= natPolicy.repeatJaccard) {
        repeat = true;
        break;
      }
    }

    const flags = [];
    for (const flag of [...(fl.flags || []), ...(coh.flags || [])]) {
      if (!flags.includes(flag)) flags.push(flag);
    }
    if (repeat) flags.push('REPEAT');

    const parts = [];
    if (Number.isFinite(fl.flu)) parts.push({ weight: natPolicy.weights.fluency, value: fl.flu });
    if (Number.isFinite(coh.coh)) parts.push({ weight: natPolicy.weights.coherence, value: coh.coh });
    const totalWeight = parts.reduce((sum, p) => sum + p.weight, 0);
    let natAuto = totalWeight > 0
      ? parts.reduce((sum, p) => sum + p.weight * p.value, 0) / totalWeight
      : null;
    if (Number.isFinite(natAuto) && repeat) natAuto -= natPolicy.repeatPenalty;
    if (Number.isFinite(natAuto)) natAuto = round(Math.min(10, Math.max(0, natAuto)), 2);

    return {
      turn,
      flu: Number.isFinite(fl.flu) ? fl.flu : null,
      coh: Number.isFinite(coh.coh) ? coh.coh : null,
      natAuto,
      ppl: Number.isFinite(fl.ppl) ? fl.ppl : null,
      lenZ: Number.isFinite(fl.lenZ) ? fl.lenZ : null,
      intrusion: Number.isFinite(coh.intrusion) ? coh.intrusion : null,
      weird: coh.weird === true,
      repeat,
      flags,
    };
  }

  /** Aggregate the per-turn records into the object stored under `metrics` in last-run.json. */
  function summarize(turns) {
    const list = Array.isArray(turns) ? turns : [];
    const repeatCount = list.filter((t) => t.repeat).length;
    return {
      fluency: round(mean(list.map((t) => t.flu)), 2),
      coherence: round(mean(list.map((t) => t.coh)), 2),
      natAuto: round(mean(list.map((t) => t.natAuto)), 2),
      repeatRate: list.length ? round(repeatCount / list.length, 3) : 0,
      repeatCount,
      weirdTurns: list.filter((t) => t.weird).length,
      totalTurns: list.length,
      lmModel: fluency.available ? (fluency.policy?.name || null) : null,
      vsaModel,
      turns: list,
    };
  }

  return {
    available: { fluency: Boolean(fluency.available), coherence: Boolean(vsa && coherencePolicy) },
    lmModel: fluency.available ? (fluency.policy?.name || null) : null,
    vsaModel,
    natPolicy,
    scoreTurn,
    summarize,
    close: () => {
      if (vsa && typeof vsa.close === 'function') vsa.close();
      vsa = null;
    },
  };
}

export default createMetricScorer;
