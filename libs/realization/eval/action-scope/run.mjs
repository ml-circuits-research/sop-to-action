import assert from 'node:assert/strict';
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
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

const { values } = parseArgs({ options: {
  'sqlite-path': { type: 'string' }, 'review-packet': { type: 'string' }, 'exclude-review-packet': { type: 'string' },
} });
const root = new URL('../../../../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const sqlite = values['sqlite-path'] ?? new URL('knowledge/data/browser.sqlite', root);
const hash = createHash('sha256');
for await (const chunk of createReadStream(sqlite)) hash.update(chunk);
const sqliteSha256 = hash.digest('hex');
assert.equal(sqliteSha256, 'e6863f127a44797858b098ceaa2a36a87bb62d4a7bc1488fbc5b16e9e628c4ff');
const store = openKnowledgeStore({ path: sqlite });
const windowSource = read('knowledge/preferences/defaults/semantic-context-window.sop');
const [windowPolicy] = parseSop(windowSource.toString('utf8'));
const window = Number(field(windowPolicy, 'frames'));
const { fixtures, source: official } = officialNativeCases();
const { conversations, provenance: natural } = loadNativeDialogues();
const reference = JSON.parse(read('libs/realization/eval/next-composition-audit/receipt.json')).panels;
const participantCatalog = parseSop(read('knowledge/stages/participant-options/catalog.sop').toString('utf8'));
const excludedHeads = new Set(participantCatalog.filter(wire =>
  ['sem.participant_reference_form', 'sem.participant_excluded_heads'].includes(wire.type))
  .flatMap(wire => attrValues(wire, 'head')));
const realizationCatalog = parseSop(read('knowledge/stages/native-realization/catalog.sop').toString('utf8'));
const connectorsByRole = new Map(realizationCatalog.filter(wire => wire.type === 'cnl.native_action_role_connector')
  .map(wire => [field(wire, 'role'), field(wire, 'connector')]));
const tally = () => ({
  turns: 0, sentences: 0, resultSentences: 0, namedBefore: 0, namedAfter: 0,
  changedTurns: 0, scoped: 0, role: {}, portKind: {}, fallback: {},
  contextualTurns: 0, contextualSentences: 0, contextByPrimaryReason: {}, contextByRole: {},
});
const panels = { all: tally(), official: tally(), natural: tally() };
const ablatedReplies = { all: new Set(), official: new Set(), natural: new Set() };
const installedReplies = { all: new Set(), official: new Set(), natural: new Set() };
const reviewRows = [];
const bump = (histogram, key) => { histogram[key] = (histogram[key] ?? 0) + 1; };
const refs = (graph, wire, key) => attrValues(wire, key).map(id => graph.get(id));

function fallbackShape(graph, obligation) {
  const events = refs(graph, obligation, 'event_frame');
  if (!events.length) return 'no_event';
  if (events.length > 1) return 'multiple_events';
  if (field(events[0], 'polarity') !== 'unmarked') return 'explicit_negation';
  if (attrValues(obligation, 'owned_constraint').length) return 'owned_constraint';
  const roles = refs(graph, obligation, 'event_role');
  if (roles.some(role => field(role, 'status') === 'alternatives')) return 'alternative_ports';
  const bound = roles.filter(role => field(role, 'status') === 'supported');
  if (bound.length !== 1) return bound.length ? 'multiple_supported_ports' : 'no_supported_port';
  const [port] = refs(graph, bound[0], 'port');
  const owner = graph.get(field(port, 'nominal'));
  if (refs(graph, obligation, 'participant_site').some(site => field(site, 'nominal') === owner.id)) return 'participant_site';
  if (excludedHeads.has(field(owner, 'head').toLowerCase())) return 'excluded_head';
  if (!connectorsByRole.has(field(bound[0], 'role'))) return 'missing_connector';
  return 'other_guard';
}

function run(panel, caseId, syntax, position, speaker, history) {
  const addresses = new Set(syntax.map(wire => wire.id));
  let id = 'current.' + panel + '.' + (panels[panel].turns + 1);
  while (addresses.has(id)) id += '.next';
  const input = [...syntax, { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } }];
  const priorFrames = history.slice(Math.max(0, history.length - window));
  const a2 = projectNativeSemanticTurn(input, { knowledgeStore: store, priorFrames });
  const a3 = preserveSemanticGoals(a2.circuit);
  const a4 = refinePlanningGoals(a3.circuit);
  const a5 = lowerNativeRefinement(a4.circuit);
  const a6 = executeNativeObservations(a5.circuit);
  const before = realizeNativeObservations(a6.circuit, { knowledgeStore: store, actionRoleCatalog: '' });
  const after = realizeNativeObservations(a6.circuit, { knowledgeStore: store });
  for (const result of [before, after]) assert.deepEqual(result.circuit.wires.slice(0, a6.circuit.wires.length), a6.circuit.wires);
  assert.equal(after.status, before.status);
  const original = new Map(before.sentences.map(wire => [field(wire, 'source'), wire]));
  const reviewEvidence = [];
  assert.equal(after.sentences.length, original.size);
  for (const key of ['all', panel]) {
    panels[key].turns++;
    panels[key].sentences += before.sentences.length;
    panels[key].resultSentences += a6.results.length;
    panels[key].changedTurns += Number(after.text !== before.text);
    panels[key].contextualTurns += Number(after.sentences.some(wire => attrValues(wire, 'context_slot').length));
    ablatedReplies[key].add(before.text);
    installedReplies[key].add(after.text);
  }
  for (const sentence of after.sentences) {
    const source = field(sentence, 'source');
    const base = original.get(source);
    assert.ok(base);
    assert.equal(field(sentence, 'obligation'), field(base, 'obligation'));
    assert.deepEqual(attrValues(sentence, 'blocker'), attrValues(base, 'blocker'));
    const template = field(sentence, 'template');
    if (template !== 'native_cnl.action_scope') {
      assert.equal(template, field(base, 'template'));
      assert.equal(field(sentence, 'text'), field(base, 'text'));
    }
    const graph = after.circuit;
    const named = field(base, 'template') === 'native_cnl.action_named';
    const enriched = template === 'native_cnl.action_scope';
    const obligation = graph.get(field(base, 'obligation'));
    const context = refs(graph, sentence, 'context_slot');
    if (named) for (const key of ['all', panel]) {
      panels[key].namedBefore++;
      if (!enriched) {
        panels[key].namedAfter++;
        bump(panels[key].fallback, fallbackShape(graph, obligation));
      }
    }
    if (!enriched && !context.length) continue;
    if (enriched) assert.ok(named);
    const slots = enriched ? refs(graph, sentence, 'slot') : context;
    const [scope] = slots.filter(wire => field(wire, 'name') === 'action_nominal');
    const [connector] = slots.filter(wire => field(wire, 'name') === 'connector');
    const role = graph.get(field(scope, 'role'));
    const port = graph.get(field(scope, 'port'));
    const owner = graph.get(field(scope, 'owner'));
    const event = graph.get(field(scope, 'event'));
    const disposition = graph.get(source);
    assert.equal(field(disposition, 'status'), 'pending');
    if (enriched) assert.equal(field(disposition, 'reason'), 'method_missing');
    assert.equal(field(event, 'goal'), field(obligation, 'goal'));
    assert.equal(field(event, 'clause'), field(obligation, 'clause'));
    assert.equal(field(role, 'status'), 'supported');
    assert.equal(field(role, 'event'), event.id);
    assert.equal(field(role, 'port'), port.id);
    assert.equal(field(port, 'attachment'), 'direct');
    assert.equal(field(port, 'nominal'), owner.id);
    assert.equal(field(scope, 'value'), field(owner, 'head'));
    assert.equal(field(connector, 'role'), role.id);
    assert.equal(field(connector, 'value'), connectorsByRole.get(field(role, 'role')));
    assert.ok(!attrValues(obligation, 'owned_constraint').length);
    if (values['review-packet'] && enriched) {
      reviewEvidence.push({ source, obligation: obligation.id, event: event.id, clause: field(event, 'clause'),
        predicate: field(event, 'predicate'), role: role.id, roleKind: field(role, 'role'), roleStatus: field(role, 'status'),
        port: port.id, portKind: field(port, 'kind'), nominal: owner.id, head: field(owner, 'head'),
        status: field(disposition, 'status'), reason: field(disposition, 'reason'), blockers: attrValues(sentence, 'blocker') });
    }
    for (const key of ['all', panel]) {
      if (enriched) {
        panels[key].scoped++;
        bump(panels[key].role, field(role, 'role'));
        bump(panels[key].portKind, field(port, 'kind'));
      } else {
        panels[key].contextualSentences++;
        bump(panels[key].contextByPrimaryReason, field(disposition, 'reason'));
        bump(panels[key].contextByRole, field(role, 'role'));
      }
    }
  }
  if (reviewEvidence.length) reviewRows.push({ panel, caseId, before: before.text, after: after.text,
    evidence: reviewEvidence, sentenceCount: after.sentences.length,
    groundedSentenceCount: a6.results.length });
}

try {
  for (const { key, rows } of conversations) {
    const history = [];
    for (const [index, { parse }] of rows.entries()) {
      const position = index + 1;
      const syntax = parseSop(parse.sop ?? '');
      run('natural', key + '/m' + position, syntax, position, 'user', history);
      history.push({ id: key + '/prior.' + position, position, speaker: 'user', syntax });
    }
  }
  for (const { pool, item } of fixtures) {
    const { syntax, position, speaker } = item.current;
    run('official', pool + '/' + item.id, syntax, position, speaker, item.prior.map(frame => ({ ...frame, id: pool + '/' + item.id + '/m' + frame.position })));
  }
} finally {
  store.close();
}
for (const [key, counts] of Object.entries(panels)) {
  counts.ablatedReplyStrings = ablatedReplies[key].size;
  counts.installedReplyStrings = installedReplies[key].size;
  assert.equal(counts.namedBefore, counts.scoped + counts.namedAfter);
  assert.equal(counts.turns, reference[key].turns);
  assert.equal(counts.sentences, reference[key].sentences);
  assert.equal(counts.resultSentences, reference[key].resultSentences);
  assert.equal(counts.ablatedReplyStrings, reference[key].enrichedExactReplyStrings);
}
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
if (values['review-packet']) {
  const excludePath = values['exclude-review-packet'];
  const excludedCases = new Set(excludePath
    ? JSON.parse(readFileSync(excludePath, 'utf8')).items.map(item => item.sourceTurn) : []);
  const sample = [];
  for (const panel of ['official', 'natural']) {
    const pools = Map.groupBy(reviewRows.filter(row => row.panel === panel && !excludedCases.has(row.caseId))
      .sort((a, b) => digest(a.caseId).localeCompare(digest(b.caseId))), row =>
      row.evidence.some(wire => wire.portKind === 'prepositional_object') ? 'prepositional'
        : row.sentenceCount === 1 ? 'single' : 'multiple');
    const buckets = ['prepositional', 'multiple', 'single'].map(key => pools.get(key) ?? []);
    const chosen = [];
    while (chosen.length < 10 && buckets.some(bucket => bucket.length)) {
      for (const bucket of buckets) if (bucket.length && chosen.length < 10) chosen.push(bucket.shift());
    }
    assert.equal(chosen.length, 10);
    sample.push(...chosen);
  }
  sample.sort((a, b) => digest('order:' + a.caseId).localeCompare(digest('order:' + b.caseId)));
  const key = {};
  const items = sample.map((row, index) => {
    const id = 'scope-' + String(index + 1).padStart(2, '0');
    const swap = Number.parseInt(digest('side:' + row.caseId)[0], 16) % 2 === 1;
    key[id] = { baseline: swap ? 'B' : 'A', installed: swap ? 'A' : 'B' };
    return { id, panel: row.panel, sourceTurn: row.caseId, utteranceCount: row.sentenceCount,
      groundedSentenceCount: row.groundedSentenceCount, evidence: row.evidence,
      A: swap ? row.after : row.before, B: swap ? row.before : row.after };
  });
  const path = values['review-packet'];
  writeFileSync(path, JSON.stringify({ source: { sqliteSha256 }, items }, null, 2) + '\n');
  writeFileSync(path + '.key', JSON.stringify(key, null, 2) + '\n');
}
const worldPaths = ['knowledge/schema/realization/native-observations.sop',
  'knowledge/stages/native-realization/catalog.sop', 'knowledge/stages/native-realization/rules.sop',
  'knowledge/stages/participant-options/catalog.sop'];
console.log(JSON.stringify({
  source: { sqliteSha256, contextFrames: window, contextPolicySha256: digest(windowSource), official, natural,
    worldSha256: Object.fromEntries(worldPaths.map(path => [path, digest(read(path))])) },
  panels,
}, null, 2));
