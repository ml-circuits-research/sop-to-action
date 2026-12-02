import { readFileSync } from 'node:fs';
import { attrFirst, attrValues, parseSop, readVal } from './sop.mjs';

function tokenFitsKind(val, kind) {
  if (kind === 'any') return true;
  if (kind === 'atom') return val.kind === 'atom';
  if (kind === 'string') return val.kind === 'string';
  if (kind === 'ref' || kind === 'var') return val.kind === kind;
  if (kind === 'boolean') return val.kind === 'atom' && (val.v === 'true' || val.v === 'false');
  if (kind === 'integer') return val.kind === 'atom' && /^-?\d+$/.test(val.v);
  if (kind === 'number') return val.kind === 'atom' && val.v.trim() !== '' && Number.isFinite(Number(val.v));
  return false;
}

/**
 * Lightweight zero-dependency validator for SOP Lang v1.1 closed schemas (`core.type` + `core.slot`),
 * supporting `closed=true`, `required`, `present=true`, `many=true`, `prefix=true`, `enum`, `kind`,
 * `min`/`max`, and strict `type=T by=K strict=true` joins.
 */
export class SchemaValidator {
  #revision = 0;

  get revision() { return this.#revision; }

  constructor(schemaFiles = []) {
    this.types = new Map();
    for (const file of schemaFiles) {
      this.loadSchemaText(readFileSync(file, 'utf8'));
    }
  }

  _ensureType(name) {
    if (!this.types.has(name)) {
      this.types.set(name, {
        name,
        closed: false,
        extends: [],
        exactSlots: new Map(),
        prefixSlots: [],
      });
    }
    return this.types.get(name);
  }

  loadSchemaText(sopText) {
    const wires = parseSop(sopText);
    this.#revision += 1;
    for (const w of wires) {
      if (w.type === 'core.type') {
        const ofType = attrFirst(w, 'of');
        if (!ofType) continue;
        const t = this._ensureType(ofType);
        if (attrFirst(w, 'closed') === 'true') t.closed = true;
        for (const ext of attrValues(w, 'extends')) {
          if (!t.extends.includes(ext)) t.extends.push(ext);
        }
      } else if (w.type === 'core.slot') {
        const ofType = attrFirst(w, 'of');
        const key = attrFirst(w, 'key');
        if (!ofType || !key) continue;
        const t = this._ensureType(ofType);
        const slot = {
          key,
          prefix: attrFirst(w, 'prefix') === 'true',
          required: attrFirst(w, 'required') === 'true',
          present: attrFirst(w, 'present') === 'true',
          many: attrFirst(w, 'many') === 'true',
          kinds: attrValues(w, 'kind'),
          enums: attrValues(w, 'enum'),
          min: attrFirst(w, 'min') !== undefined ? Number(attrFirst(w, 'min')) : null,
          max: attrFirst(w, 'max') !== undefined ? Number(attrFirst(w, 'max')) : null,
          types: attrValues(w, 'type'),
          by: attrFirst(w, 'by') || null,
          strict: attrFirst(w, 'strict') === 'true',
        };
        if (slot.prefix) {
          t.prefixSlots = t.prefixSlots.filter((s) => s.key !== key);
          t.prefixSlots.push(slot);
          t.prefixSlots.sort((a, b) => b.key.length - a.key.length);
        } else {
          t.exactSlots.set(key, slot);
        }
      }
    }
  }

  _collectHierarchy(typeName, seen = new Set()) {
    if (!typeName || seen.has(typeName)) return [];
    seen.add(typeName);
    const t = this.types.get(typeName);
    if (!t) return [];
    const chain = [t];
    for (const p of t.extends) {
      chain.push(...this._collectHierarchy(p, seen));
    }
    return chain;
  }

  _resolveTypeSpec(typeName) {
    const chain = this._collectHierarchy(typeName);
    if (!chain.length) return null;
    let closed = false;
    const exactSlots = new Map();
    const prefixSlots = [];
    for (let i = chain.length - 1; i >= 0; i--) {
      const node = chain[i];
      if (node.closed) closed = true;
      for (const [k, slot] of node.exactSlots.entries()) exactSlots.set(k, slot);
      for (const ps of node.prefixSlots) prefixSlots.push(ps);
    }
    prefixSlots.sort((a, b) => b.key.length - a.key.length);
    return { closed, exactSlots, prefixSlots };
  }

  _findSlot(spec, key) {
    if (spec.exactSlots.has(key)) return spec.exactSlots.get(key);
    for (const ps of spec.prefixSlots) {
      if (key.startsWith(ps.key)) return ps;
    }
    return null;
  }

  /** Whether the declaration permits a statically named field, including inherited slots. */
  permitsSlot(typeName, key) {
    const spec = this._resolveTypeSpec(typeName);
    return !spec?.closed || key.startsWith('core.') || Boolean(this._findSlot(spec, key));
  }

  declaresSlot(typeName, key) {
    const spec = this._resolveTypeSpec(typeName);
    return Boolean(spec && this._findSlot(spec, key));
  }

  /** Whether a statically named field is declared to hold references. */
  declaresRefSlot(typeName, key) {
    const spec = this._resolveTypeSpec(typeName);
    const slot = spec && this._findSlot(spec, key);
    return slot?.kinds.length === 1 && slot.kinds[0] === 'ref';
  }

  /** Exact slots that need a value, including inherited declarations. */
  requiredSlots(typeName) {
    const spec = this._resolveTypeSpec(typeName);
    if (!spec) return [];
    return [...spec.exactSlots.values()].filter((slot) => slot.required || slot.present).map(({ key }) => key);
  }

  _typeMatches(actualType, expectedTypes) {
    if (!expectedTypes.length) return true;
    const chainNames = new Set(this._collectHierarchy(actualType).map((t) => t.name));
    chainNames.add(actualType);
    return expectedTypes.some((et) => chainNames.has(et));
  }

  /** Validate an array of parsed SOP wires (or a Circuit instance via `circuit.wires`). */
  validate(wiresOrCircuit, { strictUnknownTypes = false, referenceWires = [] } = {}) {
    const wires = Array.isArray(wiresOrCircuit) ? wiresOrCircuit : (wiresOrCircuit?.wires || []);
    const violations = [];
    const byId = new Map([...referenceWires, ...wires].map((w) => [w.id, w]));

    for (const w of wires) {
      if (w.type.startsWith('core.')) continue;
      const spec = this._resolveTypeSpec(w.type);
      if (!spec) {
        if (strictUnknownTypes) {
          violations.push({ kind: 'unknown-type', id: w.id, type: w.type });
        }
        continue;
      }

      // Check required / present slots
      for (const [k, slot] of spec.exactSlots.entries()) {
        if (slot.required || slot.present) {
          const vals = w.attrs?.[k];
          if (!vals || !vals.length) {
            violations.push({
              kind: slot.present ? 'missing-present' : 'open-key',
              id: w.id,
              type: w.type,
              key: k,
            });
          }
        }
      }

      // Check attributes
      for (const [k, tokens] of Object.entries(w.attrs || {})) {
        const slot = this._findSlot(spec, k);
        if (!slot) {
          if (spec.closed && !k.startsWith('core.')) {
            violations.push({ kind: 'unknown-key', id: w.id, type: w.type, key: k });
          }
          continue;
        }

        if (!slot.many && tokens.length > 1) {
          violations.push({ kind: 'cardinality', id: w.id, type: w.type, key: k, count: tokens.length });
        }

        for (const tok of tokens) {
          let val;
          try {
            val = readVal(tok);
          } catch (err) {
            violations.push({ kind: 'syntax', id: w.id, type: w.type, key: k, value: tok, why: err.message });
            continue;
          }

          if (slot.kinds.length && !slot.kinds.some((kd) => tokenFitsKind(val, kd))) {
            violations.push({
              kind: 'domain',
              id: w.id,
              type: w.type,
              key: k,
              value: tok,
              why: `expected kind ${slot.kinds.join('|')}`,
            });
            continue;
          }

          if (slot.enums.length && !slot.enums.includes(val.v)) {
            violations.push({
              kind: 'domain',
              id: w.id,
              type: w.type,
              key: k,
              value: tok,
              why: `expected one of [${slot.enums.join(', ')}]`,
            });
          }

          if (slot.min !== null || slot.max !== null) {
            const num = Number(val.v);
            if (!Number.isFinite(num) || (slot.min !== null && num < slot.min) || (slot.max !== null && num > slot.max)) {
              violations.push({
                kind: 'domain',
                id: w.id,
                type: w.type,
                key: k,
                value: tok,
                why: `number out of bounds [${slot.min ?? '-inf'}, ${slot.max ?? '+inf'}]`,
              });
            }
          }

          if (val.kind === 'ref') {
            const target = byId.get(val.v);
            if (!target) {
              violations.push({ kind: 'dangling-ref', id: w.id, type: w.type, key: k, value: tok });
            } else if (slot.types.length && !this._typeMatches(target.type, slot.types)) {
              violations.push({
                kind: 'domain',
                id: w.id,
                type: w.type,
                key: k,
                value: tok,
                why: `ref target @${target.id} has type ${target.type}, expected ${slot.types.join('|')}`,
              });
            }
          }

          if (slot.by && slot.strict && slot.types.length) {
            const matched = wires.some((cand) => {
              if (!this._typeMatches(cand.type, slot.types)) return false;
              const vals = cand.attrs?.[slot.by] || [];
              return vals.some((cv) => readVal(cv).v === val.v);
            });
            if (!matched) {
              violations.push({
                kind: 'domain',
                id: w.id,
                type: w.type,
                key: k,
                value: tok,
                why: `missing ${slot.types.join('|')} with ${slot.by}=${val.v}`,
              });
            }
          }
        }
      }
    }

    return { ok: violations.length === 0, violations };
  }
}
