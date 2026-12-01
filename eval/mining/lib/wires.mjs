/**
 * eval/mining/lib/wires.mjs — candidate-wire plumbing shared by the miner and the validator.
 *
 * A candidate is DATA: one existing closed wire (`discourse.constraint`, `salience.rule`,
 * `intent.pattern`, `agent.pref`, `discourse.pattern`) plus one `mining.proposal` audit record.
 * Nothing in this file decides behavior; it only (a) writes a wire in canonical SOP Lang v1.1,
 * (b) hashes it so a rejected candidate can never be re-mined into a loop, and (c) reads a staged
 * batch back for schema validation.
 *
 * Canonical hash: sha256 over `type` + the `key=value` pairs sorted by key and, for repeated
 * keys, sorted by value. The wire id is deliberately EXCLUDED — the same cue with a new id is the
 * same candidate, so the rejected-hash blocklist keeps working across runs.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSop, writeVal } from '../../../src/core/sop.mjs';
import { contentTokens } from '../../../src/vsa/hdc.mjs';

/** Value kinds per key come from the schema; only `string` slots need quoting, and `writeVal`
 *  falls back to quoting anything with whitespace, so plain values stay readable. */
export function formatWire(wire) {
  const parts = [`@${wire.id}`, wire.type];
  for (const [key, raw] of Object.entries(wire.attrs || {})) {
    const list = Array.isArray(raw) ? raw : [raw];
    for (const value of list) parts.push(`${key}=${writeVal(value)}`);
  }
  return parts.join(' ');
}

/** A comment block + one wire per line: what a staged candidate file looks like. */
export function formatBlock(headerLines, wires) {
  const head = headerLines.map((line) => (line.startsWith('#') ? line : `# ${line}`)).join('\n');
  return `${head}\n${wires.map(formatWire).join('\n')}\n`;
}

/** Stable hash of a wire's behavior (id excluded). Accepts plain or raw-token attribute values. */
export function canonicalHash(wire) {
  const keys = Object.keys(wire.attrs || {}).sort();
  const body = keys.map((key) => {
    const raw = wire.attrs[key];
    const values = (Array.isArray(raw) ? raw : [raw])
      .map((v) => (v && typeof v === 'object' && 'v' in v ? String(v.v) : String(v)))
      .sort();
    return `${key}=${values.join('\u0001')}`;
  }).join('\u0002');
  return createHash('sha256').update(`${wire.type}\u0003${body}`).digest('hex');
}

/** Every candidate wire on disk, tagged with the file it came from. */
export function readCandidateWires(files) {
  const out = [];
  for (const path of files) {
    if (!existsSync(path)) continue;
    const wires = parseSop(readFileSync(path, 'utf8'));
    for (const wire of wires) out.push({ ...wire, file: path });
  }
  return out;
}

/** `.sop` files of a candidate folder, sorted (skip the manifest — it is not behavior). */
export function candidateWireFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sop') && f !== 'manifest.sop')
    .sort()
    .map((f) => join(dir, f));
}

/** Normalized hash blocklist: one lowercase hex per line, `#` comments allowed. */
export function readRejectedHashes(path) {
  if (!existsSync(path)) return new Set();
  return new Set(
    readFileSync(path, 'utf8')
      .split('\n')
      .map((line) => line.trim().toLowerCase())
      .filter((line) => line && !line.startsWith('#')),
  );
}

export function appendRejectedHash(path, hash, note = '') {
  const existing = readRejectedHashes(path);
  if (existing.has(String(hash).toLowerCase())) return false;
  const line = note ? `${hash}  # ${note}` : hash;
  const prefix = existsSync(path) ? readFileSync(path, 'utf8') : '# Canonical sha256 of REJECTED mined candidates (canonicalHash in eval/mining/lib/wires.mjs).\n# A candidate whose hash is listed here must never be re-proposed: the gate that killed it\n# already answered the question. tools/validate-candidates.mjs --check-blocklist reads this.\n';
  writeFileSync(path, `${prefix.replace(/\n*$/, '\n')}${line}\n`);
  return true;
}

/**
 * Candidate singular forms of a token, most conservative first. English plurals a cue could carry:
 * `-s` (moons), `-es` (boxes), `-ves` (wolves → wolf), `-ies` (cities → city). Every form is tried
 * against the entity vocabulary, so a plural can never slip past an entity named in the singular.
 */
function singularForms(token) {
  const forms = [token];
  if (token.endsWith('ies') && token.length > 4) forms.push(`${token.slice(0, -3)}y`);
  if (token.endsWith('ves') && token.length > 4) forms.push(`${token.slice(0, -3)}f`, `${token.slice(0, -3)}fe`);
  if (token.endsWith('es') && token.length > 3) forms.push(token.slice(0, -2));
  if (token.endsWith('s') && token.length > 2) forms.push(token.slice(0, -1));
  return forms;
}

/**
 * Gate 5 entity leakage: a mined cue may only contain GENERIC structural words.
 *
 * The entity vocabulary is `catalog.entities` (every entity name/alias the knowledge worlds
 * declare) — never a list in this file. Tokens are lowercased and compared whole, plus the
 * one-character-plural form, so "werewolves" cannot slip past an entity named "werewolf".
 */
export function findEntityLeaks(texts, entityKeys) {
  const leaks = new Set();
  const keys = entityKeys instanceof Set ? entityKeys : new Set(entityKeys);
  for (const text of texts) {
    const low = String(text ?? '').toLowerCase();
    for (const token of low.split(/[^a-z0-9']+/).filter(Boolean)) {
      const bare = token.replace(/'s$/, '').replace(/^'+|'+$/g, '');
      const found = singularForms(bare).find((form) => keys.has(form));
      if (found) leaks.add(found);
    }
    // Multi-word entity names ("new york") are checked as phrases too.
    for (const key of keys) {
      if (!key.includes(' ')) continue;
      if (low.includes(key)) leaks.add(key);
    }
  }
  return [...leaks].sort();
}

/** Content tokens of a text as a set — the lemmatization-free overlap used in measurement. */
export function tokenSet(text) {
  return new Set(contentTokens(text));
}
