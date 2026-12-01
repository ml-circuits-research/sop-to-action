/**
 * Deterministic hyperdimensional computing (HDC) primitives for the VSA semantic space.
 *
 * The offline builder `tools/build-vsa-index.py` implements the SAME primitives in Python
 * (stdlib only) so that basis vectors are bit-identical in both languages. The only shared
 * sources of floats are: PPMI weights (builder only), L2 normalization, and the cosine.
 * Conventions, identical in both files:
 *
 *   - tokenizer      : lowercase, split on every character outside [a-z0-9];
 *                      identical embedded STOP_WORDS list.
 *   - PRNG           : splitmix64 seeded from sha256("<seed>:ri:<key>") first 8 bytes
 *                      (big endian), so no float ever enters random generation.
 *   - basis vector   : dim entries in {-1, 0, +1}; entry i is non-zero when the low byte
 *                      of the i-th splitmix64 draw is < 26 (density 10.2%), the sign is
 *                      bit 8 of the same draw. Pure integer math => bit-exact across
 *                      implementations.
 *   - int8 vectors   : {v_i} rounded half away from zero after scaling to length 127.
 *   - cosineInt8     : integer dot product divided by the geometric mean of the two
 *                      integer L2 norms (float64 sqrt + one division, correctly rounded
 *                      in both languages). Returns -1..1.
 *
 * Determinism is LAW: same seed + same inputs => identical vectors, always.
 */

import { createHash } from 'node:crypto';

export const DEFAULT_SEED = 'sop-stars-v1';
export const DEFAULT_DIM = 256;
export const BASIS_DENSITY_THRESHOLD = 26; // low byte < 26 => 26/256 = 10.16% density
export const INT8_SCALE = 127;
export const SIMHASH_BANDS = 4;
export const SIMHASH_BITS = 12;

/**
 * English function words removed before any VSA encoding.
 * Must stay byte-identical to STOP_WORDS in tools/build-vsa-index.py.
 */
export const STOP_WORDS = [
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'almost', 'also', 'am',
  'among', 'an', 'and', 'another', 'any', 'are', 'as', 'at', 'be', 'because', 'been',
  'before', 'being', 'below', 'between', 'both', 'but', 'by', 'can', 'cannot', 'could',
  'did', 'do', 'does', 'doing', 'done', 'down', 'during', 'each', 'either', 'else',
  'even', 'ever', 'every', 'few', 'for', 'from', 'further', 'had', 'has', 'have',
  'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how',
  'however', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'least',
  'less', 'like', 'likely', 'many', 'may', 'me', 'might', 'more', 'most', 'much',
  'must', 'my', 'myself', 'near', 'need', 'neither', 'no', 'nor', 'not', 'now', 'of',
  'off', 'often', 'on', 'once', 'one', 'only', 'or', 'other', 'others', 'ought', 'our',
  'ours', 'ourselves', 'out', 'over', 'own', 'perhaps', 'quite', 'rather', 'really',
  'same', 'shall', 'she', 'should', 'since', 'so', 'some', 'such', 'than', 'that',
  'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they',
  'this', 'those', 'though', 'through', 'thus', 'to', 'too', 'under', 'until', 'up',
  'upon', 'us', 'use', 'used', 'very', 'was', 'we', 'well', 'were', 'what', 'when',
  'where', 'whether', 'which', 'while', 'who', 'whom', 'whose', 'why', 'will', 'with',
  'within', 'without', 'would', 'yet', 'you', 'your', 'yours', 'yourself', 'yourselves',
];

const STOP_SET = new Set(STOP_WORDS);

const MASK64 = (1n << 64n) - 1n;
const PRIME64 = 0x9e3779b97f4a7c15n;
const MIX_A = 0xbf58476d1ce4e5b9n;
const MIX_B = 0x94d049bb133111ebn;

/** SplitMix64 generator over BigInt (exact 64-bit wraparound). */
export function splitmix64(stateSeed) {
  let state = stateSeed & MASK64;
  return function next() {
    state = (state + PRIME64) & MASK64;
    let z = state;
    z = ((z ^ (z >> 30n)) * MIX_A) & MASK64;
    z = ((z ^ (z >> 27n)) * MIX_B) & MASK64;
    return (z ^ (z >> 31n)) & MASK64;
  };
}

function bytesToUint64BE(bytes) {
  let value = 0n;
  for (let i = 0; i < 8; i++) {
    value = (value << 8n) | BigInt(bytes[i]);
  }
  return value;
}

/** `sha256(seed + ':' + key)` first 8 bytes, big endian — the only seed mixing step. */
export function seedStateFor(seed, key) {
  const digest = createHash('sha256').update(`${seed}:${key}`, 'utf8').digest();
  return bytesToUint64BE(digest.subarray(0, 8));
}

/** Split text into lowercase [a-z0-9]+ tokens (mirror of the Python builder tokenizer). */
export function tokenizeText(text) {
  const out = [];
  const s = String(text ?? '').toLowerCase();
  let current = '';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    const isDigit = code >= 48 && code <= 57;
    const isLower = code >= 97 && code <= 122;
    if (isDigit || isLower) {
      current += s[i];
    } else if (current) {
      out.push(current);
      current = '';
    }
  }
  if (current) out.push(current);
  return out;
}

/** Content tokens: tokenized minus the stopword list. */
export function contentTokens(text) {
  return tokenizeText(text).filter((tok) => !STOP_SET.has(tok));
}

/** True when the token is a stopword (used by scorers for "content token" definitions). */
export function isStopWord(token) {
  return STOP_SET.has(String(token).toLowerCase());
}

/**
 * Sparse ternary basis vector for a key (token, hyperplane, …): dim entries in {-1, 0, +1}.
 * Bit-exact with `basis_vector()` in tools/build-vsa-index.py.
 */
export function basisVector(key, { dim = DEFAULT_DIM, seed = DEFAULT_SEED } = {}) {
  const next = splitmix64(seedStateFor(seed, `ri:${key}`));
  const vec = new Int8Array(dim);
  for (let i = 0; i < dim; i++) {
    const z = next();
    if (Number(z & 0xffn) < BASIS_DENSITY_THRESHOLD) {
      vec[i] = (z >> 8n) & 1n ? 1 : -1;
    }
  }
  return vec;
}

/** Memoized basis lookup bound to one (seed, dim) pair. */
export function createBasisLookup({ dim = DEFAULT_DIM, seed = DEFAULT_SEED, cacheSize = 20000 } = {}) {
  const cache = new Map();
  return function lookup(key) {
    let vec = cache.get(key);
    if (vec) return vec;
    vec = basisVector(key, { dim, seed });
    if (cache.size >= cacheSize) {
      // Deterministic eviction: drop the oldest insertion (Map preserves insertion order).
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
    cache.set(key, vec);
    return vec;
  };
}

/** Sum of int8 vectors into a float64 accumulator. */
export function accumulate(vectors, weights = null) {
  const list = Array.isArray(vectors) ? vectors : [...vectors];
  const dim = list.reduce((max, v) => Math.max(max, v.length), 0);
  const acc = new Float64Array(dim);
  for (let k = 0; k < list.length; k++) {
    const vec = list[k];
    if (!vec) continue;
    const w = weights ? Number(weights[k] ?? 0) : 1;
    if (!w) continue;
    for (let i = 0; i < vec.length; i++) acc[i] += vec[i] * w;
  }
  return acc;
}

/** L2-normalize then quantize to Int8 (rounded half away from zero, scaled to length 127). */
export function l2normalizeInt8(floatVec) {
  const n = floatVec.length;
  const out = new Int8Array(n);
  let sumSq = 0;
  for (let i = 0; i < n; i++) sumSq += floatVec[i] * floatVec[i];
  if (sumSq <= 0) return out;
  const norm = Math.sqrt(sumSq);
  const scale = INT8_SCALE / norm;
  for (let i = 0; i < n; i++) {
    const value = floatVec[i] * scale;
    const rounded = value >= 0 ? Math.floor(value + 0.5) : Math.ceil(value - 0.5);
    out[i] = rounded > 127 ? 127 : rounded < -127 ? -127 : rounded;
  }
  return out;
}

/** Cosine similarity of two int8 vectors via integer dot product and exact L2 norms. Returns -1..1. */
export function cosineInt8(a, b) {
  if (!a || !b) return 0;
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let sa = 0;
  let sb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i];
    const y = b[i];
    dot += x * y;
    sa += x * x;
    sb += y * y;
  }
  if (!sa || !sb) return 0;
  const cos = dot / (Math.sqrt(sa) * Math.sqrt(sb));
  return cos > 1 ? 1 : cos < -1 ? -1 : cos;
}

/** Superpose int8 vectors and return a quantized int8 centroid. */
export function superposeInt8(vectors, weights = null) {
  return l2normalizeInt8(accumulate(vectors, weights));
}

/** Encode a token list into one int8 vector (basis superposition). Unknown tokens use their basis. */
export function encodeTokens(tokens, basisLookup, weights = null) {
  const vecs = [];
  for (const token of tokens) vecs.push(basisLookup(String(token).toLowerCase()));
  return l2normalizeInt8(accumulate(vecs, weights));
}

/**
 * 4 x 12-bit SimHash bands over 48 seeded sparse hyperplanes (`ri:lsh:<band>:<bit>`).
 * Integer-free of floats except the final sign comparison, which is exact for integers.
 * The hyperplanes depend only on (seed, dim, band, bit), so they are cached across calls.
 */
const SIMHASH_PLANES = new Map();

function simhashPlane(band, bit, dim, seed) {
  const key = `${seed}|${dim}|${band}|${bit}`;
  let plane = SIMHASH_PLANES.get(key);
  if (!plane) {
    plane = basisVector(`lsh:${band}:${bit}`, { dim, seed });
    SIMHASH_PLANES.set(key, plane);
  }
  return plane;
}

export function simhashBands(vec, { seed = DEFAULT_SEED, bands = SIMHASH_BANDS, bits = SIMHASH_BITS } = {}) {
  const dim = vec.length;
  const out = [];
  for (let b = 0; b < bands; b++) {
    let band = 0;
    for (let k = 0; k < bits; k++) {
      const plane = simhashPlane(b, k, dim, seed);
      let dot = 0;
      for (let i = 0; i < dim; i++) dot += vec[i] * plane[i];
      if (dot >= 0) band += 1 << k;
    }
    out.push(band);
  }
  return out;
}
