/**
 * No-LLM coherence / weirdness metric: does the reply's semantic content touch the turn's
 * context? It NEVER generates text; it is a measurement component only.
 *
 * The semantic space is the deterministic PPMI random-index space built offline by
 * tools/build-vsa-index.py and read through `VsaIndex` (src/vsa/index.mjs). A reply can be
 * perfectly fluent and still be *weird* — the failure classes D1 (keyword retrieval wins over
 * semantics: the werewolf shard for "what is a moon?") and D9 (dataset voice leakage) of
 * docs/quality/failure-analysis-2026-12-01.md are exactly this metric's targets.
 *
 * CONTEXT VECTOR (five weighted sources, superposed, Int8):
 *   1. the user turn's content tokens
 *   2. the intent targets (`intentTargets`)
 *   3. the QUD / discourse topic context (`qudContext`)
 *   4. the policy's intent frame for `qKind` (eval.intent_frame — e.g. a definition question
 *      reaches out toward definition vocabulary instead of punishing a reply for not echoing
 *      the question's own words)
 *   5. the retrieved knowledge findings (`candidateFindingTexts`)
 *
 * REPLY VECTOR: superposition of the reply's content token vectors.
 *
 * SCORE (every constant comes from knowledge/rules/eval/metrics-coherence.sop, never from here):
 *   cos       = cosineInt8(contextVec, replyVec)                        (-1..1)
 *   norm      = clamp((cos - alien_cos) / (coh_full_cos - alien_cos), 0, 1)
 *   coh       = 10 * norm, rounded                                       (0..10)
 *   short replies (<= short_reply_floor content tokens) are lifted to at least
 *   short_reply_min_coh and their intrusion share is multiplied by
 *   short_reply_intrusion_scale, so "No." is never punished for being short
 *   intrusion = share of the reply's distinct content tokens that are alien to the context:
 *               a token with no learned corpus vector, or whose own cosine against the context
 *               vector is below intrusion_floor
 *   flags     = WEIRD (norm < weird_coh_max), INTRUSION (intrusion > intrusion_cap),
 *               VOICE (a dataset-voice eval.penalty cue appears in the reply),
 *               SHORT-OK (the short-reply floor was applied)
 *
 * Determinism: no randomness, no clock, no I/O beyond the policy file and the sqlite index.
 * Degradation: an absent index (or a turn with no context / no reply content) returns
 * `{ coh: null, intrusion: null, weird: null, flags: [] }` — null means "metric unavailable",
 * never "score 0".
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../../src/core/sop.mjs';
import { SchemaValidator } from '../../src/core/schema-validator.mjs';
import {
  accumulate,
  contentTokens,
  cosineInt8,
  l2normalizeInt8,
  tokenizeText,
} from '../../src/vsa/hdc.mjs';

export const DEFAULT_POLICY_PATH = fileURLToPath(
  new URL('../../knowledge/rules/eval/metrics-coherence.sop', import.meta.url),
);
export const DEFAULT_SCHEMA_PATH = fileURLToPath(
  new URL('../../schemas/w.s2a.eval-metrics.schema.sop', import.meta.url),
);

/** Params the scorer cannot run without (a missing one is a policy-data bug, not a default). */
const REQUIRED_PARAMS = [
  'alien_cos',
  'coh_full_cos',
  'weird_coh_max',
  'intrusion_cap',
  'intrusion_floor',
  'short_reply_floor',
  'short_reply_min_coh',
  'short_reply_intrusion_scale',
  'w_user',
  'w_targets',
  'w_qud',
  'w_frame',
  'w_findings',
  'source_token_cap',
];

const NULL_SCORE = Object.freeze({ coh: null, intrusion: null, weird: null, flags: [] });

/** Read a `param.*` attribute value as a number when it is numeric, else keep the string. */
function paramValue(raw) {
  const text = String(raw);
  const num = Number(text);
  return text.trim() !== '' && Number.isFinite(num) ? num : text;
}

/**
 * Load + SchemaValidator-check the coherence policy data.
 * Returns { name, kind, params, frames: Map<q_kind, tokens[]>, penalties, penaltyByName }.
 */
export function loadCoherencePolicy(
  policyPath = DEFAULT_POLICY_PATH,
  schemaPath = DEFAULT_SCHEMA_PATH,
) {
  const wires = parseSop(readFileSync(policyPath, 'utf8'));
  const mine = wires.filter(
    (w) =>
      w.type === 'eval.metric_policy' ||
      w.type === 'eval.intent_frame' ||
      w.type === 'eval.penalty',
  );
  const check = new SchemaValidator([schemaPath]).validate(mine);
  if (!check.ok) {
    throw new Error(
      `Invalid metrics policy in ${policyPath}: ${JSON.stringify(check.violations.slice(0, 5))}`,
    );
  }

  const policyWires = mine.filter((w) => w.type === 'eval.metric_policy');
  const wire =
    policyWires.find((w) => attrFirst(w, 'name') === 'coherence') ||
    policyWires.find((w) => attrFirst(w, 'kind') === 'coherence');
  if (!wire) throw new Error(`No coherence eval.metric_policy wire in ${policyPath}`);

  const params = {};
  for (const key of Object.keys(wire.attrs || {})) {
    if (!key.startsWith('param.')) continue;
    params[key.slice('param.'.length)] = paramValue(attrFirst(wire, key));
  }
  for (const key of REQUIRED_PARAMS) {
    if (!Number.isFinite(params[key])) {
      throw new Error(`Missing or non-numeric param.${key} in ${policyPath}`);
    }
  }

  const frames = new Map();
  for (const frameWire of mine.filter((w) => w.type === 'eval.intent_frame')) {
    const qKind = attrFirst(frameWire, 'q_kind');
    if (!qKind) continue;
    const tokens = [];
    for (const value of attrValues(frameWire, 'frame')) {
      for (const token of tokenizeText(value)) tokens.push(token);
    }
    frames.set(String(qKind), tokens);
  }

  const penalties = mine
    .filter((w) => w.type === 'eval.penalty')
    .map((p) => ({
      name: attrFirst(p, 'name') || p.id,
      kind: attrFirst(p, 'kind') || 'surface',
      weight: Number(attrFirst(p, 'weight') ?? 0),
      scope: attrFirst(p, 'scope') || 'turn',
      cues: attrValues(p, 'cue').map((cue) => String(cue).toLowerCase()),
    }));

  return {
    name: attrFirst(wire, 'name'),
    kind: attrFirst(wire, 'kind'),
    weight: Number(attrFirst(wire, 'weight') ?? 0),
    params,
    frames,
    penalties,
    penaltyByName: new Map(penalties.map((p) => [p.name, p])),
    source: policyPath,
  };
}

function asText(value) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map((item) => asText(item)).join(' ');
  if (typeof value === 'object') return asText(value.text ?? value.value ?? '');
  return String(value);
}

function capTokens(tokens, cap) {
  return cap > 0 && tokens.length > cap ? tokens.slice(0, cap) : tokens;
}

/** Weighted superposition of the tokens' vectors (learned vector first, basis as fallback). */
function superposeTokens(vsa, tokens, weights) {
  const vectors = [];
  const useWeights = [];
  for (let i = 0; i < tokens.length; i++) {
    const vec = vsa.tokenVector(tokens[i]) || vsa.basisFor(tokens[i]);
    if (!vec) continue;
    vectors.push(vec);
    useWeights.push(weights[i]);
  }
  if (!vectors.length) return null;
  return l2normalizeInt8(accumulate(vectors, useWeights));
}

/** True when one of `cues` occurs in `text` as a whole-token phrase (punctuation-insensitive). */
export function cueHit(text, cues) {
  const tokens = tokenizeText(text);
  if (!tokens.length) return null;
  const padded = ` ${tokens.join(' ')} `;
  for (const cue of cues) {
    const cueTokens = tokenizeText(cue);
    if (!cueTokens.length) continue;
    if (padded.includes(` ${cueTokens.join(' ')} `)) return cue;
  }
  return null;
}

/**
 * Score one reply against its turn context.
 *
 * @param {object} input
 * @param {string} input.replyText   the realized reply
 * @param {string} input.userText    the user turn (raw text)
 * @param {string[]|string} [input.intentTargets]  intent entity targets for the turn
 * @param {string[]|string} [input.qudContext]     QUD / discourse topic context
 * @param {string} [input.qKind]                   question kind (selects the eval.intent_frame)
 * @param {string[]|object[]} [input.candidateFindingTexts]  retrieved knowledge text
 * @param {import('../vsa/index.mjs').VsaIndex} input.vsa  loaded index (null/absent => nulls)
 * @param {object} [input.policy]    result of loadCoherencePolicy() (loaded on demand)
 * @returns {{coh:number|null, intrusion:number|null, weird:boolean|null, flags:string[]}}
 */
export function scoreCoherence({
  replyText = '',
  userText = '',
  intentTargets = [],
  qudContext = [],
  qKind = null,
  candidateFindingTexts = [],
  vsa = null,
  policy = null,
} = {}) {
  if (!vsa || vsa.absent) return { ...NULL_SCORE };

  const pol = policy || loadCoherencePolicy();
  const p = pol.params;
  const cap = p.source_token_cap;

  const replyTokens = contentTokens(replyText);
  const sources = [
    { tokens: capTokens(contentTokens(userText), cap), weight: p.w_user },
    { tokens: capTokens(contentTokens(asText(intentTargets)), cap), weight: p.w_targets },
    { tokens: capTokens(contentTokens(asText(qudContext)), cap), weight: p.w_qud },
    { tokens: capTokens(pol.frames.get(String(qKind)) || [], cap), weight: p.w_frame },
    { tokens: capTokens(contentTokens(asText(candidateFindingTexts)), cap), weight: p.w_findings },
  ];

  const contextTokens = [];
  const contextWeights = [];
  for (const source of sources) {
    for (const token of source.tokens) {
      contextTokens.push(token);
      contextWeights.push(source.weight);
    }
  }
  if (!contextTokens.length || !replyTokens.length) {
    return { ...NULL_SCORE, contextTokens: contextTokens.length, replyTokens: replyTokens.length };
  }

  // Learned (PPMI) vectors are what carry meaning; a token with no corpus vector falls back to
  // its deterministic basis vector, so an out-of-corpus turn still yields a measurement.
  const contextVec = superposeTokens(vsa, contextTokens, contextWeights);
  if (!contextVec) return { ...NULL_SCORE };
  const replyVec = superposeTokens(vsa, replyTokens, new Array(replyTokens.length).fill(1));
  if (!replyVec) return { ...NULL_SCORE };

  const cos = cosineInt8(contextVec, replyVec);
  const span = p.coh_full_cos - p.alien_cos;
  let norm = span > 0 ? (cos - p.alien_cos) / span : 0;
  norm = norm > 1 ? 1 : norm < 0 ? 0 : norm;

  // Intrusion: distinct reply content tokens whose own meaning is alien to the context.
  const distinct = [...new Set(replyTokens)];
  let intruders = 0;
  for (const token of distinct) {
    const vec = vsa.tokenVector(token);
    if (!vec) {
      intruders += 1;
      continue;
    }
    if (cosineInt8(vec, contextVec) < p.intrusion_floor) intruders += 1;
  }
  let intrusion = distinct.length ? intruders / distinct.length : 0;

  const flags = [];
  const shortReply = replyTokens.length <= p.short_reply_floor;
  if (shortReply) {
    intrusion *= p.short_reply_intrusion_scale;
    const floorNorm = p.short_reply_min_coh / 10;
    if (norm < floorNorm) norm = floorNorm;
    flags.push('SHORT-OK');
  }

  const decimals = Number.isFinite(p.coh_decimals) ? p.coh_decimals : 1;
  const factor = 10 ** decimals;
  const coh = Math.round(norm * 10 * factor) / factor;

  const weird = norm < p.weird_coh_max;
  if (weird) flags.unshift('WEIRD');
  if (intrusion > p.intrusion_cap) flags.push('INTRUSION');

  for (const penalty of pol.penalties) {
    if (penalty.kind !== 'voice') continue;
    if (cueHit(replyText, penalty.cues)) {
      if (!flags.includes('VOICE')) flags.push('VOICE');
      break;
    }
  }

  return {
    coh,
    intrusion: Math.round(intrusion * 1000) / 1000,
    weird,
    flags,
    cos: Math.round(cos * 1000) / 1000,
    norm: Math.round(norm * 1000) / 1000,
    contextTokens: contextTokens.length,
    replyTokens: replyTokens.length,
    policy: pol.name,
  };
}

export default scoreCoherence;
