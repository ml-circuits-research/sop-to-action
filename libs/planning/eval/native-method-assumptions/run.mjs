import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { parseGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { projectNativeEventFrames, projectNativeEventRolePreferences } from '../../../semantics/src/index.mjs';
import { verifyEventFrames } from '../../../semantics/eval/native-event-frames/oracle.mjs';
import { admittedA2, digest, officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { instantiateNativeMethods, preserveSemanticGoals } from '../../src/index.mjs';
import { defaultMethods } from '../native-methods/catalog.mjs';
import { verifyMethods } from '../native-methods/oracle.mjs';

const dir = new URL('../../../semantics/eval/', import.meta.url);
const priorReceipt = JSON.parse(readFileSync(new URL('native-event-role-preferences/receipt.json', dir)));
const revision = 'fc68b54';
const stage = 'knowledge/stages/native-event-role-preferences/';
const historicalSop = name => execFileSync('git', ['show', revision + ':' + stage + name + '.sop'],
  { cwd: fileURLToPath(new URL('../../../../', import.meta.url)), encoding: 'utf8' });
const oldCatalog = historicalSop('catalog');
const oldRules = historicalSop('rules');
assert.equal(digest(oldCatalog), priorReceipt.policySha256);
assert.equal(digest(oldRules), priorReceipt.rulesSha256);
const oldProgram = parseGraphRules(oldRules);
const oldPolicy = parseSop(oldCatalog);
const policyPath = new URL('../../../../knowledge/stages/native-methods/assumption-policy.sop', import.meta.url);

const { fixtures, source } = officialNativeCases();
const transfer = new URL('official-benchmarks/ifeval/transfer/', dir);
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
  const [{ sop }] = frames;
  const syntax = parseSop(sop ?? '');
  assert.ok(syntax.every(wire => wire.type.startsWith('syntax.')));
  fixtures.push({ pool: archive.pool, item: { id, pool: archive.pool, prior: [],
    current: { syntax, position: 1, speaker: 'user' } } });
}

const tally = () => ({
  turns: 0, events: 0, roles: 0, a2PreferenceTurns: 0, a2Preferences: 0, a2PreferenceMigrationsChanged: 0,
  a3Obligations: 0, a3PreferencesRetained: 0, nativeMethods: 0, unchangedTurns: 0,
  assumptionTurns: 0, assumptions: 0, assumptionsOnPendingCandidates: 0, assumedCandidates: 0,
  questionBlockersRetained: 0, eligibleChanges: 0, changedCandidateStatuses: {},
});
const grouped = Object.fromEntries(['official', ...Object.keys(source), archive.pool].map(pool => [pool, tally()]));
const comparisonKey = wire => JSON.stringify(['event', 'role', 'favored_port', 'alternative_port', 'anchor', 'policy', 'head_class', 'status']
  .map(key => field(wire, key)));
const slot = (wire, key) => [...attrValues(wire, key)].sort();
const candidateKey = wire => JSON.stringify(['obligation', 'event', 'method'].map(key => field(wire, key)));
const bindingKey = wire => JSON.stringify(['obligation', 'event', 'parameter'].map(key => field(wire, key)));
const blockerKey = (result, wire) => {
  const witness = result.circuit.get(field(wire, 'witness'));
  return JSON.stringify(['obligation', 'event', 'method', 'reason'].map(key => field(wire, key))
    .concat(witness.type === 'plan.native_method_binding' ? bindingKey(witness) : witness.id));
};
const sameSet = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());

for (const { pool, item } of fixtures) {
  const { a2 } = admittedA2(item);
  const events = projectNativeEventFrames(a2.circuit);
  verifyEventFrames(a2, events);
  const augmented = projectNativeEventRolePreferences(events.circuit);
  const legacyPreferences = runGraphProgram([...events.circuit.wires, ...oldPolicy], oldProgram,
    { addressScope: 'native_event_role_preferences' }).wires.filter(wire => wire.type === 'sem.native_event_role_preference');
  sameSet(legacyPreferences.map(comparisonKey), augmented.rolePreferences.map(comparisonKey));

  const handoff = preserveSemanticGoals(augmented.circuit);
  assert.deepEqual(handoff.circuit.wires.slice(0, augmented.circuit.wires.length), augmented.circuit.wires);
  sameSet(handoff.obligations.flatMap(wire => slot(wire, 'event_role_preference')), augmented.rolePreferences.map(wire => wire.id));
  for (const obligation of handoff.obligations) {
    for (const id of slot(obligation, 'event_role_preference')) {
      const preference = handoff.circuit.get(id);
      assert.ok(slot(obligation, 'event_frame').includes(field(preference, 'event')));
      assert.ok(slot(obligation, 'event_role').includes(field(preference, 'role')));
    }
  }

  const unranked = instantiateNativeMethods(handoff.circuit);
  verifyMethods(handoff, unranked, defaultMethods);
  const prepared = instantiateNativeMethods(handoff.circuit, { assumeRolePreferences: true });
  assert.deepEqual(prepared.circuit.wires.slice(0, handoff.circuit.wires.length), handoff.circuit.wires);
  assert.ok(prepared.candidates.every(wire => field(wire, 'authority') === 'none'));
  if (!prepared.assumptions.length) assert.deepEqual(prepared.circuit.wires, unranked.circuit.wires);
  const oldCandidates = new Map(unranked.candidates.map(wire => [candidateKey(wire), wire]));
  const oldBindings = new Map(unranked.bindings.map(wire => [bindingKey(wire), wire]));
  sameSet(oldCandidates.keys(), prepared.candidates.map(candidateKey));
  sameSet(oldBindings.keys(), prepared.bindings.map(bindingKey));
  const replaced = new Set(prepared.bindings.filter(wire => field(wire, 'status') === 'assumed').map(bindingKey));
  const expectedRemovals = unranked.blockers.filter(wire => field(wire, 'reason') === 'pending_required_parameter'
    && replaced.has(bindingKey(unranked.circuit.get(field(wire, 'witness'))))).map(wire => wire.id);
  sameSet(prepared.blockers.map(wire => blockerKey(prepared, wire)), unranked.blockers
    .filter(wire => !expectedRemovals.includes(wire.id)).map(wire => blockerKey(unranked, wire)));

  let questionBlockersRetained = 0;
  for (const assumed of prepared.bindings.filter(wire => field(wire, 'status') === 'assumed')) {
    const original = oldBindings.get(bindingKey(assumed));
    assert.equal(field(original, 'status'), 'ambiguous');
    assert.deepEqual(slot(original, 'option'), slot(assumed, 'option'));
    const premise = prepared.circuit.get(field(assumed, 'premise'));
    assert.equal(field(premise, 'status'), 'local_preparation_only');
    const event = handoff.circuit.get(field(premise, 'event'));
    assert.equal(field(event, 'polarity'), 'unmarked');
    const obligation = handoff.circuit.get(field(premise, 'obligation'));
    const role = handoff.circuit.get(field(premise, 'role'));
    assert.deepEqual(slot(premise, 'option'), slot(role, 'port'));
    const chosen = handoff.circuit.get(field(premise, 'chosen_port'));
    assert.equal(field(chosen, 'nominal'), field(assumed, 'nominal'));
    assert.equal(field(chosen, 'attachment'), 'direct');
    const comparisons = slot(premise, 'preference').map(id => {
      assert.ok(slot(obligation, 'event_role_preference').includes(id));
      return handoff.circuit.get(id);
    });
    assert.ok(comparisons.every(wire => field(wire, 'favored_port') === chosen.id && field(wire, 'role') === role.id));
    sameSet(new Set(comparisons.map(wire => field(wire, 'alternative_port'))), slot(role, 'port').filter(id => id !== chosen.id));
    if (field(event, 'form') === 'interrogative') {
      const candidate = prepared.candidates.find(wire => slot(wire, 'premise').includes(premise.id));
      assert.equal(field(candidate, 'status'), 'pending');
      assert.ok(slot(candidate, 'blocker').some(id => field(prepared.circuit.get(id), 'reason') === 'question_form'));
      questionBlockersRetained++;
    }
  }

  for (const counts of [grouped[pool], ...(pool === archive.pool ? [] : [grouped.official])]) {
    counts.turns++;
    counts.events += events.eventFrames.length;
    counts.roles += events.eventRoles.length;
    counts.a2PreferenceTurns += Number(augmented.rolePreferences.length > 0);
    counts.a2Preferences += augmented.rolePreferences.length;
    counts.a3Obligations += handoff.obligations.length;
    counts.a3PreferencesRetained += handoff.obligations.reduce((n, wire) => n + slot(wire, 'event_role_preference').length, 0);
    counts.nativeMethods += prepared.candidates.length;
    counts.unchangedTurns += Number(!prepared.assumptions.length);
    counts.assumptionTurns += Number(prepared.assumptions.length > 0);
    counts.assumptions += prepared.assumptions.length;
    counts.assumptionsOnPendingCandidates += prepared.candidates.filter(wire => field(wire, 'status') === 'pending')
      .reduce((n, wire) => n + slot(wire, 'premise').length, 0);
    counts.assumedCandidates += prepared.candidates.filter(wire => field(wire, 'status') === 'assumed').length;
    counts.questionBlockersRetained += questionBlockersRetained;
    for (const candidate of prepared.candidates) {
      const before = field(oldCandidates.get(candidateKey(candidate)), 'status');
      const after = field(candidate, 'status');
      if (before !== after) {
        const change = before + '_to_' + after;
        counts.changedCandidateStatuses[change] = (counts.changedCandidateStatuses[change] ?? 0) + 1;
        counts.eligibleChanges += Number(before === 'eligible' || after === 'eligible');
      }
    }
  }
}
assert.equal(grouped.official.turns, 480);
assert.equal(grouped['ifeval-transfer'].turns, 321);
console.log(JSON.stringify({ source, transfer: { compressedSha256, snapshotSha256 },
  verifiedA2MigrationFrom: revision, localPreparationPolicySha256: digest(readFileSync(policyPath)), grouped,
}, null, 2));
