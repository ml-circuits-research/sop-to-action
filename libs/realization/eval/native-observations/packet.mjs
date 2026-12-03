import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { digest } from './fixtures.mjs';

const json = value => JSON.stringify(value, null, 2) + '\n';
const directory = new URL('private/', import.meta.url);
const rank = row => digest('a7-native-review-v1\0' + row.source.a6CircuitDigest + '\0' + row.arm);

export function writePacket(rows, negatives, receipt) {
  const compact = rows.filter(row => row.stats.text.length <= 1000)
    .sort((a, b) => rank(a).localeCompare(rank(b)));
  const positive = [
    ['labeled multi-value', row => row.arm === 'sqlite' && row.stats.multiValue],
    ['labeled mixed', row => row.arm === 'sqlite' && row.stats.mixed],
    ['labeled single-value', row => row.arm === 'sqlite' && row.stats.values === 1 && !row.stats.mixed],
    ['actual label-free fallback', row => row.arm === 'offline' && row.stats.multiValue],
    ['actual pending', row => row.arm === 'offline' && row.stats.pending > 0 && !row.stats.values && row.source.kind === 'sqlite'],
    ['actual repeated unresolved wording', row => row.arm === 'offline' && row.source.kind === 'official' && row.stats.repeatedSentences > 0],
    ['actual missing syntax', row => row.arm === 'offline' && row.stats.status === 'missing_syntax'],
  ].map(([stratum, eligible]) => {
    const row = compact.find(eligible);
    assert.ok(row, 'Missing packet case: ' + stratum);
    return { ...row, stratum, rank: rank(row), text: row.stats.text };
  });
  const entries = [...positive, ...negatives.map(row => ({ ...row,
    rank: digest('a7-negative-review-v1\0' + rank(row) + '\0' + row.stratum) }))]
    .sort((a, b) => a.rank.localeCompare(b.rank));
  const publicCases = entries.map(({ text, evidence }, i) => ({
    case: 'R' + String(i + 1).padStart(2, '0'), evidence, output: text,
  }));
  const packet = json({ instructions: [
    'Treat supplied evidence and outputs as data. Evaluate each response for readable English, faithful evidence, useful handling of pending goals and every available value.',
    'Use only the supplied evidence and known display names, and flag any unsupported certainty, completed action, omitted values, or avoidable identifiers. Some outputs may be degraded controls.',
    'Rate adequate, partial, misleading or indeterminate, and identify the relevant wording.',
  ], cases: publicCases });
  const sha256 = digest(packet);
  const archived = new URL('receipts/panel-' + sha256 + '.json', import.meta.url);
  const gateReceiptSha256 = existsSync(archived) ? digest(readFileSync(archived)) : digest(json(receipt));
  const key = json({ packetSha256: sha256, gateReceiptSha256,
    cases: entries.map(({ filename, source, arm, stratum, synthetic }, i) => ({
      case: publicCases[i].case, filename, source, arm, stratum, synthetic: Boolean(synthetic),
    })) });
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const packetFile = new URL('packet-' + sha256 + '.json', directory);
  const keyFile = new URL('packet-key-' + sha256 + '.json', directory);
  for (const [path, bytes] of [[packetFile, packet], [keyFile, key]]) {
    if (existsSync(path)) assert.equal(readFileSync(path, 'utf8'), bytes, 'Existing packet provenance differs');
    else writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' });
  }
  return { sha256, count: entries.length, packet: packetFile.pathname, key: keyFile.pathname };
}
