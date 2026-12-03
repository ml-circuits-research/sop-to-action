import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues, formatSop } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { semanticGoalCircuits } from '../../src/goal-circuits.mjs';
import { projectQuestionGoals } from '../../src/question-goals.mjs';
import { loadNaturalDialogues } from '../natural-dialogues/inputs.mjs';
import { reviewEntry, writePrivatePacket } from './private-packet.mjs';

const args = process.argv.slice(2);
assert.ok(args.length <= 1 && args.every(arg => arg === '--private-evidence'));
const privateEvidence = args.includes('--private-evidence');
const review = [];
const projectionHash = createHash('sha256');
const hashFile = path => createHash('sha256').update(readFileSync(new URL(path, import.meta.url))).digest('hex');

const { conversations } = await loadNaturalDialogues();
const counts = {
  conversations: conversations.length,
  userTurns: 0,
  surfaceQuestionMark: 0,
  parsedInterrogative: 0,
  surfaceAndParsedInterrogative: 0,
  projected: 0,
  withRelation: 0,
  withReferenceOption: 0,
  unknownValue: 0,
  propositionTruth: 0,
  questionOrRequest: 0,
};
const runtime = createDialogueSemantics({ knowledgeStore: null });

function assertSpan(graph, witness, key, turn, expectedSource) {
  const span = graph.get(field(witness, key));
  assert.equal(span?.type, 'turn.lexical_span', key);
  assert.equal(field(span, 'turn'), turn.id, key);
  if (expectedSource) assert.equal(field(span, 'source'), expectedSource, key);
  const start = Number(field(span, 'start'));
  const end = Number(field(span, 'end'));
  assert.ok(Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start, key);
  assert.equal(field(turn, 'text').slice(start, end), field(span, 'text'), key);
  return span;
}

try {
  for (const { key, rows } of conversations) {
    const dialogue = runtime.createConversation('question-eval:' + key);
    for (const [index, row] of rows.entries()) {
      const { semantics } = dialogue.turn({ text: row.text, parse: row.parse, assistant: row.assistant });
      counts.userTurns++;
      const surface = /\?\s*$/u.test(row.text);
      const parsed = semantics.wires.some(wire => wire.type === 'syntax.clause' && field(wire, 'form') === 'interrogative');
      if (surface) counts.surfaceQuestionMark++;
      if (parsed) counts.parsedInterrogative++;
      if (surface && parsed) counts.surfaceAndParsedInterrogative++;
      const original = structuredClone(semantics.wires);
      const graph = projectQuestionGoals(semantics.wires);
      assert.deepEqual(semantics.wires, original);
      assert.deepEqual(graph.wires.slice(0, original.length), original);
      const added = graph.wires.slice(original.length);
      assert.ok(added.every(wire => ['sem.question_candidate', 'sem.question_relation', 'sem.request_goal'].includes(wire.type)));
      projectionHash.update(JSON.stringify([key, index + 1, formatSop(added)]) + '\n');
      const goals = graph.byType('sem.request_goal');
      assert.ok(goals.length <= 1);
      if (!goals.length) {
        assert.deepEqual(added, []);
        continue;
      }
      counts.projected++;
      assert.ok(surface && parsed);
      const [root] = goals;
      const [subgraph] = semanticGoalCircuits(graph);
      assert.ok(subgraph.get(root.id));
      const candidate = graph.get(field(root, 'candidate'));
      assert.equal(candidate.type, 'sem.question_candidate');
      assert.equal(field(candidate, 'turn'), field(root, 'turn'));
      assert.equal(field(candidate, 'clause'), field(root, 'clause'));
      const turn = graph.get(field(root, 'turn'));
      const clause = graph.get(field(root, 'clause'));
      assert.equal(clause.type, 'syntax.clause');
      assert.equal(field(clause, 'form'), 'interrogative');
      assert.equal(field(turn, 'text'), row.text);
      const opening = assertSpan(graph, candidate, 'opening_span', turn);
      assert.match(row.text.slice(0, Number(field(opening, 'start'))), /^[ \t]*$/u);
      const verb = assertSpan(graph, candidate, 'verb_span', turn, clause.id);
      assert.equal(field(verb, 'field'), 'verb');
      const target = field(candidate, 'target');
      const intent = field(candidate, 'intent');
      if (intent === 'question_or_request') {
        counts.questionOrRequest++;
        assert.equal(target, 'proposition_truth');
        assert.equal(field(opening, 'field'), 'auxiliary');
        assert.match(field(opening, 'text'), /^(?:can|could|shall|should|will|would|may|might|must)$/iu);
        assert.match(field(graph.get(field(candidate, 'subject_span')), 'text'), /^you$/iu);
      } else assert.equal(intent, 'underdetermined');
      if (target === 'unknown_value') counts.unknownValue++;
      else {
        assert.equal(target, 'proposition_truth');
        counts.propositionTruth++;
        const subject = assertSpan(graph, candidate, 'subject_span', turn, field(clause, 'subject'));
        assert.ok(Number(field(opening, 'end')) < Number(field(subject, 'start')));
      }
      const relations = attrValues(candidate, 'relation');
      if (relations.length) counts.withRelation++;
      for (const id of relations) {
        const relation = subgraph.get(id);
        assert.equal(field(relation, 'turn'), turn.id);
        assert.equal(field(relation, 'clause'), clause.id);
        const edge = graph.get(field(relation, 'edge'));
        assertSpan(subgraph, relation, 'owner_span', turn, field(edge, 'from'));
        assertSpan(subgraph, relation, 'marker_span', turn, edge.id);
        assertSpan(subgraph, relation, 'target_span', turn, field(edge, 'to'));
      }
      if (attrValues(candidate, 'reference_option').length) counts.withReferenceOption++;
      if (privateEvidence) {
        const eligible = reviewEntry({ key, turnNumber: index + 1, text: row.text, candidate, graph });
        if (eligible) review.push(eligible);
      }
    }
  }
} finally {
  runtime.close();
}
const [compressedDigest, unpackedDigest] = readFileSync(
  new URL('../natural-dialogues/inputs.sha256', import.meta.url), 'utf8',
).trim().split('\n');
const receipt = {
  version: 1,
  questionRulesDigest: hashFile('../../../../knowledge/stages/question-goals/rules.sop'),
  questionSchemaDigest: hashFile('../../../../knowledge/schema/semantic/question-goal.sop'),
  controlledTestsDigest: hashFile('../../test/question-goals.test.mjs'),
  naturalReplay: { compressedDigest, unpackedDigest, projectionDigest: projectionHash.digest('hex'), ...counts },
};
if (privateEvidence) receipt.privateReview = writePrivatePacket(review);
console.log(JSON.stringify(receipt, null, 2));
