import assert from 'node:assert/strict';
import { createReadStream, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { loadNativeDialogues } from '../../../semantics/eval/natural-dialogues/native-inputs.mjs';
import { projectNativeSemanticTurn } from '../../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../../planning/src/index.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { executeNativeObservations } from '../../../execution/src/index.mjs';
import { realizeNativeObservations } from '../../src/index.mjs';

const { values } = parseArgs({ options: { 'sqlite-path': { type: 'string' } } });
const root = new URL('../../../../', import.meta.url);
const sqlite = values['sqlite-path'] ?? new URL('knowledge/data/browser.sqlite', root);
const sqliteHash = createHash('sha256');
for await (const chunk of createReadStream(sqlite)) sqliteHash.update(chunk);
const sqliteSha256 = sqliteHash.digest('hex');
assert.equal(sqliteSha256, 'a0b650c51936a0e3179e8c52b3ccff51da7b8b55e6c01405d6906e73db38742d');
const store = openKnowledgeStore({ path: sqlite });
const contextSource = readFileSync(new URL('knowledge/preferences/defaults/semantic-context-window.sop', root));
const [windowPolicy] = parseSop(contextSource.toString('utf8'));
const window = Number(field(windowPolicy, 'frames'));
const { fixtures, source: official } = officialNativeCases();
const { conversations, provenance: natural } = loadNativeDialogues();
const reference = JSON.parse(readFileSync(new URL('libs/evaluation/eval/native-chain/whole-topic-current.json', root), 'utf8'));
const schemaAndRulePaths = [
  'knowledge/schema/realization/native-observations.sop',
  'knowledge/stages/native-realization/catalog.sop',
  'knowledge/stages/native-realization/rules.sop',
  'knowledge/stages/native-realization/repetition.sop',
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const bump = (map, key, count = 1) => { map[key] = (map[key] ?? 0) + count; };
const tally = () => ({
  turns: 0, sentences: 0, resultSentences: 0, resultTurns: 0, dispositions: 0, receiptSentences: 0,
  dispositionSlots: {}, templates: {}, dispositionReasons: {}, completeBlockerShapes: {},
  genericQuestionDemandShapes: {}, namedActionParameterShapes: {},
  repeatedTurns: 0, repeatedSentenceExcess: 0, repeatedByTemplate: {},
  repeatedWithDifferentBlockers: 0, repeatedExcessWithDifferentBlockers: 0,
  repeatCompositionTurns: 0, repeatCompositionGroups: 0, repeatCompositionMembers: 0,
  repeatCompositionExcessRemoved: 0, recordListTurns: 0, recordListGroups: 0, recordListMembers: 0,
  sameRecordListWithDifferentSource: 0, compositeMemberCounts: {}, compositeMemberArgumentShapes: {},
  capabilityGapTurns: 0, dispositionsBackedByCapabilityGap: 0, capabilityGapShapes: {},
  informationPreparations: 0, enrichedTurns: 0, enrichedSentences: 0, enrichedByDemandKind: {}, enrichedByOwnerType: {},
});
const groups = { official: tally(), natural: tally(), all: tally() };
const replySignatures = { official: new Map(), natural: new Map(), all: new Map() };
const plainReplies = { official: new Set(), natural: new Set() };
const enrichedReplies = { official: new Set(), natural: new Set(), all: new Set() };
const wires = (circuit, wire, key) => attrValues(wire, key).map(id => circuit.get(id));
const setKey = values => [...new Set(values)].sort().join(' + ') || 'none';

function inspect(panel, input, history) {
  const a2 = projectNativeSemanticTurn(input, { knowledgeStore: store, priorFrames: history.slice(Math.max(0, history.length - window)) });
  const a3 = preserveSemanticGoals(a2.circuit);
  const a4 = refinePlanningGoals(a3.circuit);
  const a5 = lowerNativeRefinement(a4.circuit);
  const a6 = executeNativeObservations(a5.circuit);
  const baselineOptions = { knowledgeStore: store, demandCatalog: '' };
  const base = realizeNativeObservations(a6.circuit, baselineOptions);
  const enriched = realizeNativeObservations(a6.circuit, { knowledgeStore: store });
  const compact = base.sentences.length > 1
    ? realizeNativeObservations(a6.circuit, { ...baselineOptions, composeRepeated: true }) : null;
  const circuit = base.circuit;
  assert.deepEqual(circuit.wires.slice(0, a6.circuit.wires.length), a6.circuit.wires);
  assert.deepEqual(enriched.circuit.wires.slice(0, a6.circuit.wires.length), a6.circuit.wires);
  assert.equal(enriched.status, base.status);
  if (compact) assert.deepEqual(compact.sentences, base.sentences);
  const enrichedBySource = new Map(enriched.sentences.map(sentence => [field(sentence, 'source'), sentence]));
  assert.equal(enrichedBySource.size, base.sentences.length);
  const additions = [];
  for (const original of base.sentences) {
    const rendered = enrichedBySource.get(field(original, 'source'));
    assert.ok(rendered);
    assert.equal(field(rendered, 'obligation'), field(original, 'obligation'));
    assert.deepEqual(attrValues(rendered, 'blocker'), attrValues(original, 'blocker'));
    if (field(rendered, 'template') !== 'native_cnl.question_demand') {
      assert.equal(field(rendered, 'template'), field(original, 'template'));
      assert.equal(field(rendered, 'text'), field(original, 'text'));
      continue;
    }
    assert.equal(field(original, 'template'), 'native_cnl.question');
    const source = circuit.get(field(original, 'source'));
    const obligation = circuit.get(field(original, 'obligation'));
    const [slot] = wires(enriched.circuit, rendered, 'slot');
    const demand = circuit.get(field(slot, 'demand'));
    const owner = circuit.get(field(slot, 'owner'));
    const preparation = circuit.get(field(slot, 'preparation'));
    assert.equal(field(source, 'status'), 'pending');
    assert.equal(field(slot, 'scope'), 'matrix');
    assert.equal(field(demand, 'scope'), 'matrix');
    assert.equal(field(demand, 'goal'), field(obligation, 'goal'));
    assert.equal(field(demand, 'clause'), field(obligation, 'clause'));
    assert.equal(field(demand, 'owner'), owner.id);
    assert.equal(field(preparation, 'obligation'), obligation.id);
    assert.equal(field(preparation, 'demand'), demand.id);
    assert.equal(field(preparation, 'owner'), owner.id);
    additions.push({ kind: field(demand, 'kind'), ownerType: owner.type });
  }
  const refinements = new Map(a4.refinements.map(wire => [field(wire, 'obligation'), wire]));
  const gaps = new Map(a4.capabilityGaps.map(wire => [field(wire, 'obligation'), wire]));
  const rows = base.sentences.map(sentence => {
    const source = circuit.get(field(sentence, 'source'));
    const template = circuit.get(field(sentence, 'template'));
    const obligation = circuit.get(field(sentence, 'obligation'));
    const slots = wires(circuit, sentence, 'slot');
    const bindings = slots.map(slot => [field(slot, 'name'), field(slot, 'value')]).sort();
    const blockers = setKey(wires(circuit, sentence, 'blocker').map(wire => field(wire, 'reason')));
    return { source, template, obligation, slots, blockers, bindings,
      signature: JSON.stringify([template.id, field(sentence, 'section'), bindings]) };
  });
  const bySignature = Map.groupBy(rows, row => row.signature);
  const repeated = [...bySignature.values()].filter(cluster => cluster.length > 1);
  const recordLists = [...Map.groupBy(rows.filter(row => row.source.type === 'exec.observed_record_value'), row => JSON.stringify([
    row.obligation.id, field(row.source, 'label'), field(row.source, 'relation'),
  ])).values()].filter(cluster => cluster.length > 1);
  const replySignature = JSON.stringify(rows.map(row => row.signature).sort());
  plainReplies[panel].add(base.text);

  for (const key of [panel, 'all']) {
    const counts = groups[key];
    const frequencies = replySignatures[key];
    frequencies.set(replySignature, (frequencies.get(replySignature) ?? 0) + 1);
    counts.turns++;
    counts.informationPreparations += a4.informationPreparations.length;
    enrichedReplies[key].add(enriched.text);
    counts.enrichedTurns += Number(additions.length > 0);
    counts.enrichedSentences += additions.length;
    for (const addition of additions) {
      bump(counts.enrichedByDemandKind, addition.kind);
      bump(counts.enrichedByOwnerType, addition.ownerType);
    }
    counts.sentences += rows.length;
    counts.resultSentences += a6.results.length;
    counts.resultTurns += Number(a6.results.length > 0);
    counts.capabilityGapTurns += Number(gaps.size > 0);
    counts.repeatedTurns += Number(repeated.length > 0);
    counts.recordListTurns += Number(recordLists.length > 0);
    counts.recordListGroups += recordLists.length;
    for (const cluster of recordLists) {
      counts.recordListMembers += cluster.length;
      counts.sameRecordListWithDifferentSource += Number(new Set(cluster.map(row => field(row.source, 'source'))).size > 1);
    }
    if (compact?.groups.length) {
      counts.repeatCompositionTurns++;
      counts.repeatCompositionGroups += compact.groups.length;
      const members = compact.groups.reduce((total, wire) => total + attrValues(wire, 'member').length, 0);
      counts.repeatCompositionMembers += members;
      counts.repeatCompositionExcessRemoved += members - compact.groups.length;
    }
    for (const cluster of repeated) {
      counts.repeatedSentenceExcess += cluster.length - 1;
      if (new Set(cluster.map(row => row.blockers)).size > 1) {
        counts.repeatedWithDifferentBlockers++;
        counts.repeatedExcessWithDifferentBlockers += cluster.length - 1;
      }
      bump(counts.repeatedByTemplate, cluster[0].template.id, cluster.length - 1);
    }

    for (const { source, template, obligation, slots, blockers } of rows) {
      bump(counts.templates, template.id);
      if (source.type === 'exec.observation_execution_receipt') counts.receiptSentences++;
      if (source.type !== 'exec.observation_execution_disposition') continue;
      counts.dispositions++;
      bump(counts.dispositionSlots, setKey(slots.map(wire => field(wire, 'name'))));
      bump(counts.dispositionReasons, field(source, 'reason') ?? field(source, 'status'));
      bump(counts.completeBlockerShapes, blockers);
      const clause = field(obligation, 'clause');
      const gap = gaps.get(obligation.id);
      if (gap) {
        counts.dispositionsBackedByCapabilityGap++;
        const parameters = wires(circuit, gap, 'parameter');
        bump(counts.capabilityGapShapes, setKey(parameters.map(wire => wire.type)));
      }
      if (template.id === 'native_cnl.question') {
        const matrix = wires(circuit, obligation, 'information_demand')
          .filter(wire => field(wire, 'clause') === clause && field(wire, 'scope') === 'matrix');
        const shape = matrix.length === 1 ? 'unique:' + field(matrix[0], 'kind') : matrix.length ? 'multiple' : 'none';
        bump(counts.genericQuestionDemandShapes, shape);
      }
      if (template.id === 'native_cnl.action_named') {
        const events = wires(circuit, obligation, 'event_frame').filter(wire => field(wire, 'clause') === clause);
        const supported = wires(circuit, obligation, 'event_role').filter(wire =>
          field(wire, 'status') === 'supported' && events.some(frame => frame.id === field(wire, 'event')))
          .flatMap(wire => wires(circuit, wire, 'port')).filter(wire => field(wire, 'attachment') === 'direct');
        const nominals = new Set(supported.map(wire => field(wire, 'nominal')));
        const open = wires(circuit, obligation, 'participant_site').some(wire => nominals.has(field(wire, 'nominal')));
        bump(counts.namedActionParameterShapes, open ? 'open-reference' : nominals.size === 1 ? 'unique-direct'
          : nominals.size ? 'multiple-direct' : 'no-direct');
      }
      const members = wires(circuit, refinements.get(obligation.id), 'provisional_subgoal');
      if (members.length) {
        bump(counts.compositeMemberCounts, String(members.length));
        bump(counts.compositeMemberArgumentShapes, setKey(members.flatMap(wire => [
          ...attrValues(wire, 'nominal_qualifier').map(() => 'nominal_qualifier'),
          ...attrValues(wire, 'owned_constraint').map(() => 'owned_constraint'),
        ])));
      }
    }
  }
}

try {
  for (const { key, rows } of conversations) {
    const history = [];
    for (const [index, { parse }] of rows.entries()) {
      const position = index + 1;
      const syntax = parseSop(parse.sop ?? '');
      inspect('natural', [...syntax, { id: 'current.natural.' + (groups.natural.turns + 1), type: 'dialogue.current',
        attrs: { position: [String(position)], speaker: ['user'] } }], history);
      history.push({ id: key + '/prior.' + position, position, speaker: 'user', syntax });
    }
  }
  for (const { pool, item } of fixtures) {
    const { syntax, position, speaker } = item.current;
    inspect('official', [...syntax, { id: 'current.official.' + (groups.official.turns + 1), type: 'dialogue.current',
      attrs: { position: [String(position)], speaker: [speaker] } }],
    item.prior.map(frame => ({ ...frame, id: pool + '/' + item.id + '/m' + frame.position })));
  }
} finally {
  store.close();
}

for (const [key, counts] of Object.entries(groups)) {
  const signatures = [...replySignatures[key].values()].sort((a, b) => b - a);
  counts.replyShapes = signatures.length;
  counts.mostCommonReplyShapeTurns = signatures[0];
  counts.topThreeReplyShapeTurns = signatures.slice(0, 3).reduce((sum, count) => sum + count, 0);
  counts.enrichedExactReplyStrings = enrichedReplies[key].size;
  if (key === 'all') continue;
  const expected = reference[key];
  const corresponding = {
    turns: counts.turns, sentences: counts.sentences, groundedSentences: counts.resultSentences,
    withResult: counts.resultTurns, uniqueReplies: plainReplies[key].size,
  };
  for (const [metric, value] of Object.entries(corresponding)) assert.equal(value, expected[metric], key + ' ' + metric);
  counts.exactReplyStrings = corresponding.uniqueReplies;
}
console.log(JSON.stringify({
  source: { sqliteSha256, contextFrames: window, contextPolicySha256: digest(contextSource), official, natural,
    realizationWorldSha256: Object.fromEntries(schemaAndRulePaths.map(path => [path, digest(readFileSync(new URL(path, root)))])) },
  panels: groups,
}, null, 2));
