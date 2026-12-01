/**
 * VsaIndex — read-only access to the deterministic VSA index (`build/vsa.sqlite`).
 *
 * Tables (written by tools/build-vsa-index.py):
 *   vsa_meta(key, value)                     dim / seed / counts / model
 *   token_ri(token, vec, freq)               PPMI random-index vector per token (Int8)
 *   wire_vsa(shard, wire_id, vec)            superposition of a wire's text tokens
 *   entity_vsa(entity, vec, simhash_band1..4, wire_count)
 *
 * Graceful degradation is a hard requirement: when `node:sqlite` is unavailable or the
 * index file does not exist, `index.absent` is true and every lookup returns `null`.
 * Callers must treat `null` as "metric unavailable" (never as "score 0").
 */

import { existsSync } from 'node:fs';
import {
  DEFAULT_DIM,
  DEFAULT_SEED,
  accumulate,
  basisVector,
  cosineInt8,
  l2normalizeInt8,
  simhashBands,
} from './hdc.mjs';

let DatabaseSync = null;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch {
  DatabaseSync = null;
}

function toInt8(blob) {
  if (!blob) return null;
  if (blob instanceof Int8Array) return blob;
  if (blob instanceof Uint8Array) return new Int8Array(blob);
  return null;
}

/** Tiny deterministic LRU (Map insertion order) used for hot token/entity vectors. */
class Lru {
  constructor(max = 4096) {
    this.max = max;
    this.map = new Map();
  }

  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    else if (this.map.size >= this.max) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
    this.map.set(key, value);
    return value;
  }
}

export class VsaIndex {
  constructor({ path = null, dim = DEFAULT_DIM, seed = DEFAULT_SEED, cacheSize = 4096 } = {}) {
    this.path = path;
    this.dim = dim;
    this.seed = seed;
    this.absent = true;
    this._db = null;
    this._initError = null;
    this._tokenCache = new Lru(cacheSize);
    this._entityCache = new Lru(cacheSize);
    this._basisCache = new Map();
    this._meta = null;
    if (!path) {
      this._initError = 'no-index-path';
      return;
    }
    if (!DatabaseSync) {
      this._initError = 'node:sqlite unavailable';
      return;
    }
    if (!existsSync(path)) {
      this._initError = 'index-not-found';
      return;
    }
    try {
      this._db = new DatabaseSync(path, { readOnly: true });
      this.absent = false;
    } catch (err) {
      this._initError = err.message;
      this._db = null;
      this.absent = true;
    }
  }

  /** Convenience factory that never throws. */
  static open(path, options = {}) {
    return new VsaIndex({ path, ...options });
  }

  /** Reason the index is unusable (null when available) — useful for eval reports. */
  get unavailableReason() {
    return this.absent ? this._initError || 'absent' : null;
  }

  _get(sql, params) {
    if (!this._db) return null;
    try {
      return this._db.prepare(sql).get(...params) ?? null;
    } catch {
      return null;
    }
  }

  _all(sql, params) {
    if (!this._db) return null;
    try {
      return this._db.prepare(sql).all(...params) ?? [];
    } catch {
      return [];
    }
  }

  /** All metadata keys (dim, seed, counts, built_at, …). */
  meta() {
    if (this.absent) return null;
    if (this._meta) return this._meta;
    const rows = this._all('SELECT key, value FROM vsa_meta', []);
    const meta = {};
    for (const row of rows ?? []) meta[row.key] = row.value;
    this._meta = meta;
    if (meta.dim) this.dim = Number(meta.dim) || this.dim;
    if (meta.seed) this.seed = meta.seed;
    return meta;
  }

  /** Semantic (PPMI random-index) vector of a token, or null when the token is not indexed. */
  tokenVector(token) {
    if (this.absent) return null;
    const key = String(token ?? '').toLowerCase();
    if (!key) return null;
    const cached = this._tokenCache.get(key);
    if (cached !== undefined) return cached;
    const row = this._get('SELECT vec FROM token_ri WHERE token = ?', [key]);
    const vec = toInt8(row?.vec);
    this._tokenCache.set(key, vec);
    return vec;
  }

  /** Deterministic sparse basis vector (available even for out-of-vocabulary tokens). */
  tokenBasis(token) {
    return this.basisFor(token);
  }

  /** Alias kept for callers that read the basis lookup by its hdc.mjs name. */
  basisFor(token) {
    const key = String(token ?? '').toLowerCase();
    const cached = this._basisCache.get(key);
    if (cached) return cached;
    const vec = basisVector(key, { dim: this.dim, seed: this.seed });
    if (this._basisCache.size > 20000) this._basisCache.clear();
    this._basisCache.set(key, vec);
    return vec;
  }

  /** Best available vector for a token: indexed semantic vector, else its basis vector. */
  vectorForToken(token) {
    return this.tokenVector(token) ?? this.basisFor(token);
  }

  /** True when the token has a learned semantic vector. */
  hasToken(token) {
    return this.tokenVector(token) !== null;
  }

  /** Superposition of token vectors (indexed where possible, basis fallback otherwise). */
  encodeTokens(tokens) {
    const vecs = [];
    for (const token of tokens ?? []) vecs.push(this.vectorForToken(token));
    if (!vecs.length) return null;
    return l2normalizeInt8(accumulate(vecs));
  }

  wireVector(shard, wireId) {
    if (this.absent) return null;
    const row = this._get('SELECT vec FROM wire_vsa WHERE shard = ? AND wire_id = ?', [shard, wireId]);
    return toInt8(row?.vec);
  }

  wireVectorById(wireId) {
    if (this.absent) return null;
    const row = this._get('SELECT vec FROM wire_vsa WHERE wire_id = ? LIMIT 1', [wireId]);
    return toInt8(row?.vec);
  }

  entityVector(entity) {
    if (this.absent) return null;
    const key = String(entity ?? '').toLowerCase();
    if (!key) return null;
    const cached = this._entityCache.get(key);
    if (cached !== undefined) return cached;
    const row = this._get('SELECT vec FROM entity_vsa WHERE entity = ?', [key]);
    const vec = toInt8(row?.vec);
    this._entityCache.set(key, vec);
    return vec;
  }

  /** LSH candidate entities whose SimHash bands coincide with any of `bands`. */
  entityBySimHash(bands, limit = 120) {
    if (this.absent || !Array.isArray(bands) || bands.length < 4) return null;
    const rows = this._all(
      `SELECT entity, simhash_band1 AS b1, simhash_band2 AS b2, simhash_band3 AS b3,
              simhash_band4 AS b4
         FROM entity_vsa
        WHERE simhash_band1 = ? OR simhash_band2 = ? OR simhash_band3 = ? OR simhash_band4 = ?
        ORDER BY entity
        LIMIT ?`,
      [bands[0], bands[1], bands[2], bands[3], limit],
    );
    return (rows ?? []).map((row) => ({
      entity: row.entity,
      bands: [row.b1, row.b2, row.b3, row.b4],
    }));
  }

  /** Entities nearest to the superposition of `tokens`, ranked by exact int8 cosine. */
  topEntitiesForTokens(tokens, k = 12, minCos = 0) {
    if (this.absent) return null;
    const query = this.encodeTokens(tokens);
    if (!query) return [];
    // Search a bounded candidate pool by LSH bands of the query vector.
    const candidates = this.entityBySimHash(simhashBands(query, { dim: this.dim, seed: this.seed }), 240) ?? [];
    const scored = [];
    for (const candidate of candidates) {
      const vec = this.entityVector(candidate.entity);
      if (!vec) continue;
      const cos = cosineInt8(query, vec);
      if (cos >= minCos) scored.push({ entity: candidate.entity, cos });
    }
    scored.sort((a, b) => (b.cos - a.cos) || (a.entity < b.entity ? -1 : a.entity > b.entity ? 1 : 0));
    return scored.slice(0, k);
  }

  close() {
    if (this._db) {
      try {
        this._db.close();
      } catch {
        /* ignore */
      }
      this._db = null;
    }
    this.absent = true;
  }
}

export default VsaIndex;
