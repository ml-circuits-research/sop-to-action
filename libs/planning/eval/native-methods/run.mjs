import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { attrFirst as field, attrValues } from '../../../kernel/src/sop.mjs';
import { admittedA2, officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { defaultCatalogSha256 } from '../../../semantics/eval/native-event-frames/oracle.mjs';
import { instantiateNativeMethods } from '../../src/index.mjs';
import { defaultMethods, methodCatalogSha256 } from './catalog.mjs';
import { verifyMethods } from './oracle.mjs';
import { writePacket } from './packet.mjs';
import { handoffs } from './source.mjs';

const { values } = parseArgs({ options: { packet: { type: 'boolean' } } });
const { fixtures, source } = officialNativeCases();
const totals = () => ({
  turns: 0, turnsWithNativeContext: 0,
  admittedA2Turns: 0, a2Outcomes: {}, a2Goals: 0, turnsWithEventFrames: 0, eventFrames: 0, eventRoles: {},
  eventForms: {}, eventPolarities: {}, admittedUnframedA3Turns: 0, admittedFramedA3Turns: 0,
  unframedObligations: 0, framedObligations: 0, obligationsWithEventEvidence: 0,
  admittedUnframedMethodTurns: 0, unframedMethodStatuses: {}, unframedCandidates: 0, admittedFramedMethodTurns: 0,
  framedMethodStatuses: {}, turnsWithCandidates: 0, turnsWithEligibleCandidate: 0, turnsWithOnlyPendingCandidates: 0,
  eventsWithCandidates: 0, eventsWithoutCandidates: 0, obligationsWithCandidates: 0,
  obligationsWithEligibleCandidate: 0, obligationsWithOnlyPendingCandidates: 0,
  obligationsWithMultipleCandidates: 0, obligationsWithMultipleResultKinds: 0,
  candidates: { eligible: 0, pending: 0 }, resultKinds: {}, methods: {},
  bindings: { bound: 0, open: 0, ambiguous: 0, unverified: 0 }, bindingsByValueKind: {},
  blockers: 0, blockerReasons: {}, projectedCallWires: 0,
});
const all = totals();
const byPool = Object.fromEntries(Object.keys(source).map(pool => [pool, totals()]));
const samples = [];
const bump = (bucket, key) => { bucket[key] = (bucket[key] ?? 0) + 1; };
const addStatus = (bucket, key, status) => bump(bucket[key] ??= {}, status);

for (const fixture of fixtures) {
  const { item, filename, pool } = fixture;
  try {
    const { a2, priorFrames } = admittedA2(item);
    const { event, baseline, framed } = handoffs(a2);
    const observed = instantiateNativeMethods(baseline.circuit);
    verifyMethods(baseline, observed, defaultMethods);
    assert.deepEqual(observed.candidates, [], 'A3 without opt-in frame evidence gained a method');
    const original = structuredClone(framed.circuit.wires);
    const projected = instantiateNativeMethods(framed.circuit);
    const additions = verifyMethods(framed, projected, defaultMethods);
    assert.deepEqual(framed.circuit.wires, original, 'Method projection mutated the admitted A3 circuit');

    const byObligation = Map.groupBy(projected.candidates, wire => field(wire, 'obligation'));
    const eligible = projected.candidates.filter(wire => field(wire, 'status') === 'eligible');
    const eligibleObligations = new Set(eligible.map(wire => field(wire, 'obligation')));
    const eventOwners = new Set(projected.candidates.map(wire => field(wire, 'event')));
    for (const report of [all, byPool[pool]]) {
      report.turns++;
      report.turnsWithNativeContext += Number(priorFrames.length > 0);
      report.admittedA2Turns++;
      bump(report.a2Outcomes, a2.status);
      report.a2Goals += a2.roots.length;
      report.turnsWithEventFrames += Number(event.eventFrames.length > 0);
      report.eventFrames += event.eventFrames.length;
      for (const wire of event.eventFrames) {
        bump(report.eventForms, field(wire, 'form'));
        bump(report.eventPolarities, field(wire, 'polarity'));
      }
      for (const wire of event.eventRoles) bump(report.eventRoles, field(wire, 'status'));
      report.admittedUnframedA3Turns++;
      report.admittedFramedA3Turns++;
      report.unframedObligations += baseline.obligations.length;
      report.framedObligations += framed.obligations.length;
      report.obligationsWithEventEvidence += framed.obligations.filter(wire => attrValues(wire, 'event_frame').length).length;
      report.admittedUnframedMethodTurns++;
      report.unframedCandidates += observed.candidates.length;
      bump(report.unframedMethodStatuses, observed.status);
      report.admittedFramedMethodTurns++;
      bump(report.framedMethodStatuses, projected.status);

      report.turnsWithCandidates += Number(projected.candidates.length > 0);
      report.turnsWithEligibleCandidate += Number(eligible.length > 0);
      report.turnsWithOnlyPendingCandidates += Number(projected.candidates.length > 0 && eligible.length === 0);
      report.eventsWithCandidates += eventOwners.size;
      report.eventsWithoutCandidates += event.eventFrames.length - eventOwners.size;
      report.obligationsWithCandidates += byObligation.size;
      report.obligationsWithEligibleCandidate += eligibleObligations.size;
      report.obligationsWithOnlyPendingCandidates += byObligation.size - eligibleObligations.size;
      report.obligationsWithMultipleCandidates += [...byObligation.values()].filter(list => list.length > 1).length;
      report.obligationsWithMultipleResultKinds += [...byObligation.values()]
        .filter(list => new Set(list.map(wire => field(wire, 'result_kind'))).size > 1).length;
      for (const candidate of projected.candidates) {
        const status = field(candidate, 'status');
        bump(report.candidates, status);
        addStatus(report.methods, field(candidate, 'method'), status);
        addStatus(report.resultKinds, field(candidate, 'result_kind'), status);
      }
      for (const binding of projected.bindings) {
        const status = field(binding, 'status');
        bump(report.bindings, status);
        const parameter = projected.circuit.get(field(binding, 'parameter'));
        addStatus(report.bindingsByValueKind, field(parameter, 'value_kind'), status);
      }
      report.blockers += projected.blockers.length;
      for (const blocker of projected.blockers) bump(report.blockerReasons, field(blocker, 'reason'));
      report.projectedCallWires += additions.filter(wire => /^(?:tool|exec)\./u.test(wire.type)).length;
    }
    if (values.packet) {
      const tags = new Set();
      if (eligible.length) tags.add('eligible');
      if (projected.bindings.some(wire => field(wire, 'status') === 'ambiguous')) tags.add('ambiguous');
      if (projected.bindings.some(wire => field(wire, 'status') === 'open')) tags.add('open');
      if (projected.blockers.some(wire => ['question_form', 'negative_polarity'].includes(field(wire, 'reason')))) tags.add('mode');
      if (framed.obligations.length && !projected.candidates.length) tags.add('no_method');
      if (!framed.obligations.length) tags.add('no_goal');
      samples.push({ ...fixture, priorFrames, framed, projected, additions, tags: [...tags] });
    }
  } catch (error) {
    throw new Error(pool + '/' + filename + ': ' + error.message, { cause: error });
  }
}

assert.equal(all.turns, 480);
assert.equal(all.a2Goals, all.unframedObligations);
assert.equal(all.a2Goals, all.framedObligations);
assert.equal(all.eventFrames, all.eventsWithCandidates + all.eventsWithoutCandidates);
assert.equal(all.turnsWithCandidates, all.turnsWithEligibleCandidate + all.turnsWithOnlyPendingCandidates);
assert.equal(all.obligationsWithCandidates, all.obligationsWithEligibleCandidate + all.obligationsWithOnlyPendingCandidates);
const report = { source, eventCatalogSha256: defaultCatalogSha256, methodCatalogSha256, all, byPool };
if (values.packet) {
  execFileSync(process.execPath, ['--test', fileURLToPath(new URL('oracle.test.mjs', import.meta.url))]);
  console.error(JSON.stringify(writePacket(samples, report)));
}
console.log(JSON.stringify(report, null, 2));
