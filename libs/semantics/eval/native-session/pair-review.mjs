import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { attrFirst, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../src/interpret-goals.mjs';

const directory = new URL('../../../../.cache/native-circuit-review/', import.meta.url);
const hash = value => createHash('sha256').update(value).digest('hex');
const reviewed = JSON.parse(readFileSync(new URL('review-sol.json', import.meta.url)));
const bytes = readFileSync(new URL('packet.json', directory));
assert.equal(hash(bytes), reviewed.packetSha256, 'Use the packet of the reviewed reference revision');

function view(semantic, current, prior) {
  const owned = new Map(semantic.map(wire => [wire.id, wire]));
  const preferences = new Map(semantic.filter(wire => wire.type === 'sem.participant_preference')
    .map(wire => [attrFirst(wire, 'option'), attrFirst(wire, 'tier')]));
  return semantic.filter(wire => wire.type === 'sem.participant_site').map(site => ({
    nominal: attrFirst(site, 'nominal'), clause: attrFirst(site, 'clause'), slot: attrFirst(site, 'slot'),
    options: semantic.filter(wire => wire.type === 'sem.participant_option' && attrFirst(wire, 'site') === site.id).map(option => {
      const frame = owned.get(attrFirst(option, 'frame'));
      const position = frame ? Number(attrFirst(frame, 'position')) : current.position;
      const native = frame ? prior.find(row => row.position === position).syntax : current.syntax;
      function witness(field) {
        const id = attrFirst(option, field);
        const nativeWire = frame ? native[attrValues(frame, 'syntax').indexOf(id)] : native.find(wire => wire.id === id);
        assert.equal(nativeWire?.type, field === 'nominal' ? 'syntax.nominal' : 'syntax.clause');
        return nativeWire;
      }
      const clause = witness('clause');
      const nominal = witness('nominal');
      assert.ok(attrValues(clause, attrFirst(option, 'slot')).includes(nominal.id));
      return { position, clause: clause.id, nominal: nominal.id, slot: attrFirst(option, 'slot'),
        preference: preferences.get(option.id) ?? 'unspecified' };
    }),
  }));
}

const key = {};
const pairs = JSON.parse(bytes).map(({ case: id, currentPosition, current, prior, semantic }) => {
  const source = { position: currentPosition, syntax: parseSop(current) };
  const frames = prior.map(frame => ({ position: frame.position, speaker: frame.speaker,
    id: 'panel.frame.' + frame.position, syntax: parseSop(frame.syntax) }));
  const envelope = parseSop('@current dialogue.current speaker=user position=' + currentPosition);
  const actual = interpretSemanticGoals([...source.syntax, ...envelope], { priorFrames: frames });
  const before = view(parseSop(semantic), source, frames);
  const after = view(actual.circuit.wires, source, frames);
  key[id] = parseInt(hash(reviewed.packetSha256 + id).slice(-1), 16) % 2 ? 'A' : 'B';
  return { id, currentPosition, current, prior, variants: key[id] === 'A' ? { A: after, B: before } : { A: before, B: after } };
});
const packet = JSON.stringify(pairs, null, 2) + '\n';
for (const [filename, content] of [['pairs.json', packet], ['pairs-key.json', JSON.stringify(key)]]) {
  const url = new URL(filename, directory);
  writeFileSync(url, content, { mode: 0o600 });
  chmodSync(url, 0o600);
}
console.log(JSON.stringify({ cases: pairs.length, changed: pairs.filter(row =>
  JSON.stringify(row.variants.A) !== JSON.stringify(row.variants.B)).length, digest: hash(packet) }));
