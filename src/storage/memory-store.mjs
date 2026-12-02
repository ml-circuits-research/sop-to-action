import { readFileSync } from 'node:fs';
import { parseSop } from '../core/sop.mjs';
import { discoverSopSources, extractWireTokens } from './sop-discovery.mjs';

/**
 * Pure In-Memory SOP Storage Strategy.
 * Parses all primary `.sop` files into RAM on open() and persists NOTHING to disk.
 */
export class MemoryStore {
  constructor(options = {}) {
    this.options = options;
    this.name = 'memory';
    this.opened = false;
    this.revision = 1;
    this.sources = [];
    this.wiresBySeq = [];
    this.byShard = new Map();
    this.byType = new Map();
    this.byToken = new Map();
    this.byRole = new Map();
    this.syncStats = { filesRead: 0, filesSkipped: 0, parseMs: 0 };
  }

  open() {
    if (this.opened) return this.getStats();
    const t0 = performance.now();
    this.sources = discoverSopSources(this.options);
    let parsedFiles = 0;

    for (const src of this.sources) {
      if (src.role === 'ignore_entity') continue;
      const text = readFileSync(src.absPath, 'utf8');
      const wires = parseSop(text);
      parsedFiles += 1;
      for (const w of wires) {
        this._indexWire(w, src.shardId, src.role, src.relPath);
      }
    }

    this.syncStats = {
      filesDiscovered: this.sources.length,
      filesRead: parsedFiles,
      filesSkipped: 0,
      parseMs: performance.now() - t0,
    };
    this.opened = true;
    return this.getStats();
  }

  _indexWire(wire, shardId, role, relPath = shardId) {
    if (wire.type === 'k.words.sense') {
      const pos = wire.attrs?.pos?.[0];
      const n = wire.attrs?.n?.[0];
      if (pos !== 'noun' || n !== '1') return;
    }

    const seq = this.wiresBySeq.length;
    const rec = { seq, wire, shardId, role, relPath };
    this.wiresBySeq.push(rec);

    if (!this.byShard.has(shardId)) this.byShard.set(shardId, []);
    this.byShard.get(shardId).push(rec);

    if (!this.byRole.has(role)) this.byRole.set(role, []);
    this.byRole.get(role).push(rec);

    if (!this.byType.has(wire.type)) this.byType.set(wire.type, []);
    this.byType.get(wire.type).push(rec);

    if (role === 'fact') {
      const { tokens } = extractWireTokens(wire);
      for (const tok of tokens) {
        if (!this.byToken.has(tok)) this.byToken.set(tok, []);
        this.byToken.get(tok).push(rec);
      }
    }
  }

  appendExternalSop(sopText, label = 'external') {
    const wires = parseSop(sopText);
    for (const w of wires) {
      this._indexWire(w, label, 'fact', label);
    }
    this.revision += 1;
    return wires.length;
  }

  getByRole(role) {
    return this.byRole.get(role) || [];
  }

  getByShard(shardId) {
    return this.byShard.get(shardId) || [];
  }

  getByType(type) {
    return this.byType.get(type) || [];
  }

  getShardsForToken(token) {
    const recs = this.byToken.get(String(token ?? '').trim().toLowerCase()) || [];
    return [...new Set(recs.map((r) => r.shardId))];
  }

  searchByToken(token, limit = 60) {
    const clean = String(token ?? '').trim().toLowerCase();
    if (!clean) return [];
    const recs = this.byToken.get(clean) || [];
    return recs.slice(0, limit);
  }

  countByToken(token) {
    const clean = String(token ?? '').trim().toLowerCase();
    return (this.byToken.get(clean) || []).length;
  }

  tokensWithPrefix(prefix, limit = 64) {
    const clean = String(prefix ?? '').trim().toLowerCase();
    if (!clean) return [];
    const out = [];
    for (const token of this.byToken.keys()) {
      if (!token.startsWith(clean)) continue;
      out.push(token);
      if (out.length >= limit) break;
    }
    return out;
  }

  getStats() {
    return {
      backend: 'memory',
      revision: this.revision,
      wireCount: this.wiresBySeq.length,
      shardCount: this.byShard.size,
      ...this.syncStats,
    };
  }

  close() {
    // Nothing to flush or close; strictly non-persistent.
  }
}
