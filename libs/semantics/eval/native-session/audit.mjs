import assert from 'node:assert/strict';
import { attrFirst as field, attrValues, readVal, writeVal } from '../../../kernel/src/sop.mjs';

export function verifyContext(result, currentWires, priorFrames) {
  const known = new Map(priorFrames.map(frame => [frame.id, frame]));
  const retained = new Map();
  for (const frame of result.circuit.byType('sem.participant_frame')) {
    const supplied = known.get(field(frame, 'key'));
    assert.ok(supplied, 'Participant frame came from outside Context');
    assert.equal(field(frame, 'position'), String(supplied.position));
    assert.equal(field(frame, 'speaker'), supplied.speaker);
    const addresses = attrValues(frame, 'syntax');
    assert.equal(addresses.length, supplied.syntax.length);
    const nativeIds = new Map(addresses.map((id, index) => [id, supplied.syntax[index].id]));
    assert.equal(nativeIds.size, addresses.length, 'Participant frame has repeated evidence');
    for (const [index, address] of addresses.entries()) {
      const { type, attrs } = result.circuit.get(address);
      const normalized = Object.fromEntries(Object.entries(attrs).map(([slot, tokens]) => [slot, tokens.map(token => {
        const { kind, v } = readVal(token);
        if (kind !== 'ref') return token;
        assert.ok(nativeIds.has(v), 'Prior syntax reference crossed its frame');
        return writeVal(nativeIds.get(v), 'ref');
      })]));
      assert.deepEqual({ type, attrs: normalized }, { type: supplied.syntax[index].type, attrs: supplied.syntax[index].attrs });
    }
    retained.set(frame.id, new Set(addresses));
  }
  for (const site of result.participantSites) {
    const owner = result.circuit.get(field(site, 'goal'));
    assert.ok(result.roots.some(root => root.id === owner?.id), 'Site must belong to a current goal');
    const clause = result.circuit.get(field(site, 'clause'));
    assert.ok(attrValues(clause, field(site, 'slot')).includes(field(site, 'nominal')), 'Site nominal lacks the given native port');
  }
  const current = new Set(currentWires.filter(wire => wire.type.startsWith('syntax.')).map(wire => wire.id));
  const options = new Map(result.participantOptions.map(option => [option.id, option]));
  const bySite = new Map();
  for (const option of options.values()) {
    const source = field(option, 'source');
    const site = result.circuit.get(field(option, 'site'));
    const clause = result.circuit.get(field(option, 'clause'));
    const nominal = field(option, 'nominal');
    assert.ok(result.participantSites.some(wire => wire.id === site?.id), 'Option lacks a current site');
    assert.ok(attrValues(clause, field(option, 'slot')).includes(nominal), 'Option lacks the cited native port');
    if (source === 'history') {
      const frame = result.circuit.get(field(option, 'frame'));
      const addresses = retained.get(frame?.id);
      assert.ok(addresses?.has(clause?.id) && addresses.has(nominal), 'Option crossed its earlier frame');
      const candidates = bySite.get(site.id) ?? [];
      candidates.push(frame);
      bySite.set(site.id, candidates);
    } else {
      assert.equal(source, 'local');
      assert.equal(field(option, 'frame'), undefined, 'Local option unexpectedly cites an earlier frame');
      assert.equal(field(option, 'current'), field(site, 'current'), 'Local option changed turn');
      assert.ok(current.has(clause?.id) && current.has(nominal), 'Local option crossed the current reading');
    }
  }
  const ranked = new Set();
  for (const preference of result.participantPreferences) {
    const option = options.get(field(preference, 'option'));
    assert.ok(option && !ranked.has(option.id), 'Preference lacks one unique option');
    ranked.add(option.id);
    if (field(option, 'source') === 'local') {
      assert.equal(field(preference, 'tier'), 'local_context');
      assert.equal(field(preference, 'latest_frame'), undefined);
      assert.equal(field(preference, 'position'), undefined);
      continue;
    }
    const frame = result.circuit.get(field(option, 'frame'));
    const latest = bySite.get(field(option, 'site')).reduce((left, right) =>
      Number(field(left, 'position')) > Number(field(right, 'position')) ? left : right);
    assert.equal(field(preference, 'position'), field(frame, 'position'));
    assert.equal(field(preference, 'latest_frame'), latest.id);
    assert.equal(field(preference, 'tier'), frame.id === latest.id ? 'most_recent_history' : 'earlier_history');
  }
  assert.equal(ranked.size, options.size, 'Preference changed the option inventory');
}
