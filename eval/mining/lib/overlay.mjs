/**
 * eval/mining/lib/overlay.mjs — how a STAGED candidate batch reaches the live pipeline, and how a
 * PROMOTED one stays there, without a single new code branch.
 *
 * The runtime already reads one append-only appendix per rule family (src/index.mjs,
 * `minedRuleFiles()`): `knowledge/rules/<family>/mined.sop` is loaded AFTER the hand-authored base
 * file, and an absent file is a no-op. This module uses exactly that seam twice:
 *
 *   stageBatch   writes the batch into a throw-away directory and returns the ENV that redirects
 *                the appendix paths there (`SOP_MINED_DIR`, `SOP_PREFS_DIR`). Measurement of a
 *                staged batch therefore never touches `knowledge/`.
 *   promoteWires appends the survivors to the LIVE appendix files by id (idempotent: a wire id
 *                already present is not written twice). Hand-authored files are never opened for
 *                writing — only the `mined.sop` appendix of each family.
 *
 * A candidate whose wire type has no appendix seam (`discourse.pattern`: the realizer loads one
 * fixed patterns file) is marked unsupported rather than silently measured as a no-op — the honest
 * answer is "this family has no runtime overlay yet", not "ablation says it changes nothing".
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSop } from '../../../src/core/sop.mjs';
import { REPO_ROOT } from './corpora.mjs';
import { formatBlock } from './wires.mjs';

/** Live appendix path per family, matching src/index.mjs MINED_RULE_FILES. */
export const LIVE_APPENDIX = {
  discourse: join(REPO_ROOT, 'knowledge/rules/discourse/mined.sop'),
  retrieval: join(REPO_ROOT, 'knowledge/rules/retrieval/mined.sop'),
  intent: join(REPO_ROOT, 'knowledge/rules/intent/mined.sop'),
  preferences: join(REPO_ROOT, 'knowledge/preferences/mined.sop'),
};

/** The live preferences DIRECTORY: `SOP_PREFS_DIR` replaces the whole dir, so staging copies it. */
const LIVE_PREFS_DIR = join(REPO_ROOT, 'knowledge/preferences');

/** Staging file name per text-loadable family (must match `minedRuleFiles()` in src/index.mjs). */
const STAGE_FILES = { discourse: 'discourse.sop', retrieval: 'retrieval.sop', intent: 'intent.sop' };

/**
 * Behavioral wire type -> the family appendix that can actually carry it.
 * `stage` is the file name the staging directory uses for that family.
 */
export const WIRE_FAMILY = {
  'discourse.constraint': { family: 'discourse', stage: 'discourse.sop' },
  'salience.rule': { family: 'retrieval', stage: 'retrieval.sop' },
  'intent.pattern': { family: 'intent', stage: 'intent.sop' },
  'core.word': { family: 'intent', stage: 'intent.sop' },
  'agent.pref': { family: 'preferences', stage: 'mined.sop' },
  // No appendix seam exists for discourse patterns (the realizer loads one fixed file).
  'discourse.pattern': { family: null, stage: null },
};

/** Wire ids already live in an appendix file (so promotion can be idempotent). */
export function liveWireIds(path) {
  if (!existsSync(path)) return new Set();
  return new Set(parseSop(readFileSync(path, 'utf8')).map((w) => w.id));
}

/** Header comment written above the appended wires of an appendix file. */
function appendixHeader() {
  return [
    '# Append-only MINED appendix — written by tools/validate-candidates.mjs, never by hand.',
    '# Every wire below passed all six acceptance gates of docs/design/no-llm-metrics-agy.md §4;',
    '# the evidence (support, ablation, before/after metrics) is in',
    '# knowledge/rules/candidates/<run-id>/decision.md and the run manifest next to it.',
    '# The hand-authored sibling file stays authoritative: this one only appends.',
  ];
}

/**
 * Append wires to a live appendix file.
 *
 * @returns {{ appended: string[], skipped: string[] }} wire ids actually written vs already live
 */
export function appendToAppendix(path, wires) {
  const already = liveWireIds(path);
  const fresh = wires.filter((w) => !already.has(w.id));
  const skipped = wires.filter((w) => already.has(w.id)).map((w) => w.id);
  if (!fresh.length) return { appended: [], skipped };
  const prefix = existsSync(path)
    ? readFileSync(path, 'utf8').replace(/\n*$/, '\n')
    : formatBlock(appendixHeader(), []);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, `${prefix}${fresh.map((w) => formatWireLine(w)).join('\n')}\n`);
  return { appended: fresh.map((w) => w.id), skipped };
}

/** One wire on one line, identical to eval/mining/lib/wires.mjs `formatWire` (kept local: no cycle). */
function formatWireLine(wire) {
  const parts = [`@${wire.id}`, wire.type];
  for (const [key, raw] of Object.entries(wire.attrs || {})) {
    const list = Array.isArray(raw) ? raw : [raw];
    for (const value of list) {
      const text = value && typeof value === 'object' && 'v' in value ? String(value.v) : String(value);
      parts.push(`${key}=${/[\s"]/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text}`);
    }
  }
  return parts.join(' ');
}

/** Split wires into the appendix families that can carry them, and the unsupported ones. */
export function groupByFamily(wires) {
  const families = new Map();
  const unsupported = [];
  for (const wire of wires) {
    const spec = WIRE_FAMILY[wire.type];
    if (!spec || !spec.family) {
      unsupported.push({ wire, reason: `no runtime appendix can carry ${wire.type}` });
      continue;
    }
    if (!families.has(spec.family)) families.set(spec.family, []);
    families.get(spec.family).push(wire);
  }
  return { families, unsupported };
}

/**
 * Write a batch into `dir` as a staging overlay and return the ENV that makes the runtime read it.
 * An EMPTY batch still produces the directory (so "baseline" and "empty overlay" are the same run).
 */
export function stageBatch({ wires = [], dir }) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const { families } = groupByFamily(wires);
  const header = ['# STAGED mined candidate batch — validation overlay only, NOT live policy.'];
  // One staging file per text-loadable family; the runtime picks them up by their fixed names.
  for (const [family, name] of Object.entries(STAGE_FILES)) {
    writeFileSync(join(dir, name), formatBlock(header, families.get(family) || []));
  }
  // Preferences load by DIRECTORY, so stage a full copy of the live dir + the mined appendix.
  const prefsDir = join(dir, 'prefs');
  mkdirSync(prefsDir, { recursive: true });
  if (existsSync(LIVE_PREFS_DIR)) {
    for (const fname of readdirSync(LIVE_PREFS_DIR).sort()) {
      const src = join(LIVE_PREFS_DIR, fname);
      if (!fname.endsWith('.sop') || !statSync(src).isFile()) continue;
      copyFileSync(src, join(prefsDir, fname));
    }
  }
  writeFileSync(join(prefsDir, 'mined.sop'), formatBlock(header, families.get('preferences') || []));
  return { dir, env: { SOP_MINED_DIR: dir, SOP_PREFS_DIR: prefsDir } };
}

/**
 * Run `fn` with the overlay env applied, restoring the previous environment afterwards (a staged
 * batch must never leak into the next measurement).
 */
export async function withOverlayEnv(env, fn) {
  const saved = new Map();
  for (const [key, value] of Object.entries(env)) {
    saved.set(key, process.env[key]);
    process.env[key] = value;
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

/** True when any live appendix file exists (i.e. something HAS been promoted). */
export function liveAppendices() {
  return Object.fromEntries(Object.entries(LIVE_APPENDIX).map(([family, path]) => [family, existsSync(path)]));
}
