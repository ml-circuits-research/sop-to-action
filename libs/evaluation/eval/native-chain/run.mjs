import assert from 'node:assert/strict';
import { createReadStream, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { attrFirst, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { loadNativeDialogues } from '../../../semantics/eval/natural-dialogues/native-inputs.mjs';
import { projectNativeSemanticTurn } from '../../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../../planning/src/index.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { executeNativeObservations } from '../../../execution/src/index.mjs';
import { realizeNativeObservations } from '../../../realization/src/index.mjs';

const sqlite = new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);
const store = openKnowledgeStore({ path: sqlite });
const [windowPolicy] = parseSop(readFileSync(new URL('../../../../knowledge/preferences/defaults/semantic-context-window.sop', import.meta.url), 'utf8'));
const window = Number(attrFirst(windowPolicy, 'frames'));
const report = { natural: {}, official: {}, errors: [] };
const inventory = process.argv.includes('--capability-gaps');
const bump = (histogram, key) => { histogram[key] = (histogram[key] ?? 0) + 1; };
if (inventory) {
  for (const group of ['natural', 'official']) {
    report[group].capabilityGaps = {
      a4: { total: 0, turns: 0, byObligation: {}, otherBlockers: {}, effectCandidates: 0, parameters: 0, evidence: 0 },
      a5: { total: 0, turns: 0, byMethod: {}, withoutCatalogByMethod: {} },
    };
  }
}

function auditCapabilityGaps(totals, a4, a5) {
  const { a4: planning, a5: lowering } = totals.capabilityGaps;
  const methodBlockers = a4.circuit.byType('plan.refinement_blocker')
    .filter(wire => attrFirst(wire, 'reason') === 'method_missing').map(wire => wire.id);
  assert.deepEqual(a4.capabilityGaps.map(wire => attrFirst(wire, 'blocker')).sort(), methodBlockers.sort());
  planning.turns += Number(a4.capabilityGaps.length > 0);
  for (const gap of a4.capabilityGaps) {
    planning.total++;
    const obligation = a4.circuit.get(attrFirst(gap, 'obligation'));
    bump(planning.byObligation, attrFirst(obligation, 'refinement'));
    const reasons = [...new Set(attrValues(gap, 'other_blocker')
      .map(id => attrFirst(a4.circuit.get(id), 'reason')))].sort();
    bump(planning.otherBlockers, reasons.join(' + ') || 'none');
    for (const [key, slot] of [['effectCandidates', 'effect_candidate'], ['parameters', 'parameter'], ['evidence', 'evidence']]) {
      planning[key] += Number(attrValues(gap, slot).length > 0);
    }
  }
  lowering.turns += Number(a5.capabilityGaps.length > 0);
  for (const gap of a5.capabilityGaps) {
    lowering.total++;
    bump(lowering.byMethod, attrFirst(gap, 'required_signature_method'));
  }
  // Reuse the same A4 handoff to remove only signature declarations.
  const withoutCatalog = lowerNativeRefinement(a4.circuit, { catalog: [] });
  assert.equal(withoutCatalog.capabilityGaps.length, a4.steps.length);
  for (const gap of withoutCatalog.capabilityGaps) {
    bump(lowering.withoutCatalogByMethod, attrFirst(gap, 'required_signature_method'));
  }
}
const seenReplies = { natural: new Set(), official: new Set() };

function run(group, id, syntax, position, speaker, priorFrames) {
  const totals = report[group];
  totals.turns = (totals.turns ?? 0) + 1;
  try {
    const input = [...syntax, { id: 'current.' + group + '.' + totals.turns,
      type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } }];
    const a2 = projectNativeSemanticTurn(input, { knowledgeStore: store, priorFrames });
    const a3 = preserveSemanticGoals(a2.circuit);
    const a4 = refinePlanningGoals(a3.circuit);
    const a5 = lowerNativeRefinement(a4.circuit);
    if (inventory) auditCapabilityGaps(totals, a4, a5);
    const a6 = executeNativeObservations(a5.circuit);
    const a7 = realizeNativeObservations(a6.circuit, { knowledgeStore: store });
    for (const [key, count] of [
      ['goals', a2.roots.length], ['refined', a4.refinements.filter(wire => attrFirst(wire, 'status') === 'refined').length],
      ['invocations', a5.invocations.length], ['results', a6.results.length], ['sentences', a7.sentences.length],
    ]) totals[key] = (totals[key] ?? 0) + count;
    totals.withResult = (totals.withResult ?? 0) + Number(a6.results.length > 0);
    totals.withReply = (totals.withReply ?? 0) + Number(Boolean(a7.text.trim()));
    totals.withoutGoal = (totals.withoutGoal ?? 0) + Number(a2.roots.length === 0);
    totals.replyCharacters = (totals.replyCharacters ?? 0) + a7.text.length;
    totals.uniqueReplies = (totals.uniqueReplies ?? 0) + Number(!seenReplies[group].has(a7.text));
    seenReplies[group].add(a7.text);
    const resultIds = new Set(a6.results.map(wire => wire.id));
    const grounded = a7.sentences.filter(wire => resultIds.has(attrFirst(wire, 'source')));
    totals.groundedSentences = (totals.groundedSentences ?? 0) + grounded.length;
    totals.withGroundedSentence = (totals.withGroundedSentence ?? 0) + Number(grounded.length > 0);
    const kinds = totals.sentenceKinds ??= {};
    for (const sentence of a7.sentences) {
      const template = a7.circuit.get(attrFirst(sentence, 'template'));
      const kind = attrFirst(template, 'kind');
      kinds[kind] = (kinds[kind] ?? 0) + 1;
    }
    assert.deepEqual(a7.circuit.wires.slice(0, a6.circuit.wires.length), a6.circuit.wires);
  } catch (error) {
    report.errors.push({ group, id, message: error.message });
  }
}

try {
  const { conversations, provenance: natural } = loadNativeDialogues();
  for (const { key, rows } of conversations) {
    const earlier = [];
    for (const [index, { parse }] of rows.entries()) {
      const position = index + 1;
      const syntax = parseSop(parse.sop ?? '');
      run('natural', key + '/' + position, syntax, position, 'user', earlier.slice(-window));
      earlier.push({ id: key + '/prior.' + position, position, speaker: 'user', syntax });
    }
  }
  const { fixtures, source: official } = officialNativeCases();
  for (const { pool, item } of fixtures) {
    const { position, syntax, speaker } = item.current;
    run('official', pool + '/' + item.id, syntax, position, speaker, item.prior.slice(-window).map(frame => ({ ...frame, id: pool + '/' + item.id + '/m' + frame.position })));
  }
  if (inventory) {
    assert.equal(report.natural.turns, 1358);
    assert.equal(report.official.turns, 480);
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(sqlite)) hash.update(chunk);
    report.source = { natural, official, sqliteSha256: hash.digest('hex'), contextFrames: window };
  }
} finally {
  store.close();
}

console.log(JSON.stringify(report, null, 2));
if (report.errors.length) process.exitCode = 1;
