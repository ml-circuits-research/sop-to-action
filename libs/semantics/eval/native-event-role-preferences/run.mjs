import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues as values, parseSop } from '../../../kernel/src/sop.mjs';
import { projectNativeEventFrames, projectNativeEventRolePreferences } from '../../src/index.mjs';
import { verifyEventFrames } from '../native-event-frames/oracle.mjs';
import { admittedA2, digest, officialNativeCases } from '../native-event-frames/source.mjs';
import { writePacket } from './packet.mjs';

const { values: flags } = parseArgs({ options: { packet: { type: 'boolean' } } });
const activations = [];

const stage = new URL('../../../../knowledge/stages/native-event-role-preferences/', import.meta.url);
const catalog = readFileSync(new URL('catalog.sop', stage));
const rules = readFileSync(new URL('rules.sop', stage));
const allPolicies = parseSop(catalog.toString('utf8'));
const policies = allPolicies.filter(wire => wire.type === 'sem.event_role_preference_policy');
const classes = new Map(allPolicies.filter(wire => wire.type === 'sem.event_role_preference_head_class')
  .map(wire => [wire.id, new Set(values(wire, 'member').map(head => head.toLowerCase()))]));
const { fixtures, source } = officialNativeCases();
const transfer = new URL('../official-benchmarks/ifeval/transfer/', import.meta.url);
const { compressedSha256, snapshotSha256, ...binding } = JSON.parse(readFileSync(new URL('manifest.json', transfer)));
const compressed = readFileSync(new URL('native.json.gz', transfer));
assert.equal(digest(compressed), compressedSha256);
const bytes = gunzipSync(compressed);
assert.equal(digest(bytes), snapshotSha256);
assert.equal(snapshotSha256, '1d4fa17768bdaa2146a0ce1f41e82067230ed4aa6a4043fea32f36a9a3bbda5a');
const archive = JSON.parse(bytes);
assert.deepEqual(archive.binding, binding);
assert.equal(archive.pool, 'ifeval-transfer');
assert.equal(archive.rows.length, 321);
assert.equal(new Set(archive.rows.map(row => row.id)).size, 321);
for (const { id, frames } of archive.rows) {
  assert.equal(frames.length, 1);
  const [{ sop, promptDigest }] = frames;
  const syntax = parseSop(sop ?? '');
  assert.ok(syntax.every(wire => wire.type.startsWith('syntax.')));
  fixtures.push({ pool: archive.pool, item: { id, pool: archive.pool, promptDigest, prior: [],
    current: { syntax, position: 1, speaker: 'user' } } });
}
// Frozen selection from the published six-case event review. These are hashes of
// public source turns; neither this script nor the evaluator has the prompts.
const eventPanel = new Map([
  ['b0d00557d9f81c204cceb2fc32aeccf287359cce635d557f6e742cccec469431', 'E01'],
  ['0e0900922efbfc45cd8ca94c715dba9f9364e6f68163ab99f99b1ee985457553', 'E02'],
  ['0b856a45d212b3e1cf37ad795febbe9110b5d63c4cf522a1099d062fa9ea1116', 'E03'],
  ['7c07b4df9e49159796b84c4a89a3375c969432ed2f9773f59d74d0a349643c5b', 'E04'],
  ['04fdad2c4ec154fb0d69ec01508b69fac19767940955d1c6330fd1c9b6b251a0', 'E05'],
  ['54fc87a58642b969fe0d49f1055c441b29413abca2431a9f550a631b2e11520f', 'E06'],
]);
const tally = () => ({
  turns: 0, turnsWithNative: 0, goals: 0, frames: 0, roles: 0, alternativeRoles: 0, rolesWithMultiplePorts: 0,
  declaredAlternativeRoles: 0, declaredRolesWithMultipleDirectPorts: 0,
  coveredRolesWithAnchoredCompetitor: 0, coveredRolesWithArtifactEvidence: 0,
  turnsWithPreferences: 0, rolesWithPreferences: 0, preferences: 0,
});
const grouped = Object.fromEntries(['official', ...Object.keys(source), archive.pool].map(pool => [pool, tally()]));
const panel = {};
const canonical = (role, favored, alternative, anchor, policy) => [role, favored, alternative, anchor, policy].join('\0');

function independentCounts(event, a2, item, projected) {
  const c = event.circuit;
  const original = c.wires;
  const seenExpected = new Set();
  const counts = tally();
  counts.turns = 1;
  counts.turnsWithNative = Number(item.current.syntax.length > 0);
  counts.goals = a2.roots.length;
  counts.frames = event.eventFrames.length;
  counts.roles = event.eventRoles.length;
  counts.alternativeRoles = event.eventRoles.filter(role => field(role, 'status') === 'alternatives').length;
  const currentOutcome = c.byType('sem.interpretation_outcome')[0];
  const current = new Set(values(currentOutcome, 'syntax'));
  const roots = new Set(a2.roots.map(root => root.id));
  const pronouns = c.byType('source.conversation_pronoun');
  const personalHeads = new Set(pronouns.filter(wire => field(wire, 'slot') === 'head' && field(wire, 'form') === 'personal')
    .flatMap(wire => values(wire, 'surface')));
  const rolesWithPreferences = new Set();
  for (const role of event.eventRoles) {
    const ports = values(role, 'port').map(id => c.get(id));
    counts.rolesWithMultiplePorts += Number(ports.length > 1);
    const hypothesis = c.get(field(role, 'event'));
    const framePolicies = policies.filter(policy => field(policy, 'frame_key') === field(hypothesis, 'frame')
      && field(policy, 'role') === field(role, 'role'));
    if (!framePolicies.length || field(role, 'status') !== 'alternatives') continue;
    counts.declaredAlternativeRoles++;
    const clause = c.get(field(hypothesis, 'clause'));
    assert.ok(roots.has(field(hypothesis, 'goal')) && current.has(clause.id));
    const direct = ports.filter(port => field(port, 'attachment') === 'direct' && field(port, 'kind') === 'direct_complement');
    if (direct.length < 2) continue;
    counts.declaredRolesWithMultipleDirectPorts++;
    const artifacts = [];
    const anchored = [];
    for (const port of direct) {
      const nominal = c.get(field(port, 'nominal'));
      assert.ok(current.has(nominal.id) && values(clause, 'complement').includes(nominal.id));
      for (const anchor of c.byType('sem.conversation_role').filter(wire =>
        field(wire, 'nominal') === nominal.id && field(wire, 'turn') === field(hypothesis, 'turn')
        && field(wire, 'clause') === clause.id && field(wire, 'owner') === clause.id
        && field(wire, 'port') === 'complement' && field(wire, 'form') === 'personal'
        && field(wire, 'slot') === 'head' && field(wire, 'status') === 'anchored_role')) {
        const selectedSpeaker = field(c.get(field(anchor, 'current')), 'speaker');
        assert.equal(field(anchor, 'participant'), selectedSpeaker);
        assert.equal(field(anchor, 'surface'), field(nominal, 'head'));
        anchored.push([port, anchor]);
      }
      if (personalHeads.has(field(nominal, 'head')) || c.byType('sem.conversation_role').some(wire =>
        field(wire, 'nominal') === nominal.id && field(wire, 'form') === 'personal' && field(wire, 'slot') === 'head')) continue;
      for (const policy of framePolicies) {
        if (classes.get(field(policy, 'favored_class')).has(field(nominal, 'head').toLowerCase())) artifacts.push([port, policy]);
      }
    }
    counts.coveredRolesWithAnchoredCompetitor += Number(anchored.length > 0);
    counts.coveredRolesWithArtifactEvidence += Number(artifacts.length > 0);
    for (const [favored, policy] of artifacts) {
      for (const [alternative, anchor] of anchored) {
        assert.notEqual(favored.id, alternative.id);
        seenExpected.add(canonical(role.id, favored.id, alternative.id, anchor.id, policy.id));
        rolesWithPreferences.add(role.id);
      }
    }
  }
  assert.deepEqual(new Set(projected.rolePreferences.map(preference => {
    const names = ['role', 'favored_port', 'alternative_port', 'anchor', 'policy'];
    assert.equal(field(preference, 'status'), 'advisory');
    const role = c.get(field(preference, 'role'));
    assert.equal(field(preference, 'event'), field(role, 'event'));
    assert.equal(field(preference, 'head_class'), field(projected.circuit.get(field(preference, 'policy')), 'favored_class'));
    return canonical(...names.map(name => field(preference, name)));
  })), seenExpected);
  assert.equal(projected.rolePreferences.length, seenExpected.size);
  assert.deepEqual(projected.circuit.wires.slice(0, original.length), original);
  assert.ok(projected.circuit.wires.slice(original.length).every(wire =>
    ['sem.event_role_preference_policy', 'sem.event_role_preference_head_class', 'sem.native_event_role_preference'].includes(wire.type)));
  counts.preferences = seenExpected.size;
  counts.rolesWithPreferences = rolesWithPreferences.size;
  counts.turnsWithPreferences = Number(seenExpected.size > 0);
  return counts;
}

for (const { pool, item } of fixtures) {
  const { a2 } = admittedA2(item);
  const event = projectNativeEventFrames(a2.circuit);
  verifyEventFrames(a2, event);
  const original = structuredClone(event.circuit.wires);
  const projected = projectNativeEventRolePreferences(event.circuit);
  const counts = independentCounts(event, a2, item, projected);
  assert.deepEqual(event.circuit.wires, original);
  if (flags.packet && projected.rolePreferences.length) {
    const roles = new Set(projected.rolePreferences.map(preference => field(preference, 'role')));
    activations.push({ id: item.promptDigest, event, projected, roles: event.eventRoles.filter(role => roles.has(role.id)) });
  }
  for (const bucket of [grouped[pool], ...(pool === archive.pool ? [] : [grouped.official])]) {
    for (const [key, value] of Object.entries(counts)) bucket[key] += value;
  }
  const panelId = pool === archive.pool ? undefined : eventPanel.get(item.promptDigest);
  if (panelId) {
    assert.ok(!(panelId in panel));
    panel[panelId] = {
      frames: counts.frames, roles: counts.roles, alternatives: counts.alternativeRoles, preferences: counts.preferences,
      favoredAndAlternativeNominals: projected.rolePreferences.map(wire =>
        ['favored_port', 'alternative_port'].map(slot => field(event.circuit.get(field(wire, slot)), 'nominal'))),
    };
  }
}
assert.equal(grouped.official.turns, 480);
assert.equal(grouped['ifeval-transfer'].turns, 321);
assert.equal(Object.keys(panel).length, 6);
const baselineEvent = JSON.parse(readFileSync(new URL('../native-event-frames/receipt.json', import.meta.url)));
assert.deepEqual(baselineEvent.source, source);
assert.equal(grouped.official.frames, baselineEvent.total.frames);
assert.equal(grouped.official.alternativeRoles, baselineEvent.total.roles.alternatives);
if (flags.packet) console.error(JSON.stringify(writePacket(activations)));
console.log(JSON.stringify({
  source, transfer: { turns: archive.rows.length, compressedSha256, snapshotSha256 },
  policySha256: digest(catalog), rulesSha256: digest(rules), grouped,
  panel: Object.fromEntries(Object.entries(panel).sort(([a], [b]) => a.localeCompare(b))),
}, null, 2));
