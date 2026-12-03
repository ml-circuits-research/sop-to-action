import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { browserV1Digest, resolvePinnedBrowserPack } from '../../../knowledge/src/pinned-browser-pack.mjs';
import { admittedA2, officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { loadNativeDialogues } from '../../../semantics/eval/natural-dialogues/native-inputs.mjs';
import { interpretSemanticGoals, projectNativeRecordEvidence } from '../../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../src/index.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { executeNativeObservations } from '../../../execution/src/index.mjs';
import { admitNativeObservations } from '../../../execution/src/native-observations-contract.mjs';

const count = () => ({
  turns: 0, goalObligations: 0, turnsWithScope: 0, scopes: 0, requests: 0, historicalRequests: 0, receipts: 0,
  singleRecordReceipts: 0, multiRecordReceipts: 0, distinctRecordsPerTurn: 0, unresolvedEvidence: 0,
  turnsWithEvidence: 0, a3RetainedEvidence: 0, a4RetainedEvidence: 0, unchangedA4Refinements: 0, newReadSteps: 0,
  baselineRefined: 0, augmentedRefined: 0, baselineInvocations: 0, augmentedInvocations: 0,
  baselineResults: 0, augmentedResults: 0, projectedUnresolvedRecords: 0, receiptStatuses: {}, recordSources: {},
});
const all = { natural: count(), official: count() };
const byPool = {};
const bump = (table, key) => { table[key] = (table[key] ?? 0) + 1; };
const same = (left, right) => assert.deepEqual([...left].sort(), [...right].sort());
const attachments = [
  ['record_scope', 'scopes'], ['record_request', 'requests'], ['record_receipt', 'receipts'], ['record_evidence', 'evidence'],
];
const store = openKnowledgeStore({ path: await resolvePinnedBrowserPack(browserV1Digest) });

function audit(a2, source, pool) {
  const projected = projectNativeRecordEvidence(a2.circuit, { knowledgeStore: store });
  const baseline = preserveSemanticGoals(a2.circuit);
  const a3 = preserveSemanticGoals(projected.circuit);
  const a4 = refinePlanningGoals(a3.circuit);
  const unaugmentedA4 = refinePlanningGoals(baseline.circuit);
  assert.deepEqual(a3.circuit.wires.slice(0, projected.circuit.wires.length), projected.circuit.wires);
  assert.deepEqual(a4.circuit.wires.slice(0, a3.circuit.wires.length), a3.circuit.wires);
  const unchanged = JSON.stringify(a4.circuit.wires.slice(a3.circuit.wires.length))
    === JSON.stringify(unaugmentedA4.circuit.wires.slice(baseline.circuit.wires.length));
  const baselineA5 = lowerNativeRefinement(unaugmentedA4.circuit);
  const baselineA6 = executeNativeObservations(baselineA5.circuit);
  const a5 = unchanged && !projected.scopes.length ? baselineA5 : lowerNativeRefinement(a4.circuit);
  const a6 = a5 === baselineA5 ? baselineA6 : executeNativeObservations(a5.circuit);
  if (a5 !== baselineA5) {
    assert.deepEqual(a5.circuit.wires.slice(0, a4.circuit.wires.length), a4.circuit.wires);
    assert.deepEqual(a6.circuit.wires.slice(0, a5.circuit.wires.length), a5.circuit.wires);
  }
  const observations = a6.results.filter(wire => wire.type === 'exec.observed_record_value');
  if (observations.length) {
    admitNativeObservations(a6.circuit);
    for (const wire of observations) {
      assert.equal(field(wire, 'relevance'), 'unresolved');
      const record = projected.circuit.get(field(wire, 'record'));
      for (const slot of ['label', 'relation', 'value', 'source', 'source_id']) {
        assert.equal(field(wire, slot), field(record, slot));
      }
      const obligation = a3.circuit.get(field(wire, 'obligation'));
      assert.ok(attrValues(wire, 'evidence').every(ref => attrValues(obligation, 'record_evidence').includes(ref)));
    }
  }

  const obligationByGoal = new Map(a3.obligations.map(wire => [field(wire, 'goal'), wire]));
  const a3Evidence = a3.obligations.flatMap(wire => attrValues(wire, 'record_evidence'));
  for (const [slot, property] of attachments) {
    same(a3.obligations.flatMap(wire => attrValues(wire, slot)), projected[property].map(wire => wire.id));
  }
  for (const observation of projected.evidence) {
    const receipt = projected.circuit.get(field(observation, 'receipt'));
    const request = projected.circuit.get(field(observation, 'request'));
    const scope = projected.circuit.get(field(request, 'scope'));
    const goal = obligationByGoal.get(field(scope, 'goal'));
    const record = projected.circuit.get(field(observation, 'record'));
    assert.ok(attrValues(goal, 'record_evidence').includes(observation.id));
    assert.ok(attrValues(goal, 'record_scope').includes(scope.id));
    assert.ok(attrValues(goal, 'record_request').includes(request.id));
    assert.ok(attrValues(goal, 'record_receipt').includes(receipt.id));
    assert.equal(field(observation, 'relevance'), 'unresolved');
    assert.deepEqual(a4.circuit.get(record.id), record);
  }
  for (const c of [all[source], byPool[source + '/' + pool] ??= count()]) {
    c.turns++;
    c.goalObligations += a3.obligations.length;
    c.turnsWithScope += Number(projected.scopes.length > 0);
    c.scopes += projected.scopes.length;
    c.requests += projected.requests.length;
    c.historicalRequests += projected.requests.filter(wire => field(wire, 'origin') === 'history').length;
    c.receipts += projected.receipts.length;
    c.singleRecordReceipts += projected.receipts.filter(wire => attrValues(wire, 'record').length === 1).length;
    c.multiRecordReceipts += projected.receipts.filter(wire => attrValues(wire, 'record').length > 1).length;
    c.distinctRecordsPerTurn += projected.records.length;
    c.unresolvedEvidence += projected.evidence.length;
    c.turnsWithEvidence += Number(projected.evidence.length > 0);
    c.a3RetainedEvidence += a3Evidence.length;
    c.a4RetainedEvidence += a3Evidence.filter(id => a4.circuit.get(id)).length;
    c.unchangedA4Refinements += Number(unchanged);
    c.baselineRefined += unaugmentedA4.refinements.filter(wire => field(wire, 'status') === 'refined').length;
    c.augmentedRefined += a4.refinements.filter(wire => field(wire, 'status') === 'refined').length;
    c.baselineInvocations += baselineA5.invocations.length;
    c.augmentedInvocations += a5.invocations.length;
    c.baselineResults += baselineA6.results.length;
    c.augmentedResults += a6.results.length;
    c.projectedUnresolvedRecords += observations.length;
    c.newReadSteps += a4.steps.length - unaugmentedA4.steps.length;
    for (const receipt of projected.receipts) bump(c.receiptStatuses, field(receipt, 'status'));
    for (const record of projected.records) bump(c.recordSources, field(record, 'source'));
  }
}

const windowPath = new URL('../../../../knowledge/preferences/defaults/semantic-context-window.sop', import.meta.url);
const [windowPolicy] = parseSop(readFileSync(windowPath, 'utf8'));
const window = Number(field(windowPolicy, 'frames'));
assert.ok(Number.isSafeInteger(window) && window >= 0);
const { conversations, provenance } = loadNativeDialogues();
const { fixtures, source: official } = officialNativeCases();
try {
  for (const { key, rows, pool } of conversations) {
    const earlier = [];
    for (const [index, { parse }] of rows.entries()) {
      const syntax = parseSop(parse.sop ?? '');
      const position = index + 1;
      const speaker = 'user';
      const addresses = new Set(syntax.map(wire => wire.id));
      let currentId = 'record.current';
      while (addresses.has(currentId)) currentId += '.next';
      const current = { id: currentId, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } };
      const priorFrames = earlier.slice(Math.max(0, earlier.length - window));
      const a2 = interpretSemanticGoals([...syntax, current], { priorFrames });
      audit(a2, 'natural', pool);
      earlier.push({ id: key + '/previous.' + position, position, speaker, syntax });
    }
  }
  for (const { pool, item } of fixtures) {
    const { a2 } = admittedA2(item);
    audit(a2, 'official', pool);
  }
} finally {
  store.close();
}
assert.equal(all.natural.turns, 1358);
assert.equal(all.official.turns, 480);
console.log(JSON.stringify({ source: { natural: provenance, official, contextFrames: window }, sqliteSha256: browserV1Digest, all, byPool }, null, 2));
