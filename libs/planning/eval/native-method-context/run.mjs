import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openConversationHistory } from '../../../memory/src/history.mjs';
import { createNativeSemanticSession, projectNativeEventFrames } from '../../../semantics/src/index.mjs';
import { admittedA2, officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { loadNativeDialogues } from '../../../semantics/eval/natural-dialogues/native-inputs.mjs';
import { instantiateNativeMethods, preserveSemanticGoals } from '../../src/index.mjs';

const tally = () => ({
  turns: 0, withPreviousTurn: 0, withPriorNative: 0, eventRoles: 0, directReferentialPorts: 0,
  historySites: 0, tiedLatestHistorySites: 0, mixedSites: 0, assumptions: 0, unchangedTurns: 0,
  addedCandidates: 0, scopeBlockedAssumptions: 0, assumedCandidates: 0, gainedEligible: 0,
});
const byPool = {};
const all = { natural: tally(), official: tally() };
const closeReads = (circuit, type) => new Map(circuit.byType(type).map(wire => [wire.id, wire]));
const context = { assumeContextualMentions: true };
const { values: flags } = parseArgs({ options: { addresses: { type: 'boolean' } } });

function audit(a2, source, pool, address, earlier, priorNative) {
  const projected = projectNativeEventFrames(a2.circuit);
  const a3 = preserveSemanticGoals(projected.circuit);
  const baseline = instantiateNativeMethods(a3.circuit);
  const ranked = instantiateNativeMethods(a3.circuit, context);
  const { circuit } = ranked;
  const options = a2.circuit.byType('sem.participant_option');
  const preferences = a2.circuit.byType('sem.participant_preference');
  const referential = projected.eventPorts.filter(port => {
    const frame = circuit.get(field(port, 'event'));
    return field(port, 'attachment') === 'direct' && a2.participantSites.some(site => field(site, 'goal') === field(frame, 'goal')
      && field(site, 'clause') === field(frame, 'clause') && field(site, 'nominal') === field(port, 'nominal'));
  });
  const siteSets = referential.map(port => a2.participantSites.find(site =>
    field(site, 'nominal') === field(port, 'nominal') && field(site, 'goal') === field(circuit.get(field(port, 'event')), 'goal')))
    .map(site => options.filter(wire => field(wire, 'site') === site.id));
  const historySets = siteSets.map(set => set.filter(wire => field(wire, 'source') === 'history'));
  const hasTies = historySets.filter(set => set.filter(option => preferences.some(preference =>
    field(preference, 'option') === option.id && field(preference, 'tier') === 'most_recent_history')).length > 1).length;

  assert.deepEqual(circuit.wires.slice(0, a3.circuit.wires.length), a3.circuit.wires);
  assert.ok(ranked.candidates.every(wire => field(wire, 'authority') === 'none'));
  if (!ranked.contextualAssumptions.length) assert.deepEqual(ranked.circuit.wires, baseline.circuit.wires);
  const eligible = result => result.candidates.filter(candidate => field(candidate, 'status') === 'eligible')
    .map(candidate => [field(candidate, 'event'), field(candidate, 'method')]);
  assert.deepEqual(eligible(ranked), eligible(baseline));

  let scopeBlocked = 0;
  for (const premise of ranked.contextualAssumptions) {
    const candidate = ranked.candidates.find(wire => attrValues(wire, 'premise').includes(premise.id));
    const binding = ranked.bindings.find(wire => field(wire, 'premise') === premise.id);
    const option = circuit.get(field(premise, 'choice'));
    const frame = circuit.get(field(premise, 'frame'));
    const site = circuit.get(field(premise, 'site'));
    const rank = circuit.get(field(premise, 'preference'));
    const port = circuit.get(field(premise, 'port'));
    const indexes = closeReads(circuit, 'sem.participant_option');
    assert.equal(field(binding, 'status'), 'assumed');
    assert.equal(field(binding, 'nominal'), field(option, 'nominal'));
    assert.equal(field(port, 'nominal'), field(site, 'nominal'));
    assert.equal(field(premise, 'mentioned'), field(site, 'nominal'));
    assert.notEqual(field(premise, 'mentioned'), field(premise, 'nominal'));
    assert.equal(field(option, 'site'), site.id);
    assert.equal(field(option, 'frame'), frame.id);
    assert.equal(field(rank, 'option'), option.id);
    assert.equal(field(rank, 'latest_frame'), frame.id);
    const current = circuit.get(field(site, 'current'));
    assert.ok(Number(field(frame, 'position')) < Number(field(current, 'position')));
    const competing = [...indexes.values()].filter(wire => field(wire, 'site') === site.id);
    assert.deepEqual(attrValues(premise, 'alternative').sort(), competing.map(wire => wire.id).sort());
    assert.ok(competing.filter(wire => wire.id !== option.id).every(wire => Number(field(circuit.get(field(wire, 'frame')), 'position')) <
      Number(field(frame, 'position'))));
    assert.ok(competing.every(wire => field(wire, 'source') === 'history'));
    assert.ok(attrValues(frame, 'syntax').includes(field(option, 'clause')));
    assert.ok(attrValues(frame, 'syntax').includes(field(option, 'nominal')));
    const reasons = attrValues(candidate, 'blocker').map(id => field(circuit.get(id), 'reason'));
    if (reasons.includes('dependent_scope_open')) {
      assert.equal(field(candidate, 'status'), 'pending');
      scopeBlocked++;
    }
    if (flags.addresses) console.error(JSON.stringify({ address, pool, status: field(candidate, 'status'), reasons,
      historicalOptions: competing.length, chosenFrame: Number(field(frame, 'position')) }));
  }

  for (const counts of [all[source], byPool[source + '/' + pool] ??= tally()]) {
    counts.turns++;
    counts.withPreviousTurn += Number(earlier);
    counts.withPriorNative += Number(priorNative);
    counts.eventRoles += projected.eventRoles.length;
    counts.directReferentialPorts += referential.length;
    counts.historySites += historySets.filter(set => set.length).length;
    counts.tiedLatestHistorySites += hasTies;
    counts.mixedSites += siteSets.filter(set => set.some(wire => field(wire, 'source') === 'history') && set.some(wire => field(wire, 'source') === 'local')).length;
    counts.assumptions += ranked.contextualAssumptions.length;
    counts.unchangedTurns += Number(ranked.contextualAssumptions.length === 0);
    counts.addedCandidates += ranked.candidates.length - baseline.candidates.length;
    counts.scopeBlockedAssumptions += scopeBlocked;
    counts.assumedCandidates += ranked.candidates.filter(wire => field(wire, 'status') === 'assumed').length;
    counts.gainedEligible += eligible(ranked).length - eligible(baseline).length;
  }
}

const { conversations, provenance } = loadNativeDialogues();
const history = openConversationHistory({ storage: 'memory' });
try {
  for (const { key, rows, pool } of conversations) {
    const session = createNativeSemanticSession({ history, sessionId: key });
    let previousNative = false;
    for (const [index, { parse }] of rows.entries()) {
      const syntax = parseSop(parse.sop ?? '');
      const a2 = session.turn({ position: index + 1, speaker: 'user', syntax });
      audit(a2, 'natural', pool, key + '/turn/' + (index + 1), index > 0, previousNative);
      previousNative ||= syntax.length > 0;
    }
  }
} finally { history.close(); }

const { fixtures, source } = officialNativeCases();
for (const { item, pool, filename } of fixtures) {
  const { a2 } = admittedA2(item);
  audit(a2, 'official', pool, filename, item.current.position > 1, item.prior.some(frame => frame.syntax.length));
}
assert.equal(all.natural.turns, 1358);
assert.equal(all.official.turns, 480);
console.log(JSON.stringify({ source: { natural: provenance, official: source }, all, byPool }, null, 2));
