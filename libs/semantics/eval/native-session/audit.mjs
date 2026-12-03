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
    if (field(site, 'slot') === 'property_owner') {
      const edge = result.circuit.get(field(site, 'relation'));
      assert.equal(edge?.type, 'syntax.relation');
      assert.equal(field(edge, 'to'), field(site, 'nominal'));
    } else {
      assert.ok(attrValues(clause, field(site, 'slot')).includes(field(site, 'nominal')), 'Site nominal lacks the given native port');
    }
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
      const edgeId = field(option, 'context_relation');
      const policy = result.circuit.get(field(option, 'context_policy'));
      if (!edgeId) {
        assert.equal(field(policy, 'link'), undefined);
        continue;
      }
      assert.ok(current.has(edgeId));
      const edge = result.circuit.get(edgeId);
      assert.equal(edge.type, 'syntax.relation');
      assert.equal(field(edge, 'from'), field(site, 'clause'));
      assert.ok(attrValues(policy, 'marker').includes(field(edge, 'marker').toLowerCase()));
      const host = result.circuit.get(field(site, 'goal'));
      const hostCandidate = result.circuit.get(field(host, 'candidate'));
      assert.ok(attrValues(hostCandidate, 'dependent_relation').includes(edgeId));
      if (field(policy, 'link') === 'conditional_proform') {
        const source = result.roots.find(goal => field(goal, 'clause') === clause.id && goal.id !== field(site, 'goal'));
        assert.ok(source);
        const group = result.circuit.byType('sem.syntax_goal_group').find(group =>
          attrValues(group, 'goal').length === 2 && attrValues(group, 'goal').includes(source.id)
          && attrValues(group, 'goal').includes(field(site, 'goal')));
        assert.ok(group);
        const fragment = result.circuit.get(field(edge, 'to'));
        assert.equal(field(fragment, 'form'), 'fragment');
        assert.equal(field(fragment, 'modifier').toLowerCase(), field(policy, 'proform'));
      } else {
        assert.equal(field(policy, 'link'), 'native_dependency');
        assert.equal(field(edge, 'to'), clause.id);
      }
    }
  }
  const ranked = new Set();
  for (const preference of result.participantPreferences) {
    const option = options.get(field(preference, 'option'));
    assert.ok(option && !ranked.has(option.id), 'Preference lacks one unique option');
    ranked.add(option.id);
    if (field(option, 'source') === 'local') {
      assert.equal(field(preference, 'tier'), field(option, 'context_relation') ? 'linked_local_context' : 'local_context');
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
