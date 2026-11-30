import { createHash } from 'node:crypto';
import { formatSop, parseSop, writeVal } from './sop.mjs';

/**
 * SOP Lang Blackboard / SSA Circuit supporting both in-place wave patching (decision-table)
 * and immutable Copy-on-Write overlays with SHA-256 contentHash (beam-kernel / guided-synthesis).
 */
export class Circuit {
  constructor(initialWires = []) {
    this.wires = [];
    this.byId = new Map();
    this.types = new Map();
    this.meta = new Map();
    this.trace = [];
    this.refinedIds = new Set();
    this.seq = 0;
    for (const w of initialWires) this.addWire(w);
  }

  static fromSop(sopText, meta = {}) {
    const c = new Circuit();
    for (const w of parseSop(sopText)) c.addWire(w, meta);
    return c;
  }

  nextId(prefix = 'w') {
    let candidate;
    do {
      this.seq += 1;
      candidate = `${prefix}${this.seq}`;
    } while (this.byId.has(candidate));
    return candidate;
  }

  makeWire(id, type, plainAttrs = {}, kinds = {}) {
    const attrs = {};
    for (const [key, val] of Object.entries(plainAttrs)) {
      if (val === undefined || val === null) continue;
      const arr = Array.isArray(val) ? val : [val];
      if (!arr.length) continue;
      attrs[key] = arr.map((item) => writeVal(item, kinds[key] || null));
    }
    return { id, type, attrs };
  }

  addWire(wire, meta = {}) {
    if (this.byId.has(wire.id)) {
      return this.rewriteWire(wire.id, wire.attrs, { replace: false, ...meta });
    }
    const copy = {
      id: wire.id,
      type: wire.type,
      attrs: Object.fromEntries(Object.entries(wire.attrs || {}).map(([k, vs]) => [k, [...vs]])),
    };
    this.wires.push(copy);
    this.byId.set(copy.id, copy);
    if (!this.types.has(copy.type)) this.types.set(copy.type, []);
    this.types.get(copy.type).push(copy);
    this.meta.set(copy.id, { ...meta });
    return copy;
  }

  rewriteWire(id, newAttrs, { replace = true, ...meta } = {}) {
    const existing = this.byId.get(id);
    if (!existing) return null;
    if (replace) existing.attrs = {};
    for (const [k, vs] of Object.entries(newAttrs || {})) {
      const arr = Array.isArray(vs) ? vs : [vs];
      existing.attrs[k] = [...arr];
    }
    this.meta.set(id, { ...(this.meta.get(id) || {}), ...meta });
    return existing;
  }

  retractWire(id) {
    const existing = this.byId.get(id);
    if (!existing) return false;
    this.byId.delete(id);
    this.meta.delete(id);
    this.wires = this.wires.filter((w) => w.id !== id);
    const tList = this.types.get(existing.type);
    if (tList) {
      const filtered = tList.filter((w) => w.id !== id);
      if (filtered.length) this.types.set(existing.type, filtered);
      else this.types.delete(existing.type);
    }
    return true;
  }

  applyPatch({ add = [], rewrite = [], retract = [] } = {}, meta = {}) {
    const applied = { added: [], rewritten: [], retracted: [] };
    for (const id of retract) {
      if (this.retractWire(id)) applied.retracted.push(id);
    }
    for (const item of rewrite) {
      const res = this.rewriteWire(item.id, item.attrs, { replace: item.replace ?? false, ...meta });
      if (res) applied.rewritten.push(res.id);
    }
    for (const w of add) {
      const res = this.addWire(w, meta);
      if (res) applied.added.push(res.id);
    }
    return applied;
  }

  get(id) {
    const clean = String(id ?? '').replace(/^\$/, '');
    return this.byId.get(clean) || null;
  }

  byType(type) {
    return this.types.get(type) || [];
  }

  activeWires() {
    return this.wires.filter((w) => !this.refinedIds.has(w.id));
  }

  activeByType(type) {
    return (this.types.get(type) || []).filter((w) => !this.refinedIds.has(w.id));
  }

  byTypePrefix(prefix) {
    const out = [];
    for (const [t, list] of this.types.entries()) {
      if (t === prefix || t.startsWith(prefix + '.')) out.push(...list);
    }
    return out;
  }

  fork() {
    const cloned = new Circuit(this.wires);
    for (const [id, m] of this.meta.entries()) cloned.meta.set(id, { ...m });
    cloned.trace = this.trace.map((t) => ({ ...t }));
    cloned.refinedIds = new Set(this.refinedIds);
    cloned.seq = this.seq;
    return cloned;
  }

  /**
   * Immutable Copy-on-Write overlay returning a derived SSA Circuit without mutating `this`.
   */
  withOverlay(addedWires = [], newlyRefinedIds = [], traceEntry = null, meta = { viaOp: 'overlay' }) {
    const next = this.fork();
    for (const id of newlyRefinedIds) next.refinedIds.add(String(id).replace(/^\$/, ''));
    for (const w of addedWires) next.addWire(w, meta);
    if (traceEntry) next.recordTrace(traceEntry);
    return next;
  }

  /** Deterministic SHA-256 signature over active wires for Beam Search deduplication & caching. */
  contentHash() {
    const sigs = this.activeWires()
      .map((w) => `${w.id}|${w.type}|${Object.keys(w.attrs || {}).sort().map((k) => `${k}=${w.attrs[k].join(',')}`).join(';')}`)
      .sort();
    return createHash('sha256').update(sigs.join('\n')).digest('hex').slice(0, 16);
  }

  recordTrace(entry) {
    this.trace.push(entry);
  }

  toSop(filterFn = null) {
    const list = filterFn ? this.wires.filter(filterFn) : this.wires;
    return formatSop(list);
  }
}
