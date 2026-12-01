import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrValues, parseSop } from '../core/sop.mjs';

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
