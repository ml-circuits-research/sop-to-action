import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { openConversationHistory } from '../../../memory/src/history.mjs';
import { projectNativeRelationEvidence } from '../../src/native-relation-evidence.mjs';
import { createNativeSemanticSession } from '../../src/native-session.mjs';

const database = new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);
const knowledge = new URL('../../../../knowledge/', import.meta.url);
const readWorld = path => parseSop(readFileSync(new URL(path, knowledge), 'utf8'));
const relationHeads = new Set(readWorld('stages/relation-evidence/lexicon.sop').map(wire => field(wire, 'head').toLowerCase()));
const possessiveDependents = new Set(readWorld('preferences/defaults/semantic-reference.sop')
  .filter(wire => wire.type === 'sem.reference_form' && field(wire, 'field') === 'dependent' && field(wire, 'role') === 'possessor')
  .flatMap(wire => attrValues(wire, 'token').map(token => token.toLowerCase())));



function counters() {
  return {
    conversations: 0, turns: 0, rootPreservingTurns: 0, replayedTurns: 0,
    turnsWithScope: 0, scopes: 0, directRequests: 0, historicalRequests: 0, verifiedEdges: 0,
    assessments: { supported: 0, tied: 0, open: 0 },
    receiptReasons: {}, openScopeReasons: {},
  };
}

function bump(counts, value) {
  counts[value] = (counts[value] ?? 0) + 1;
}

function denominator() {
  return { turnsWithLexemeHead: 0, turnsWithDirectlyOwnedLexemeHead: 0, lexemeHeads: 0, directlyOwnedLexemeHeads: 0,
    ownership: {}, directlyOwnedShapes: {}, otherShapes: {}, directMissReasons: {} };
}

function measureNativeHeads(count, syntax, result) {
  const nominals = syntax.filter(wire => wire.type === 'syntax.nominal' && relationHeads.has(field(wire, 'head').toLowerCase()));
  if (!nominals.length) return;
  count.turnsWithLexemeHead++;
  count.lexemeHeads += nominals.length;
  const roots = new Set(result.roots.map(goal => field(goal, 'clause')));
  const clauses = syntax.filter(wire => wire.type === 'syntax.clause');
  const relations = syntax.filter(wire => wire.type === 'syntax.relation');
  const scopes = new Set(result.relationScopes.map(scope => field(scope, 'property')));
  let ownsOne = false;
  for (const nominal of nominals) {
    const { id } = nominal;
    const ports = clauses.filter(clause => ['subject', 'complement'].some(slot => attrValues(clause, slot).includes(id)));
    const owned = ports.some(clause => roots.has(clause.id));
    const outgoing = relations.filter(edge => field(edge, 'from') === id);
    const incoming = relations.filter(edge => field(edge, 'to') === id);
    const of = outgoing.filter(edge => attrValues(edge, 'marker').some(marker => marker.toLowerCase() === 'of'));
    const deps = attrValues(nominal, 'dependent');
    const hasPossessiveDependent = deps.some(token => possessiveDependents.has(token.toLowerCase()));
    const hasPossessiveMarker = [...outgoing, ...incoming].some(edge =>
      attrValues(edge, 'marker').some(marker => marker === "'s" || marker === '’s'));
    const coordinated = syntax.some(wire => wire.type === 'syntax.coordination' && attrValues(wire, 'conjunct').includes(id));
    const shapes = owned ? count.directlyOwnedShapes : count.otherShapes;
    if (of.length) bump(shapes, 'outgoing_of');
    if (outgoing.some(edge => !of.includes(edge))) bump(shapes, 'outgoing_other_or_unmarked');
    if (incoming.length) bump(shapes, 'incoming_relation');
    if (hasPossessiveDependent) bump(shapes, 'declared_possessive_dependent');
    if (hasPossessiveMarker) bump(shapes, 'possessive_marker_edge');
    if (coordinated) bump(shapes, 'coordination_member');
    if (!outgoing.length && !incoming.length) bump(shapes, 'no_relation');

    if (owned) {
      ownsOne = true;
      count.directlyOwnedLexemeHeads++;
      bump(count.ownership, 'direct_goal_port');
      if (!scopes.has(id)) {
        if (hasPossessiveDependent) bump(count.directMissReasons, 'declared_possessive_dependent');
        else if (hasPossessiveMarker) bump(count.directMissReasons, 'possessive_marker_edge');
        else if (of.length) bump(count.directMissReasons, 'outgoing_of_shape_gate');
        else bump(count.directMissReasons, 'no_outgoing_of');
      }
    } else if (!roots.size) bump(count.ownership, 'no_goal_on_turn');
    else if (ports.length) bump(count.ownership, 'port_of_non_goal_clause');
    else if (coordinated) bump(count.ownership, 'coordination_member_without_direct_port');
    else if (incoming.some(edge => roots.has(field(edge, 'from')))) bump(count.ownership, 'relation_target_of_goal_clause');
    else bump(count.ownership, 'other_position_with_goal');
  }
  if (ownsOne) count.turnsWithDirectlyOwnedLexemeHead++;
}

function audit(result, earlier, store, input) {
  const requested = new Map(result.relationRequests.map(request => [request.id, request]));
  const receipts = new Map(result.relationReceipts.map(receipt => [field(receipt, 'request'), receipt]));
  assert.equal(receipts.size, result.relationReceipts.length);
  assert.equal(receipts.size, requested.size);
  const scopes = new Map(result.relationScopes.map(scope => [scope.id, scope]));
  const assessments = new Map(result.relationAssessments.map(assessment => [field(assessment, 'scope'), assessment]));
  assert.equal(assessments.size, result.relationAssessments.length);
  assert.equal(assessments.size, scopes.size);
  const priorFrames = result.session.positionsRead.map(position => {
    assert.ok(position > 0 && position < result.session.position);
    return earlier[position - 1];
  });
  const prior = new Map(priorFrames.map(frame => [frame.id, frame]));
  const current = new Map(input.map(wire => [wire.id, wire]));
  const subjects = new Map(result.relationScopes.map(scope => [scope.id, new Set()]));
  const used = new Set();
  const joins = new Set();

  for (const scope of scopes.values()) {
    const goal = result.roots.find(wire => wire.id === field(scope, 'goal'));
    assert.ok(goal);
    const { clause, property, owner, relation, slot } = Object.fromEntries(
      ['clause', 'property', 'owner', 'relation', 'slot'].map(key => [key, field(scope, key)]));
    assert.equal(field(goal, 'clause'), clause);
    assert.ok(attrValues(current.get(clause), slot).includes(property));
    assert.equal(current.get(property)?.type, 'syntax.nominal');
    assert.equal(current.get(owner)?.type, 'syntax.nominal');
    assert.equal(field(current.get(relation), 'from'), property);
    assert.equal(field(current.get(relation), 'to'), owner);
    assert.equal(field(current.get(relation), 'marker').toLowerCase(), 'of');
    const lexeme = result.circuit.get(field(scope, 'lexeme'));
    assert.equal(field(lexeme, 'head').toLowerCase(), field(current.get(property), 'head').toLowerCase());
    const slice = result.goalCircuits.find(circuit => circuit.get(goal.id));
    assert.ok(slice.get(scope.id));
    assert.ok(slice.get(assessments.get(scope.id).id));
  }

  for (const request of requested.values()) {
    const scope = scopes.get(field(request, 'scope'));
    assert.ok(scope);
    const nominal = result.circuit.get(field(request, 'nominal'));
    assert.equal(field(request, 'label'), field(nominal, 'head'));
    if (field(request, 'origin') === 'history') {
      const option = result.participantOptions.find(wire => wire.id === field(request, 'option'));
      const site = result.participantSites.find(wire => wire.id === field(option, 'site'));
      assert.equal(field(site, 'slot'), 'property_owner');
      assert.equal(field(site, 'nominal'), field(scope, 'owner'));
      assert.equal(field(site, 'relation'), field(scope, 'relation'));
      assert.equal(field(site, 'goal'), field(scope, 'goal'));
      assert.equal(field(option, 'source'), 'history');
      assert.equal(field(option, 'nominal'), nominal.id);
      const frame = result.circuit.get(field(option, 'frame'));
      const supplied = prior.get(field(frame, 'key'));
      assert.ok(supplied);
      assert.equal(field(frame, 'position'), String(supplied.position));
      assert.equal(field(frame, 'speaker'), 'user');
      const addresses = attrValues(frame, 'syntax');
      const nativeNominal = supplied.syntax[addresses.indexOf(nominal.id)];
      const nativeClause = supplied.syntax[addresses.indexOf(field(option, 'clause'))];
      assert.deepEqual(nominal.attrs, nativeNominal.attrs);
      assert.ok(attrValues(nativeClause, field(option, 'slot')).includes(nativeNominal.id));
    } else {
      assert.equal(field(request, 'origin'), 'explicit');
      assert.equal(nominal.id, field(scope, 'owner'));
      assert.ok(current.has(nominal.id));
    }

    const receipt = receipts.get(request.id);
    const edgeIds = attrValues(receipt, 'edge');
    assert.equal(field(receipt, 'status') === 'supported', edgeIds.length > 0);
    for (const id of edgeIds) {
      const edge = result.circuit.get(id);
      const lexeme = result.circuit.get(field(scope, 'lexeme'));
      assert.equal(edge?.type, 'kb.edge');
      assert.equal(field(edge, 'subject'), field(receipt, 'subject'));
      assert.ok(field(edge, 'subject').startsWith(field(lexeme, 'namespace')));
      assert.equal(field(edge, 'predicate'), field(lexeme, 'predicate'));
      assert.equal(field(edge, 'source'), field(lexeme, 'source'));
      assert.ok(field(edge, 'source_id'));
      assert.ok(result.goalCircuits.find(circuit => circuit.get(field(scope, 'goal'))).get(edge.id));
      subjects.get(scope.id).add(field(edge, 'subject'));
      used.add(id);
      joins.add(request.id + '\0' + id);
    }
  }
  assert.equal(used.size, result.circuit.byType('kb.edge').length);
  for (const evidence of result.relationEvidence) {
    const request = field(evidence, 'request');
    assert.equal(field(evidence, 'receipt'), receipts.get(request).id);
    assert.ok(joins.delete(request + '\0' + field(evidence, 'edge')));
  }
  assert.equal(joins.size, 0);
  for (const [scope, options] of subjects) {
    assert.equal(field(assessments.get(scope), 'status'), options.size > 1 ? 'tied' : options.size ? 'supported' : 'open');
  }
  const replay = projectNativeRelationEvidence(result.circuit.wires, { knowledgeStore: store, priorFrames });
  assert.deepEqual(replay.circuit.wires, result.circuit.wires);
  return { scopes, requested, receipts, assessments, edges: used.size };
}

function record(count, audited) {
  const { scopes, requested, receipts, assessments, edges } = audited;
  count.turns++;
  count.rootPreservingTurns++;
  count.replayedTurns++;
  if (scopes.size) count.turnsWithScope++;
  count.scopes += scopes.size;
  count.verifiedEdges += edges;
  const reasons = new Map([...scopes.keys()].map(id => [id, new Set()]));
  for (const request of requested.values()) {
    count[field(request, 'origin') === 'explicit' ? 'directRequests' : 'historicalRequests']++;
    const status = field(receipts.get(request.id), 'status');
    bump(count.receiptReasons, status);
    reasons.get(field(request, 'scope')).add(status);
  }
  for (const [scope, assessment] of assessments) {
    const status = field(assessment, 'status');
    count.assessments[status]++;
    if (status !== 'open') continue;
    const row = reasons.get(scope);
    if (row.size) for (const reason of row) bump(count.openScopeReasons, reason);
    else bump(count.openScopeReasons, 'no_eligible_owner_label');
  }
}

const { conversations, provenance } = loadNativeDialogues();
const [compressed, uncompressed] = provenance.source;
const knowledgeStore = openKnowledgeStore({ path: database });
assert.equal(knowledgeStore.graphAvailable, true);
const noEdges = { graphAvailable: true, resolve: (...args) => knowledgeStore.resolve(...args), neighbors: () => [] };
const histories = [openConversationHistory(), openConversationHistory(), openConversationHistory()];
const armCounts = () => ({ sqlite: counters(), noEdge: counters(), nativeDenominator: denominator() });
const all = armCounts();
const byPool = {};
try {
  for (const { key, pool, rows } of conversations) {
    const turns = rows.map(row => parseSop(row.parse.sop ?? ''));
    const streams = [knowledgeStore, noEdges, undefined].map((store, index) => createNativeSemanticSession({
      history: histories[index], sessionId: key, knowledgeStore: store,
    }));
    const selected = byPool[pool] ??= armCounts();
    for (const buckets of [all, selected]) {
      buckets.sqlite.conversations++;
      buckets.noEdge.conversations++;
    }
    const earlier = [];
    for (const [index, syntax] of turns.entries()) {
      const frame = { position: index + 1, speaker: 'user', syntax };
      const [enriched, control, ordinary] = streams.map(stream => stream.turn(frame));
      assert.deepEqual(enriched.roots, control.roots);
      assert.deepEqual(enriched.roots, ordinary.roots);
      assert.deepEqual(enriched.outcome, control.outcome);
      assert.deepEqual(enriched.outcome, ordinary.outcome);
      assert.deepEqual(enriched.relationScopes, control.relationScopes);
      assert.deepEqual(enriched.relationRequests, control.relationRequests);
      assert.deepEqual(enriched.participantOptions, control.participantOptions);
      assert.deepEqual(enriched.session, control.session);
      assert.equal(control.relationEvidence.length, 0);
      assert.ok(control.relationAssessments.every(wire => field(wire, 'status') === 'open'));
      const full = audit(enriched, earlier, knowledgeStore, syntax);
      const empty = audit(control, earlier, noEdges, syntax);
      for (const [request, receipt] of full.receipts) {
        if (field(receipt, 'status') === 'supported') {
          assert.equal(field(empty.receipts.get(request), 'status'), 'no_edge');
        }
      }
      for (const buckets of [all, selected]) {
        record(buckets.sqlite, full);
        record(buckets.noEdge, empty);
        measureNativeHeads(buckets.nativeDenominator, syntax, enriched);
      }
      earlier.push({ id: enriched.session.frame, ...frame });
    }
  }
} finally {
  knowledgeStore.close();
  for (const history of histories) history.close();
}

const storeDigest = createHash('sha256');
for await (const bytes of createReadStream(database)) storeDigest.update(bytes);
console.log(JSON.stringify({
  corpus: 'frozen natural dialogue syntax',
  context: 'earlier native user readings only',
  inputs: { nativePack: provenance.sha256, compressed, uncompressed, browserSqlite: storeDigest.digest('hex') },
  controls: ['same aliases with no graph edges', 'ordinary native session without a knowledge store'],
  all, byPool,
}, null, 2));
