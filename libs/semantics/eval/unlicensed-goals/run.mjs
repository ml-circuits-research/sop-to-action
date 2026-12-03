import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues as values, formatSop } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../../src/interpret-legacy-goals.mjs';
import { loadNaturalDialogues } from '../natural-dialogues/inputs.mjs';
import { measureOpening, openingMeasurement } from './opening-bindings.mjs';
import { reviewEntry, writeOpeningPacket, writePrivatePacket } from './private-packet.mjs';

const modes = process.argv.slice(2);
assert.ok(modes.length <= 2 && new Set(modes).size === modes.length
  && modes.every(mode => ['--private-evidence', '--opening-bindings'].includes(mode)));
const openingReport = modes.includes('--opening-bindings') ? openingMeasurement() : null;
const forms = new Set(['declarative', 'fragment', 'imperative', 'interrogative', 'nonfinite']);
const digest = createHash('sha256');
const [compressed, unpacked] = readFileSync(new URL('../natural-dialogues/inputs.sha256', import.meta.url),
  'utf8').trim().split('\n');
const tally = (target, key) => { target[key] = (target[key] ?? 0) + 1; };
const bucket = () => ({
  conversations: 0, turns: 0, outcomes: {}, clauseForms: {}, clauseFormSets: {}, governance: {},
  clauseShape: {}, sourceAnchors: {}, sourceAnchorTier: {}, evidence: {}, shapeBySourceAnchorTier: {},
  verbEvidenceByShape: {}, followUps: 0,
});
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function observe(graph, outcome, text) {
  const turn = graph.get(field(outcome, 'turn'));
  assert.equal(turn?.type, 'turn.input');
  assert.ok(field(turn, 'text') === text);
  const clauses = graph.byType('syntax.clause');
  const syntax = graph.wires.filter(wire => wire.type.startsWith('syntax.'));
  assert.ok(syntax.length);
  assert.deepEqual(values(outcome, 'syntax').sort(), syntax.map(wire => wire.id).sort());
  assert.deepEqual(values(outcome, 'clause').sort(), clauses.map(wire => wire.id).sort());
  assert.deepEqual(values(outcome, 'goal'), []);
  const ids = new Set(clauses.map(wire => wire.id));
  const byClause = new Map(clauses.map(clause => [clause.id, {
    form: field(clause, 'form'), incoming: false, coordinated: false, verbSpans: [],
  }]));
  assert.ok([...byClause.values()].every(({ form }) => forms.has(form)));
  for (const relation of graph.byType('syntax.relation')) {
    for (const id of values(relation, 'to').filter(id => ids.has(id))) byClause.get(id).incoming = true;
  }
  const coordinations = graph.byType('syntax.coordination');
  for (const coordination of coordinations) {
    for (const id of values(coordination, 'conjunct').filter(id => ids.has(id))) byClause.get(id).coordinated = true;
  }

  const passages = graph.byType('turn.passage').filter(wire => field(wire, 'turn') === turn.id);
  for (const passage of passages) {
    const start = Number(field(passage, 'start'));
    const end = Number(field(passage, 'end'));
    assert.ok(start >= 0 && end > start && end <= text.length);
    assert.ok(text.slice(start, end) === field(passage, 'text'));
  }
  const outerText = text.slice(0, Math.min(text.length, ...passages.map(wire => Number(field(wire, 'start')))));
  const outsidePassage = (start, end) => end <= outerText.length && start < end;
  const cleanOpening = /^[\t ]*$/u;
  for (const span of graph.byType('turn.lexical_span')) {
    const source = graph.get(field(span, 'source'));
    if (!source || !ids.has(source.id) || field(span, 'field') !== 'verb' || field(span, 'turn') !== turn.id) continue;
    const start = Number(field(span, 'start'));
    const end = Number(field(span, 'end'));
    const surface = field(span, 'text');
    assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= text.length);
    assert.ok(text.slice(start, end) === surface);
    if (!outsidePassage(start, end) || !values(source, 'verb').some(verb => verb.toLowerCase() === surface.toLowerCase())) continue;
    byClause.get(source.id).verbSpans.push({ start, end, initial: cleanOpening.test(outerText.slice(0, start)) });
  }

  const descriptors = [...byClause.values()];
  const clauseForms = [...new Set(descriptors.map(entry => entry.form))].sort();
  const graphs = descriptors.filter(entry => entry.incoming || entry.coordinated);
  const open = descriptors.filter(entry => !entry.incoming && !entry.coordinated);
  const direct = descriptors.filter(entry => ['imperative', 'interrogative'].includes(entry.form));
  const anchored = direct.filter(entry => entry.verbSpans.length);
  const directOpen = anchored.filter(entry => !entry.incoming && !entry.coordinated);
  const spellings = {
    politeOpening: /^\s*please\b/iu.test(outerText),
    secondPersonModalOpening: /^\s*(?:can|could|will|would|may|might|shall|should)\s+you\b/iu.test(outerText),
    whOpening: /^\s*(?:what|which|who|whom|whose|where|when|why|how)\b/iu.test(outerText),
    firstPersonDesireOpening: /^\s*i\s+(?:want|need|would\s+like)\b/iu.test(outerText),
    questionMark: outerText.includes('?'),
    initialImperativeVerb: descriptors.some(entry => entry.form === 'imperative' && entry.verbSpans.some(span => span.initial)),
    exactDirectFormVerb: anchored.length > 0,
    exactUnlinkedDirectFormVerb: directOpen.length > 0,
  };
  const openingCue = spellings.politeOpening || spellings.secondPersonModalOpening || spellings.whOpening
    || spellings.firstPersonDesireOpening;
  const sourceAnchorTier = directOpen.length ? 'unlinked_direct_form_verb'
    : anchored.length ? 'linked_direct_form_verb'
      : openingCue ? 'opening_cue'
        : spellings.questionMark ? 'question_mark_only' : 'no_measured_anchor';
  const clauseShape = !clauses.length ? 'no_clauses' : clauses.length === 1
    ? graphs.length ? 'single_linked' : 'single_unlinked'
    : !graphs.length ? 'multiple_unlinked' : open.length ? 'multiple_mixed' : 'multiple_all_linked';
  const verbEvidence = !descriptors.some(entry => entry.verbSpans.length) ? 'no_exact_clause_verb'
    : open.some(entry => entry.verbSpans.length) ? 'exact_on_unlinked_clause' : 'exact_on_linked_clauses_only';
  const decisions = graph.byType('sem.reference_decision').filter(wire => field(wire, 'turn') === turn.id);
  const typedMessages = graph.byType('dialogue.message').filter(wire => field(wire, 'evidence') === 'typed');
  const evidence = {
    verifiedPassage: passages.length > 0,
    anyCoordination: coordinations.length > 0,
    clauseCoordination: descriptors.some(entry => entry.coordinated),
    incomingClauseRelation: descriptors.some(entry => entry.incoming),
    directFormClause: direct.length > 0,
    exactClauseVerb: verbEvidence !== 'no_exact_clause_verb',
    exactUnlinkedClauseVerb: verbEvidence === 'exact_on_unlinked_clause',
    anyEarlierMessage: graph.byType('dialogue.message').length > 0,
    earlierTypedMessage: typedMessages.length > 0,
    earlierTypedTopic: graph.byType('dialogue.history_topic').length > 0,
    currentReferenceDecision: decisions.length > 0,
  };
  return { descriptors, clauseForms, clauseShape, sourceAnchorTier, spellings, evidence, verbEvidence };
}

function record(target, status, observation, index) {
  target.turns++;
  tally(target.outcomes, status);
  if (!observation) return;
  const { descriptors, clauseForms, clauseShape, sourceAnchorTier, spellings, evidence, verbEvidence } = observation;
  for (const form of clauseForms) tally(target.clauseForms, form);
  tally(target.clauseFormSets, clauseForms.join('+') || 'none');
  for (const { form, incoming, coordinated } of descriptors) {
    const governance = incoming ? coordinated ? 'relation_and_coordination' : 'relation_only'
      : coordinated ? 'coordination_only' : 'unlinked';
    tally(target.governance[form] ??= {}, governance);
  }
  tally(target.clauseShape, clauseShape);
  tally(target.sourceAnchorTier, sourceAnchorTier);
  tally(target.shapeBySourceAnchorTier[clauseShape] ??= {}, sourceAnchorTier);
  tally(target.verbEvidenceByShape[clauseShape] ??= {}, verbEvidence);
  for (const [key, value] of Object.entries(spellings)) if (value) tally(target.sourceAnchors, key);
  for (const [key, value] of Object.entries(evidence)) if (value) tally(target.evidence, key);
  if (index) target.followUps++;
}

const { conversations } = await loadNaturalDialogues();
const runtime = createDialogueSemantics({ knowledgeStore: null });
const totals = bucket();
const byPool = {};
const eligible = [];
let ordinal = 0;
try {
  for (const { key, pool, rows } of conversations) {
    const conversation = runtime.createConversation(key);
    const group = byPool[pool] ??= bucket();
    totals.conversations++;
    group.conversations++;
    for (const [index, row] of rows.entries()) {
      ordinal++;
      try {
        const { semantics, message } = conversation.turn(row);
        assert.ok(semantics.status === 'quiescent' && conversation.readCircuit(semantics.id));
        assert.ok(field(message, 'speaker') === 'user' && field(message, 'text') === row.text);
        const result = interpretLegacySemanticGoals(semantics, { strategy: 'evidence-first' });
        assert.ok(equal(result.circuit.wires.slice(0, semantics.wires.length), semantics.wires));
        assert.ok(result.circuit.byType('sem.interpretation_outcome').length === 1);
        assert.ok(result.status === (!semantics.wires.some(wire => wire.type.startsWith('syntax.'))
          ? 'missing_syntax' : result.roots.length ? 'goal_hypotheses' : 'no_licensed_goal'));
        const added = result.circuit.wires.slice(semantics.wires.length);
        assert.ok(added.every(wire => !/^(?:plan|ground\.plan|tool|action|exec)\./u.test(wire.type)));
        digest.update(ordinal + '\0' + formatSop(added) + '\0');
        const observation = result.status === 'no_licensed_goal'
          ? observe(result.circuit, result.outcome, row.text) : null;
        const opening = observation && openingReport
          ? measureOpening(openingReport, result.circuit, result.outcome, semantics.wires, pool) : null;
        if (observation && modes.includes('--private-evidence')) {
          const entry = reviewEntry({ key, index, text: row.text, observation });
          if (entry) eligible.push(opening ? {
            ...entry, lane: opening.kind ?? opening.rejection, clauseCount: observation.descriptors.length,
          } : entry);
        }
        for (const target of [totals, group]) record(target, result.status, observation, index);
      } catch {
        throw new Error('Canonical replay failed structural verification at ordinal ' + ordinal);
      }
    }
  }
} finally {
  runtime.close();
}
assert.equal(totals.conversations, 631);
assert.equal(totals.turns, 1358);
assert.equal(Object.values(totals.clauseShape).reduce((sum, count) => sum + count, 0), totals.outcomes.no_licensed_goal);
assert.equal(Object.values(totals.sourceAnchorTier).reduce((sum, count) => sum + count, 0), totals.outcomes.no_licensed_goal);
if (openingReport) {
  const sum = bucket => Object.values(bucket).reduce((total, count) => total + count, 0);
  assert.equal(openingReport.turns, totals.outcomes.no_licensed_goal);
  assert.equal(sum(openingReport.byKind) + sum(openingReport.byRejection), openingReport.turns);
  assert.equal(sum(openingReport.byRemainder), sum(openingReport.byKind));
  assert.equal(sum(openingReport.overlap), sum(openingReport.byKind));
}
console.log(JSON.stringify({
  inputs: { compressed, unpacked }, projectionDigest: digest.digest('hex'), totals, byPool,
  ...(openingReport ? { openingBindings: openingReport } : {}),
  ...(modes.includes('--private-evidence') ? { privateReview: openingReport ? writeOpeningPacket(eligible) : writePrivatePacket(eligible) } : {}),
}, null, 2));
