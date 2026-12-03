import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { resolvePinnedBrowserPack } from '../../../knowledge/src/pinned-browser-pack.mjs';
import { officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { loadNativeDialogues } from '../../../semantics/eval/natural-dialogues/native-inputs.mjs';
import {
  projectNativeEventFrames, projectNativeEventRolePreferences, projectNativeRecordEvidence, projectNativeRelationEvidence,
} from '../../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../src/index.mjs';

const knowledge = new URL('../../../../knowledge/', import.meta.url);
const sqliteSha256 = 'f8c7ac7769bf40f8706f67f7a438346dda9a7bce4a2a81a74c350557f09ffa85';
const knowledgeStore = openKnowledgeStore({ path: await resolvePinnedBrowserPack(sqliteSha256) });
const windowSource = readFileSync(new URL('preferences/defaults/semantic-context-window.sop', knowledge));
const [windowPolicy] = parseSop(windowSource.toString('utf8'));
const contextFrames = Number(field(windowPolicy, 'frames'));
const catalogSource = readFileSync(new URL('stages/native-record-evidence/catalog.sop', knowledge));
const baselineRecordTypes = new Set(['sem.native_record_frame', 'sem.native_record_policy']);
const baselineCatalog = parseSop(catalogSource.toString('utf8')).filter(wire => baselineRecordTypes.has(wire.type));
const { fixtures, source: official } = officialNativeCases();
const { conversations, provenance: natural } = loadNativeDialogues();

const bump = (histogram, key) => { histogram[key] = (histogram[key] ?? 0) + 1; };
const bins = () => ({
  turns: 0, obligationStatuses: {}, turnStatuses: {}, blockerCombinations: {},
  missingMethodByRefinement: {}, soleMissingMethodByRefinement: {}, cleanActionFrames: {}, cleanQuestionDemands: {},
  directiveScopes: 0, refinedDirectives: 0, capturedDirectiveRecords: 0,
});
const counts = () => ({ baseline: bins(), directives: bins(), newlyRefined: 0, previouslyRefinedLost: 0 });
const panels = { all: counts(), official: counts(), natural: counts() };

function classify(result, bin) {
  bin.turns++;
  bump(bin.turnStatuses, result.status);
  for (const refinement of result.refinements) {
    const { circuit } = result;
    const obligation = circuit.get(field(refinement, 'obligation'));
    const category = field(obligation, 'refinement');
    const reasons = [...new Set(attrValues(refinement, 'blocker').map(id => field(circuit.get(id), 'reason')))].sort();
    const isRefined = field(refinement, 'status') === 'refined';
    bump(bin.obligationStatuses, field(refinement, 'status'));
    bump(bin.blockerCombinations, reasons.join(' + ') || 'none');
    if (attrValues(obligation, 'record_directive').length) {
      bin.directiveScopes += attrValues(obligation, 'record_scope').length;
      if (isRefined) {
        bin.refinedDirectives++;
        const step = circuit.get(field(refinement, 'step'));
        bin.capturedDirectiveRecords += attrValues(step, 'record').length;
      }
    }
    if (!reasons.includes('method_missing')) continue;
    bump(bin.missingMethodByRefinement, category);
    if (reasons.length !== 1) continue;
    bump(bin.soleMissingMethodByRefinement, category);
    const referenceKinds = (slot, key) => [...new Set(attrValues(obligation, slot)
      .map(id => field(circuit.get(id), key)))].sort().join(' + ') || 'none';
    if (category === 'requested_action') bump(bin.cleanActionFrames, referenceKinds('event_frame', 'frame'));
    if (category === 'information_question') bump(bin.cleanQuestionDemands, referenceKinds('information_demand', 'kind'));
  }
}

function audit(panel, syntax, position, speaker, history) {
  const addresses = new Set(syntax.map(wire => wire.id));
  let id = 'native_method_gap.current';
  while (addresses.has(id)) id += '.next';
  const input = [...syntax, { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } }];
  const priorFrames = history.slice(Math.max(0, history.length - contextFrames));
  const relations = projectNativeRelationEvidence(input, { knowledgeStore, priorFrames });
  const events = projectNativeEventFrames(relations.circuit);
  const preferences = projectNativeEventRolePreferences(events.circuit);
  const baselineA2 = projectNativeRecordEvidence(preferences.circuit, { knowledgeStore, catalog: baselineCatalog });
  const directiveA2 = projectNativeRecordEvidence(preferences.circuit, { knowledgeStore });
  const refine = a2 => refinePlanningGoals(preserveSemanticGoals(a2.circuit).circuit);
  const baseline = refine(baselineA2);
  const directives = refine(directiveA2);
  const statuses = result => new Map(result.refinements.map(wire => [field(wire, 'obligation'), field(wire, 'status')]));
  const before = statuses(baseline);
  const after = statuses(directives);
  assert.deepEqual([...before.keys()].sort(), [...after.keys()].sort(), 'Directive capture changes obligation inventory');
  const appeared = [...after].filter(([id, state]) => state === 'refined' && before.get(id) !== 'refined').length;
  const lost = [...before].filter(([id, state]) => state === 'refined' && after.get(id) !== 'refined').length;
  for (const histogram of [panels.all, panels[panel]]) {
    classify(baseline, histogram.baseline);
    classify(directives, histogram.directives);
    histogram.newlyRefined += appeared;
    histogram.previouslyRefinedLost += lost;
  }
}

try {
  for (const { item } of fixtures) {
    const { syntax, position, speaker } = item.current;
    audit('official', syntax, position, speaker, item.prior.map(frame => ({ ...frame, id: item.id + '/m' + frame.position })));
  }
  for (const { key, rows } of conversations) {
    const history = [];
    for (const { position, parse } of rows) {
      const syntax = parseSop(parse.sop ?? '');
      audit('natural', syntax, position, 'user', history);
      history.push({ id: key + '/m' + position, position, speaker: 'user', syntax });
    }
  }
} finally {
  knowledgeStore.close();
}
assert.equal(panels.official.baseline.turns, 480);
assert.equal(panels.natural.baseline.turns, 1358);
const digest = source => createHash('sha256').update(source).digest('hex');
console.log(JSON.stringify({
  source: { official, natural, sqliteSha256, contextFrames, windowSha256: digest(windowSource), recordCatalogSha256: digest(catalogSource) },
  panels,
}, null, 2));
