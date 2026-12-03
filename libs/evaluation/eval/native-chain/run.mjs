import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { attrFirst, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { loadNativeDialogues } from '../../../semantics/eval/natural-dialogues/native-inputs.mjs';
import { projectNativeSemanticTurn } from '../../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../../planning/src/index.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { executeNativeObservations } from '../../../execution/src/index.mjs';
import { realizeNativeObservations } from '../../../realization/src/index.mjs';

const store = openKnowledgeStore({ path: new URL('../../../../knowledge/data/browser.sqlite', import.meta.url) });
const [windowPolicy] = parseSop(readFileSync(new URL('../../../../knowledge/preferences/defaults/semantic-context-window.sop', import.meta.url), 'utf8'));
const window = Number(attrFirst(windowPolicy, 'frames'));
const report = { natural: {}, official: {}, errors: [] };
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
  const { conversations } = loadNativeDialogues();
  for (const { key, rows } of conversations) {
    const earlier = [];
    for (const [index, { parse }] of rows.entries()) {
      const position = index + 1;
      const syntax = parseSop(parse.sop ?? '');
      run('natural', key + '/' + position, syntax, position, 'user', earlier.slice(-window));
      earlier.push({ id: key + '/prior.' + position, position, speaker: 'user', syntax });
    }
  }
  for (const { pool, item } of officialNativeCases().fixtures) {
    const { position, syntax, speaker } = item.current;
    run('official', pool + '/' + item.id, syntax, position, speaker, item.prior.slice(-window).map(frame => ({ ...frame, id: pool + '/' + item.id + '/m' + frame.position })));
  }
} finally {
  store.close();
}

console.log(JSON.stringify(report, null, 2));
if (report.errors.length) process.exitCode = 1;
