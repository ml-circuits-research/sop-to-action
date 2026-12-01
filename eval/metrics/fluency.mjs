/**
 * No-LLM fluency metric: a perplexity-style score for reply sentences, computed from an offline
 * Modified Kneser-Ney n-gram LM (`tools/build-ngram-lm.py` -> sqlite) plus declarative hygiene
 * checks. It NEVER generates text; it is a measurement component only.
 *
 * Zero npm deps (node:sqlite). All thresholds live in `knowledge/rules/eval/metrics-fluency.sop`
 * (type `eval.fluency_policy` + `eval.penalty`), loaded and SchemaValidator-checked here. If the
 * LM file is absent the scorer degrades to nulls instead of guessing.
 *
 * TOKENIZER (identical to the trainer's, charCode loops, no regexes):
 *   ASCII A-Z -> a-z; keep [a-z0-9] and every codepoint > 127; everything else separates tokens;
 *   digit-only tokens -> `<num>`; tokens outside the LM vocabulary -> `<unk>`.
 *
 * FORMULA (identical text in tools/build-ngram-lm.py and docs/design/fluency-metrics.md)
 *   Let cc1(w)      = #distinct w' with c(w',w) > 0            (unigram continuation count)
 *       cc2(w1,w2)  = #distinct w0 with c(w0,w1,w2) > 0        (bigram continuation count;
 *                     for w1 = <s> nothing precedes, so cc2 degenerates to the raw bigram count)
 *       c1(w)       = raw unigram count
 *       c2(w1,w2)   = raw bigram count                      (lm_bigram.count)
 *       C2(w1)      = sum over w2 of cc2(w1,w2)             (lm_unigram.ctotal)
 *       CT(w1,w2)   = sum over w3 of c3(w1,w2,w3)           (lm_bigram.ctotal)
 *       D_k         = modified-KN discount for a count equal to k (lm_meta.disc_*_k)
 *       N_k(ctx)    = # of continuations of ctx with count k (n1/n2/n3, n3 = "3 or more")
 *
 *   p1(w)       = cc1(w) / sum_v cc1(v)                                  (lm_meta.unigram_z)
 *   p2(w2|w1)   = (max(cc2(w1,w2) - D(cc2), 0) + G2(w1) * p1(w2)) / C2(w1)
 *       G2(w1)  = D1*N1(w1) + D2*N2(w1) + D3*N3(w1)         over cc2 counts of context w1
 *       C2(w1) == 0 -> p2 = p1(w2)
 *   p3(w3|w1w2) = (max(c3 - D(c3), 0) + G3(w1,w2) * p2(w3|w2)) / CT(w1,w2)
 *       G3(w1,w2) = D1*N1 + D2*N2 + D3*N3                   over c3 counts of context w1w2
 *       CT(w1,w2) == 0 -> p3 = p2(w3|w2)
 *
 *   Order mixing (fixed weights from lm_meta.mix_w1..3): p(w3|w1w2) = w3*p3 + w2*p2 + w1*p1,
 *   because a sparse trigram model over-penalizes an unseen top-order continuation.
 *
 *   Sentence: ppl = exp(-sum log p / n_predicted), with two `<s>` on the left and `</s>` predicted
 *   as the last token. Reply: ppl = exp(-sum log p / sum n_predicted) (length-weighted).
 *   The short-reply LM (`lm_short_*`) is the same formula with the bigram level as the top order.
 *
 * SCORE (constants come from the policy file, never from this module; the perplexity anchors are
 *   ratios of the LM's own corpus self-perplexity lm_meta.train_ppl, so a retrained LM rescales):
 *   flu      = 10 - clamp(ppl_scale * (ln ppl - ln ppl_ok), 0, 10), then
 *              short replies (<= short_cutoff tokens) with ln ppl <= ln short_ppl_max are lifted
 *              to at least short_floor and flagged SHORT-OK (an honest "No." is not punished),
 *              an OVER-LEN length penalty (len_penalty per z above len_z_max) is subtracted, and
 *              the declarative eval.penalty wires are subtracted.
 *   lenZ     = (reply tokens - bucket mean) / bucket sd, using lm_len_stats.
 *   flags    = HIGH-PPL | OVER-LEN | SHORT-OK | REPEAT | HYGIENE (in that order).
 */

import { existsSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../../src/core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../src/core/sop.mjs';

export const DEFAULT_LM_PATH = fileURLToPath(new URL('../../build/fluency-lm.sqlite', import.meta.url));
export const DEFAULT_POLICY_PATH = fileURLToPath(
  new URL('../../knowledge/rules/eval/metrics-fluency.sop', import.meta.url),
);
export const DEFAULT_SCHEMA_PATH = fileURLToPath(
  new URL('../../schemas/w.s2a.eval-metrics.schema.sop', import.meta.url),
);

// Unicode punctuation that must separate tokens instead of becoming tokens of their own
// (dashes, curly quotes, ellipsis, nbsp). Mirrored exactly in tools/build-ngram-lm.py.
const PUNCT_ONLY = [[0x2000, 0x206f], [0x00a0, 0x00a0], [0x00ab, 0x00bb]];

function isPunctOnly(code) {
  for (const [lo, hi] of PUNCT_ONLY) if (code >= lo && code <= hi) return true;
  return false;
}

const BOS = '<s>';
const EOS = '</s>';
const UNK = '<unk>';
const NUM = '<num>';

/** Tokenize text exactly like tools/build-ngram-lm.py (`tokenize`). */
export function tokenize(text) {
  const out = [];
  let cur = '';
  for (const ch of String(text ?? '')) {
    const code = ch.codePointAt(0);
    if (code >= 65 && code <= 90) {
      cur += String.fromCodePoint(code + 32);
    } else if ((code >= 97 && code <= 122) || (code >= 48 && code <= 57)) {
      cur += ch;
    } else if (code > 127 && !isPunctOnly(code)) {
      cur += ch;
    } else if (cur) {
      out.push(cur);
      cur = '';
    }
  }
  if (cur) out.push(cur);
  return out.map((t) => isDigits(t) ? NUM : t);
}

function isDigits(tok) {
  for (const ch of tok) {
    const code = ch.codePointAt(0);
    if (code < 48 || code > 57) return false;
  }
  return tok.length > 0;
}

/** Split text into sentences on . ! ? and newlines, returning token arrays (>= 1 token). */
export function splitSentenceTokens(text) {
  const parts = [];
  let cur = '';
  for (const ch of String(text ?? '')) {
    const code = ch.codePointAt(0);
    if (code === 46 || code === 33 || code === 63 || code === 10) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  return parts.map((p) => tokenize(p)).filter((toks) => toks.length > 0);
}

/**
 * Load + strictly validate the fluency policy data file.
 * Returns { name, order, vocabSize, param, penalties, penaltyByName }.
 */
export function loadFluencyPolicy(policyPath = DEFAULT_POLICY_PATH, schemaPath = DEFAULT_SCHEMA_PATH) {
  const wires = parseSop(readFileSync(policyPath, 'utf8'));
  const mine = wires.filter((w) => w.type === 'eval.fluency_policy' || w.type === 'eval.penalty');
  if (existsSync(schemaPath)) {
    const check = new SchemaValidator([schemaPath]).validate(mine, { strictUnknownTypes: true });
    if (!check.ok) {
      throw new Error(`Invalid fluency policy in ${policyPath}: ${JSON.stringify(check.violations.slice(0, 5))}`);
    }
  }
  const policyWires = mine.filter((w) => w.type === 'eval.fluency_policy');
  if (!policyWires.length) throw new Error(`No eval.fluency_policy wire in ${policyPath}`);
  const wire = policyWires[0];
  const param = {};
  for (const [key, raws] of Object.entries(wire.attrs || {})) {
    if (!key.startsWith('param.')) continue;
    param[key.slice('param.'.length)] = Number(attrFirst(wire, key));
  }
  for (const [key, val] of Object.entries(param)) {
    if (!Number.isFinite(val)) throw new Error(`Non-numeric param.${key} in ${policyPath}`);
  }
  const penalties = [];
  for (const w of mine.filter((p) => p.type === 'eval.penalty')) {
    penalties.push({
      name: attrFirst(w, 'name') || w.id,
      kind: attrFirst(w, 'kind') || 'surface',
      weight: Number(attrFirst(w, 'weight') ?? 0),
      cues: attrValues(w, 'cue').map((v) => String(v)),
      window: attrFirst(w, 'window') !== undefined ? Number(attrFirst(w, 'window')) : null,
    });
  }
  const penaltyByName = new Map(penalties.map((p) => [p.name, p]));
  return {
    name: attrFirst(wire, 'name'),
    order: Number(attrFirst(wire, 'order')),
    vocabSize: Number(attrFirst(wire, 'vocab_size')),
    param,
    penalties,
    penaltyByName,
  };
}

/**
 * Kneser-Ney model over one table family:
 *   full  = lm_unigram / lm_bigram / lm_trigram, top order 3, discounts disc_tg_* / disc_bg_*
 *   short = lm_short_unigram / lm_short_bigram, top order 2, discounts disc_short_*
 */
class KnModel {
  constructor(db, meta, { table, topOrder }) {
    this.db = db;
    this.meta = meta;
    this.table = table;
    this.topOrder = topOrder; // 3 = trigram tables, 2 = bigram tables (short-reply LM)
    const discPrefix = topOrder === 3 ? 'disc_tg_' : 'disc_short_';
    this.z1 = Number(meta[table === 'lm' ? 'unigram_z' : 'short_unigram_z']) || 1;
    this.d1 = Number(meta[`${discPrefix}1`]);
    this.d2 = Number(meta[`${discPrefix}2`]);
    this.d3 = Number(meta[`${discPrefix}3`]);
    // fixed order-mixing weights (lm_meta.mix_w1..3): p = w1*p1 + w2*p2 + w3*p3_kn.
    // A sparse 3-gram model over-penalizes an unseen top-order continuation (~gamma*p2/CT),
    // so the top order is mixed with the lower orders instead of replacing them.
    this.w1 = Number(meta.mix_w1 ?? 0) || 0;
    this.w2 = Number(meta.mix_w2 ?? 0) || 0;
    this.w3 = Number(meta.mix_w3 ?? 0) || 0;
    if (!this.w1 && !this.w2 && !this.w3) this.w3 = 1; // pure KN
    this.bd1 = Number(meta['disc_bg_1']);
    this.bd2 = Number(meta['disc_bg_2']);
    this.bd3 = Number(meta['disc_bg_3']);
    this.qUni = db.prepare(`SELECT tok, count, cont, ctotal, n1, n2, n3 FROM ${table}_unigram WHERE tok = ?`);
    this.qBi = db.prepare(`SELECT w1, w2, count, cont, ctotal, n1, n2, n3 FROM ${table}_bigram WHERE w1 = ? AND w2 = ?`);
    this.qTri = topOrder === 3
      ? db.prepare(`SELECT count FROM ${table}_trigram WHERE w1 = ? AND w2 = ? AND w3 = ?`)
      : null;
    this.uniCache = new Map();
    this.biCache = new Map();
    this.triCache = new Map();
  }

  uni(tok) {
    if (this.uniCache.has(tok)) return this.uniCache.get(tok);
    const row = this.qUni.get(tok);
    const val = row || null;
    this.uniCache.set(tok, val);
    return val;
  }

  bi(w1, w2) {
    const key = w1 + '\u0001' + w2;
    if (this.biCache.has(key)) return this.biCache.get(key);
    const row = this.qBi.get(w1, w2) || null;
    this.biCache.set(key, row);
    return row;
  }

  tri(w1, w2, w3) {
    const key = w1 + '\u0001' + w2 + '\u0001' + w3;
    if (this.triCache.has(key)) return this.triCache.get(key);
    const row = this.qTri ? this.qTri.get(w1, w2, w3) : null;
    const val = row ? Number(row.count) : 0;
    this.triCache.set(key, val);
    return val;
  }

  discount(count, d1, d2, d3) {
    if (count >= 3) return d3;
    if (count === 2) return d2;
    return d1;
  }

  /** p1(w): continuation-unigram probability. */
  p1(tok) {
    const row = this.uni(tok) || this.uni(UNK);
    if (!row) return 1 / this.z1;
    return Number(row.cont) / this.z1;
  }

  /**
   * p2(w2|w1), the bigram level of either model.
   * Full LM: continuation counts (cc2 from the trigram table), C2(w1) on the unigram row.
   * Short LM: the bigram level IS the top order, so raw counts and C2(w1) = raw c(w1) on the
   * bigram row's `ctotal` (the short tables carry no trigram continuation counts).
   */
  p2(w1, w2) {
    const p1w2 = this.p1(w2);
    const row = this.bi(w1, w2);
    if (this.topOrder === 3) {
      const ctx = this.uni(w1);
      const ctxTotal = ctx ? Number(ctx.ctotal) : 0;
      if (!ctxTotal) return p1w2;
      const own = row ? Number(row.cont) : 0;
      // gamma is a COUNT-mass (D1*N1 + D2*N2 + D3*N3); only the whole numerator is divided
      // by the context total, otherwise the interpolation would square the shrink.
      const g = this.bd1 * Number(ctx.n1) + this.bd2 * Number(ctx.n2) + this.bd3 * Number(ctx.n3);
      return (Math.max(own - this.discount(own, this.bd1, this.bd2, this.bd3), 0) + g * p1w2) / ctxTotal;
    }
    const ctxTotal = row ? Number(row.ctotal) : 0;
    if (!ctxTotal) return p1w2;
    const own = Number(row.count);
    const g = this.d1 * Number(row.n1) + this.d2 * Number(row.n2) + this.d3 * Number(row.n3);
    return (Math.max(own - this.discount(own, this.d1, this.d2, this.d3), 0) + g * p1w2) / ctxTotal;
  }

  /** log p(w3|w1,w2) = log(w3*p3_kn + w2*p2 + w1*p1) (short LM: w2*p2 + w1*p1). */
  logp(w1, w2, w3) {
    const p1w = this.p1(w3);
    const p2w = this.p2(w2, w3);
    if (this.topOrder !== 3) return Math.log(Math.max(this.w2 * p2w + this.w1 * p1w, 1e-12));
    const row = this.bi(w1, w2);
    const ctxTotal = row ? Number(row.ctotal) : 0;
    let p3w = p2w;
    if (ctxTotal) {
      const count = this.tri(w1, w2, w3);
      const g = this.d1 * Number(row.n1) + this.d2 * Number(row.n2) + this.d3 * Number(row.n3);
      p3w = (Math.max(count - this.discount(count, this.d1, this.d2, this.d3), 0) + g * p2w) / ctxTotal;
    }
    return Math.log(Math.max(this.w3 * p3w + this.w2 * p2w + this.w1 * p1w, 1e-12));
  }

  /** Sentence log-likelihood + number of predicted tokens (words + </s>). */
  sentenceLogp(tokens) {
    if (this.topOrder !== 3) {
      const seq = [BOS, ...tokens, EOS];
      let logp = 0;
      for (let i = 1; i < seq.length; i++) logp += this.logp(seq[i - 2] ?? BOS, seq[i - 1], seq[i]);
      return { logp, n: seq.length - 1 };
    }
    const seq = [BOS, BOS, ...tokens, EOS];
    let logp = 0;
    for (let i = 2; i < seq.length; i++) logp += this.logp(seq[i - 2], seq[i - 1], seq[i]);
    return { logp, n: seq.length - 2 };
  }
}

function clampNum(x, lo, hi) {
  if (!Number.isFinite(x)) return lo;
  return x < lo ? lo : (x > hi ? hi : x);
}

function round(x, digits = 3) {
  if (!Number.isFinite(x)) return x;
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

function countOccurrences(haystack, needle) {
  if (!needle) return 0;
  let count = 0;
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    count += 1;
    idx = haystack.indexOf(needle, idx + needle.length);
  }
  return count;
}

/** Repeated-clause detector: an n-gram of `window` tokens that appears more than once. */
function countRepeatedClauses(tokens, window) {
  const w = Math.max(2, window || 5);
  if (tokens.length < w * 2) return 0;
  const seen = new Map();
  for (let i = 0; i + w <= tokens.length; i++) {
    const key = tokens.slice(i, i + w).join(' ');
    seen.set(key, (seen.get(key) || 0) + 1);
  }
  let extra = 0;
  for (const count of seen.values()) if (count > 1) extra += count - 1;
  return extra;
}

const NULL_RESULT = Object.freeze({ flu: null, ppl: null, lenZ: null, flags: [] });

/**
 * Create a fluency scorer over an offline LM file.
 * Returns { available, model, policy, scoreReply(replyText, policyOverride) }.
 * When the LM (or its policy) is missing, `available` is false and scoreReply returns nulls.
 */
export function createFluencyScorer({ lmPath = DEFAULT_LM_PATH, policy = null, policyPath = DEFAULT_POLICY_PATH } = {}) {
  const scorerPolicy = policy || (existsSync(policyPath) ? loadFluencyPolicy(policyPath) : null);
  if (!scorerPolicy || !lmPath || !existsSync(lmPath)) {
    return {
      available: false,
      model: null,
      policy: scorerPolicy,
      scoreReply: () => ({ ...NULL_RESULT }),
    };
  }
  const db = new DatabaseSync(lmPath, { readOnly: true });
  const meta = {};
  for (const row of db.prepare('SELECT key, value FROM lm_meta').all()) meta[row.key] = row.value;
  const full = new KnModel(db, meta, { table: 'lm', topOrder: 3 });
  const short = new KnModel(db, meta, { table: 'lm_short', topOrder: 2 });
  const lenRows = db.prepare('SELECT bucket, lo, hi, mean, sd, count FROM lm_len_stats ORDER BY bucket').all();
  // vocabulary of the capped LM: anything else is scored as `<unk>` (as the trainer counted it).
  // `rare_fold_count` additionally folds types whose corpus count is below the policy threshold
  // into `<unk>`: with a few-million-token corpus a single rare proper noun would otherwise
  // dominate a whole sentence's perplexity, which says nothing about fluency.
  const uniCounts = new Map(db.prepare('SELECT tok, count FROM lm_unigram').all().map((r) => [r.tok, Number(r.count)]));
  const makeMapper = (rareFold) => (tok) => {
    const count = uniCounts.get(tok);
    if (count === undefined) return UNK;
    return count >= rareFold ? tok : UNK;
  };

  function lenZFor(tokenCount) {
    let row = null;
    for (const r of lenRows) {
      if (tokenCount >= Number(r.lo) && tokenCount <= Number(r.hi)) {
        row = r;
        break;
      }
    }
    const last = lenRows[lenRows.length - 1];
    const chosen = row || last;
    if (!chosen) return null;
    const sd = Math.max(Number(chosen.sd), 0.5);
    return { z: (tokenCount - Number(chosen.mean)) / sd, bucket: Number(chosen.bucket) };
  }

  function scoreReply(replyText, policyOverride = null) {
    const pol = policyOverride || scorerPolicy;
    const param = pol.param || {};
    const text = String(replyText ?? '');
    const sentences = splitSentenceTokens(text);
    const flat = [];
    for (const s of sentences) flat.push(...s);
    if (!sentences.length) return { ...NULL_RESULT, flags: [] };

    const mapToken = makeMapper(param.rare_fold_count ?? 0);
    const shortCutoff = param.short_cutoff ?? 4;
    const useShort = flat.length <= shortCutoff;
    const model = useShort ? short : full;

    let totalLogp = 0;
    let totalN = 0;
    for (const raw of sentences) {
      const toks = raw.map(mapToken);
      const { logp, n } = model.sentenceLogp(toks);
      totalLogp += logp;
      totalN += n;
    }
    const ppl = Math.exp(-totalLogp / Math.max(totalN, 1));
    const lnPpl = Math.log(ppl);

    const flags = [];
    // The perplexity anchors are RATIOS of this LM's own corpus self-perplexity
    // (lm_meta.train_ppl), so retraining the LM rescales them without touching a threshold.
    // An absolute ppl_ok / ppl_high / short_ppl_max in the policy wins instead if present.
    const anchor = Number(meta.train_ppl);
    const pplOk = Number.isFinite(param.ppl_ok)
      ? param.ppl_ok
      : param.ppl_ok_ratio * anchor;
    if (!Number.isFinite(pplOk) || pplOk <= 0) {
      throw new Error('Fluency policy has no usable ppl_ok / ppl_ok_ratio anchor');
    }
    let flu = 10 - clampNum(param.ppl_scale * (lnPpl - Math.log(pplOk)), 0, 10);

    const shortMax = Number.isFinite(param.short_ppl_max)
      ? param.short_ppl_max
      : param.short_ppl_max_ratio * anchor;
    if (useShort && lnPpl <= Math.log(shortMax)) {
      flu = Math.max(flu, param.short_floor);
      flags.push('SHORT-OK');
    }

    const pplHigh = Number.isFinite(param.ppl_high) ? param.ppl_high : param.ppl_high_ratio * anchor;
    // A short reply is judged by the short-reply LM's own gate: the long-form HIGH-PPL threshold
    // (calibrated on full sentences) would fire on a one-word answer.
    if (ppl > (useShort ? shortMax : pplHigh)) flags.push('HIGH-PPL');

    const lenInfo = lenZFor(flat.length);
    let lenZ = null;
    if (lenInfo) {
      lenZ = round(lenInfo.z, 3);
      const zMax = param.len_z_max;
      if (lenInfo.z > zMax) {
        flags.push('OVER-LEN');
        flu -= (param.len_penalty ?? 0) * (lenInfo.z - zMax);
      }
    }

    // Declarative hygiene penalties from the policy file (surface cues + repeated clauses).
    for (const pen of pol.penalties || []) {
      if (pen.kind === 'structure') {
        const extra = countRepeatedClauses(flat, pen.window ?? 5);
        if (extra > 0) {
          flu -= pen.weight * Math.min(extra, 3);
          flags.push('REPEAT');
        }
        continue;
      }
      let hits = 0;
      for (const cue of pen.cues) {
        if (countOccurrences(text, cue) > 0) hits += 1;
      }
      if (hits > 0) {
        flu -= pen.weight * hits;
        flags.push('HYGIENE');
      }
    }

    return {
      flu: round(clampNum(flu, 0, 10), 3),
      ppl: round(ppl, 2),
      lenZ,
      flags,
      tokens: flat.length,
      sentences: sentences.length,
      shortPath: useShort,
      lmModel: meta.model,
    };
  }

  return { available: true, model: { full, short, meta }, policy: scorerPolicy, scoreReply };
}
