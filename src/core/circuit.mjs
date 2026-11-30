import { formatSop, parseSop, writeVal } from './sop.mjs';

/**
 * Mutable SOP Lang Blackboard representing the live symbolic state of a conversation turn.
 * Maintains insertion order, fast type/id lookups, provenance metadata, and an explicit trace.
 */
export class Circuit {
  constructor(initialWires = []) {
    this.wires = [];
    this.byId = new Map();
    this.types = new Map();
    this.meta = new Map();
    this.trace = [];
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

  /** Build a wire object from plain JS attrs ({ key: val | val[] }) with optional value kinds. */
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
    cloned.seq = this.seq;
    return cloned;
  }

  recordTrace(entry) {
    this.trace.push(entry);
  }

  toSop(filterFn = null) {
    const list = filterFn ? this.wires.filter(filterFn) : this.wires;
    return formatSop(list);
  }
}
