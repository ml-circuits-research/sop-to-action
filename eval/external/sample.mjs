import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

export const DATA = fileURLToPath(new URL('./data/', import.meta.url));
export const digest = input => createHash('sha256').update(input).digest('hex');

export function readPool(name, directory = DATA) {
  if (!['wildchat-1m', 'wildbench-100'].includes(name)) throw new Error('Unknown conversation pool: ' + name);
  const manifestBytes = readFileSync(join(directory, name + '.manifest.json'));
  const manifest = JSON.parse(manifestBytes);
  const cases = [];
  const seen = new Set();
  for (const shard of manifest.shards) {
    if (basename(shard.file) !== shard.file) throw new Error('Invalid shard name');
    const bytes = readFileSync(join(directory, shard.file));
    if (digest(bytes) !== shard.sha256) throw new Error('Shard checksum mismatch: ' + shard.file);
    const lines = gunzipSync(bytes).toString('utf8').trimEnd().split('\n');
    if (lines.length !== shard.records) throw new Error('Incomplete shard: ' + shard.file);
    for (const line of lines) {
      const item = JSON.parse(line);
      if (!item.id || !item.category || !Array.isArray(item.turns) || !item.turns.length ||
          !item.turns.every(t => typeof t === 'string' && t.trim()) || seen.has(item.id)) {
        throw new Error('Invalid or duplicated conversation: ' + item.id);
      }
      seen.add(item.id);
      cases.push(item);
    }
  }
  if (cases.length !== manifest.count || !cases.length) throw new Error('Invalid corpus size');
  return { cases, manifestDigest: digest(manifestBytes) };
}

// Largest-remainder allocation preserves the category and single/multi-turn mix.
// Hash ranks make selection independent of corpus ordering and JS RNG versions.
export function sampleCases(cases, percent, seed) {
  if (!Number.isFinite(percent) || percent <= 0 || percent > 100) throw new Error('Percent must be in (0, 100]');
  const size = Math.ceil(cases.length * percent / 100);
  const groups = new Map();
  for (const item of cases) {
    const key = item.category + (item.turns.length > 1 ? '/multi' : '/single');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ item, rank: digest(seed + '\0' + item.id) });
  }
  const quotas = [...groups].map(([key, rows]) => {
    const exact = size * rows.length / cases.length;
    return { key, rows, count: Math.floor(exact), remainder: exact % 1 };
  }).sort((a, b) => b.remainder - a.remainder || digest(seed + a.key).localeCompare(digest(seed + b.key)));
  const extra = size - quotas.reduce((n, q) => n + q.count, 0);
  const selected = quotas.flatMap(({ rows, count }, i) => rows.sort((a,b) => a.rank.localeCompare(b.rank)).slice(0, count + Number(i < extra)));
  return selected.sort((a,b) => a.rank.localeCompare(b.rank)).map(row => row.item);
}
