import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';

export const DEFAULT_PREFS_DIR = fileURLToPath(
  new URL('../../knowledge/preferences', import.meta.url),
);

const DEFAULT_PREF_SCHEMA = fileURLToPath(
  new URL('../../schemas/w.s2a.pref.schema.sop', import.meta.url),
);

/**
 * PreferenceStore — generic, strategy-independent store for `agent.pref` preference wires.
 * Loads every `.sop` file under a preferences directory (default: `knowledge/preferences/`),
 * validates all wires strictly against the closed `w.s2a.pref` schema, and indexes
 * multi-valued keys (repeated key = multi-value; later wires/files win per key).
 */
export class PreferenceStore {
  constructor({ dir = DEFAULT_PREFS_DIR, schemaFiles = existsSync(DEFAULT_PREF_SCHEMA) ? [DEFAULT_PREF_SCHEMA] : [] } = {}) {
    this.dir = resolve(dir);
    this.schemaFiles = schemaFiles;
    this.validator = schemaFiles.length ? new SchemaValidator(schemaFiles) : null;
    this.values = new Map();
    this.files = [];
    if (existsSync(this.dir)) this.loadDir(this.dir);
  }

  /** Load (and strictly validate) every `.sop` file inside `dir`. Returns the number of files loaded. */
  loadDir(dir) {
    const root = resolve(dir || this.dir);
    if (!existsSync(root) || !statSync(root).isDirectory()) return 0;
    let loaded = 0;
    for (const fname of readdirSync(root).sort()) {
      if (!fname.endsWith('.sop')) continue;
      const absPath = join(root, fname);
      if (!statSync(absPath).isFile()) continue;
      this.loadFile(absPath);
      loaded += 1;
    }
    return loaded;
  }

  /** Parse + strictly validate one `.sop` file, then index its `agent.pref` wires. */
  loadFile(absPath, label = absPath) {
    const wires = parseSop(readFileSync(absPath, 'utf8'));
    if (this.validator) {
      const check = this.validator.validate(wires, { strictUnknownTypes: true });
      if (!check.ok) {
        throw new Error(`Invalid agent preference schema in ${label}: ${JSON.stringify(check.violations.slice(0, 5))}`);
      }
    }
    for (const w of wires) {
      if (w.type === 'agent.pref') this.ingestWire(w);
    }
    if (!this.files.includes(absPath)) this.files.push(absPath);
    return wires.length;
  }

  /** Index one runtime `agent.pref` wire (multi-valued keys supported; later wires win per key). */
  ingestWire(w) {
    if (!w || w.type !== 'agent.pref') return false;
    for (const key of Object.keys(w.attrs || {})) {
      this.values.set(key, attrValues(w, key));
    }
    return true;
  }

  /** First raw value for `key`, or `fallback` when absent. */
  get(key, fallback = undefined) {
    const vals = this.values.get(key);
    return vals?.length ? vals[0] : fallback;
  }

  /** All raw values for `key` (multi-value), or `[]`. */
  getAll(key) {
    return [...(this.values.get(key) || [])];
  }

  /** Boolean preference: strict 'true'/'false' atoms, otherwise `fallback`. */
  getBool(key, fallback = false) {
    const v = this.get(key);
    if (v === 'true') return true;
    if (v === 'false') return false;
    return fallback;
  }

  /** Numeric preference: finite `Number(value)`, otherwise `fallback`. */
  getNumber(key, fallback = undefined) {
    const v = this.get(key);
    if (v === undefined || v === null) return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  /** Plain-object snapshot `{ key: [values...] }` of every indexed preference. */
  all() {
    const out = {};
    for (const [k, vals] of this.values.entries()) out[k] = [...vals];
    return out;
  }
}

const asPrefList = (v) => (Array.isArray(v) ? v : [v]).map(String);

/**
 * Effective preferences for one session: the global `agent.pref` store overlaid by the plain
 * `session.prefs` object that the intent layer writes when the user states a preference
 * ("keep it short" -> max_sentences=2). Session values always win over global values.
 * Implements the same small API as PreferenceStore so every consumer stays generic.
 */
export class EffectivePrefs {
  constructor(globalStore = null, session = null) {
    this.global = globalStore;
    this.sessionPrefs = (session && session.prefs) || {};
  }

  has(key) {
    return Object.prototype.hasOwnProperty.call(this.sessionPrefs, key);
  }

  get(key, fallback = undefined) {
    if (this.has(key)) return asPrefList(this.sessionPrefs[key])[0];
    return this.global?.get ? this.global.get(key, fallback) : fallback;
  }

  getAll(key) {
    if (this.has(key)) return asPrefList(this.sessionPrefs[key]);
    return this.global?.getAll ? this.global.getAll(key) : [];
  }

  getBool(key, fallback = false) {
    const v = this.get(key);
    if (v === 'true') return true;
    if (v === 'false') return false;
    return fallback;
  }

  getNumber(key, fallback = undefined) {
    const v = this.get(key);
    if (v === undefined || v === null) return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  all() {
    const out = this.global?.all ? this.global.all() : {};
    for (const [k, v] of Object.entries(this.sessionPrefs)) out[k] = asPrefList(v);
    return out;
  }
}

/** Global preference store overlaid by `session.prefs` — the one preference path every op sees. */
export function effectivePrefs(globalStore, session = null) {
  return new EffectivePrefs(globalStore, session);
}

/**
 * Host-side turn commit for stated preferences: every `turn.intent` of kind state_pref carries
 * its payload as arg.pref/arg.val, which is merged into `session.prefs` (later turns win).
 * Pure with respect to the circuit; returns the keys it changed.
 */
export function applyStatePrefIntents(session, circuit) {
  if (!session || !circuit) return [];
  const changed = [];
  for (const intent of circuit.byType('turn.intent')) {
    if (attrFirst(intent, 'kind') !== 'state_pref') continue;
    const key = attrFirst(intent, 'arg.pref');
    const val = attrFirst(intent, 'arg.val');
    if (!key || val === undefined) continue;
    session.prefs = session.prefs || {};
    if (String(session.prefs[key]) === String(val)) continue;
    session.prefs[key] = val;
    changed.push(key);
  }
  return changed;
}
