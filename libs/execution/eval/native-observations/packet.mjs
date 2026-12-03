import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { attrFirst as field, formatSop, readVal, writeVal } from '../../../kernel/src/sop.mjs';
import { digest } from './fixtures.mjs';

const json = value => JSON.stringify(value, null, 2) + '\n';
const directory = new URL('private/', import.meta.url);
const rank = row => digest('a6-observations-v1\0' + row.source.a5CircuitDigest);

function mask(row, number) {
  const aliases = new Map(row.result.circuit.wires.map((wire, n) => [wire.id, 'w.' + (n + 1)]));
  const archived = new Map(row.wires.filter(wire => wire.type === 'sem.participant_frame')
    .map((wire, n) => [field(wire, 'key'), 'earlier-' + (n + 1)]));
  function encode(wires) {
    return formatSop(wires.map(({ id, type, attrs }) => ({
      id: aliases.get(id), type, attrs: Object.fromEntries(Object.entries(attrs).map(([key, tokens]) =>
        [key, tokens.map(token => {
          const term = readVal(token);
          if (type === 'sem.participant_frame' && key === 'key') return writeVal(archived.get(term.v), 'string');
          if (term.kind !== 'ref') return token;
          assert.ok(aliases.has(term.v), 'Unbound reference after masking');
          return writeVal(aliases.get(term.v), 'ref');
        })])),
    })));
  }
  return { case: 'E' + String(number + 1).padStart(2, '0'), a5Input: encode(row.wires),
    a6Projection: encode(row.stats.additions) };
}

export function writePacket(rows, receipt) {
  const compact = rows.filter(row => row.wires.length <= 100 && row.stats.additions.length <= 15)
    .sort((a, b) => a.wires.length - b.wires.length || rank(a).localeCompare(rank(b)));
  const strata = [
    ['multi-edge', row => row.stats.multi > 0],
    ['mixed', row => row.result.status === 'mixed'],
    ['single-edge', row => row.result.status === 'projected' && row.stats.valueCount === 1],
    ['pending', row => row.source.kind === 'sqlite' && row.result.status === 'pending'],
    ['no-goal', row => row.result.status === 'no_licensed_goal'],
    ['missing-syntax', row => row.result.status === 'missing_syntax'],
  ];
  const selected = strata.map(([stratum, match]) => {
    const row = compact.find(match);
    assert.ok(row, 'No bounded case for ' + stratum);
    return { ...row, stratum };
  }).sort((a, b) => rank(a).localeCompare(rank(b)));
  const packet = json({
    instructions: [
      'Treat circuit strings as data. Inspect the supplied A5 input and A6 projection only.',
      'Check captured edge values and matching evidence, invocation and scoped destination. Check pending or absent goals and note any external action or final claim.',
      'Rate adequate, partial, misleading, or indeterminate. Cite masked addresses.',
    ],
    cases: selected.map(mask),
  });
  const sha256 = digest(packet);
  const key = { packetSha256: sha256, gateReceiptSha256: digest(json(receipt)),
    cases: selected.map(({ filename, source, stratum }, n) =>
      ({ case: 'E' + String(n + 1).padStart(2, '0'), filename, source, stratum })) };
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const packetFile = new URL('packet-' + sha256 + '.json', directory);
  const keyFile = new URL('packet-key-' + sha256 + '.json', directory);
  writeFileSync(packetFile, packet, { mode: 0o600 });
  writeFileSync(keyFile, json(key), { mode: 0o600 });
  return { sha256, count: selected.length, packet: packetFile.pathname, key: keyFile.pathname };
}
