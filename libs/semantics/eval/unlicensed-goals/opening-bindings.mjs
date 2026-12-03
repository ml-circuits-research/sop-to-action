import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { attrFirst as field, attrValues as values } from '../../../kernel/src/sop.mjs';
import { interpretGoverningSemanticGoals } from '../../src/governing-goals.mjs';
import { interpretScopedSemanticGoals } from '../../src/scoped-goals.mjs';
import { verifyReaderSpans } from '../../src/reader-span-evidence.mjs';

const transferredRules = loadGraphRules(new URL('../../../../knowledge/stages/question-goals/rules.sop', import.meta.url))
  .filter(rule => rule.id !== 'question_goals.scope' && rule.stage <= 3);
const opaque = /["“”«»„`]|(?<![\p{L}\p{N}])['‘’]|['‘’](?![\p{L}\p{N}])/u;
const boundary = /[.!?;:\r\n\u2028\u2029]/u;
const opening = /^[\t ]*([\p{L}][\p{L}\p{M}-]*)/u;
const tally = (bucket, key) => { bucket[key] = (bucket[key] ?? 0) + 1; };

function openingBinding(graph, turn) {
  const text = field(turn, 'text');
  const clauses = graph.byType('syntax.clause');
  const direct = clauses.filter(clause => ['imperative', 'interrogative'].includes(field(clause, 'form')));
  if (!direct.length) return { rejection: 'no_direct_clause' };
  if (opaque.test(text) || graph.byType('turn.passage').length || graph.byType('sem.supplied_directive').length) {
    return { rejection: 'quotation_or_supplied_source' };
  }
  const prefix = opening.exec(text);
  if (!prefix) return { rejection: 'no_source_opening' };
  const syntax = graph.wires.filter(wire => wire.type.startsWith('syntax.'));
  const spans = verifyReaderSpans(turn, syntax, graph.byType('turn.lexical_span'));
  if (!spans) return { rejection: 'reader_alignment_unverified' };
  const split = text.search(boundary);
  const end = split < 0 ? text.length : split;
  const head = spans.find(wire => field(wire, 'first') === '0' && field(wire, 'last') === '0'
    && Number(field(wire, 'end')) === prefix[0].length);
  if (!head) return { rejection: 'opening_not_anchored' };
  const owner = field(head, 'source');
  const initialVerb = field(head, 'field') === 'verb';
  const governed = new Set(graph.byType('syntax.relation').flatMap(wire => values(wire, 'to')));
  const coordinated = new Set(graph.byType('syntax.coordination').flatMap(wire => values(wire, 'conjunct')));
  const matrix = direct.filter(clause => !governed.has(clause.id) && !coordinated.has(clause.id)
    && values(clause, 'verb').length === 1 && !values(clause, 'ellipsis').length);
  const command = matrix.find(clause => field(clause, 'form') === 'imperative' && clause.id === owner
    && initialVerb && ['subject', 'auxiliary', 'negation', 'discourse'].every(slot => !values(clause, slot).length));
  if (command && text[end] !== '?') return { clause: command.id, kind: 'imperative' };
  if (text[end] !== '?') return { rejection: 'no_direct_opening' };
  const questions = matrix.filter(clause => field(clause, 'form') === 'interrogative'
    && (clause.id === owner || ['subject', 'complement'].some(slot => values(clause, slot).includes(owner))));
  if (!questions.length) return { rejection: 'no_direct_opening' };

  // Use the production binding rules with an evaluation seed. Only first-region
  // spans enter the rule run. Never publish these seeds as semantic outputs.
  const prefixSpans = spans.filter(wire => Number(field(wire, 'end')) <= end);
  const result = runGraphProgram([
    turn, ...syntax, ...prefixSpans,
    ...questions.map(clause => graph.makeWire(clause.id + '.opening_eval_scope', 'ground.question_scope',
      { turn: turn.id, clause: clause.id }, { turn: 'ref', clause: 'ref' })),
  ], transferredRules).wires;
  const targets = result.filter(wire => wire.type === 'ground.question_direct_target');
  if (targets.length !== 1) return { rejection: 'unproved_or_competing_question_target' };
  const target = targets[0];
  const clause = field(target, 'clause');
  const modal = result.some(wire => wire.type === 'ground.question_modal_use' && field(wire, 'clause') === clause);
  return { clause, kind: modal ? 'second_person_modal' : field(target, 'target') };
}

export function openingMeasurement() {
  return {
    byKind: {}, byRejection: {}, byRemainder: {}, overlap: {},
    byPool: {}, otherDirectFormPresent: 0, repairedByPriorExperimentOnly: 0, turns: 0,
  };
}

export function measureOpening(measurement, graph, outcome, semanticWires, pool) {
  const turn = graph.get(field(outcome, 'turn'));
  const finding = openingBinding(graph, turn);
  const governing = interpretGoverningSemanticGoals(semanticWires).roots;
  const scoped = interpretScopedSemanticGoals(semanticWires).roots;
  measurement.turns++;
  const earlier = governing.length > 0 || scoped.length > 0;
  if (!finding.kind) {
    tally(measurement.byRejection, finding.rejection);
    if (earlier) measurement.repairedByPriorExperimentOnly++;
    return finding;
  }
  const other = graph.byType('syntax.clause').filter(clause => clause.id !== finding.clause);
  tally(measurement.byKind, finding.kind);
  tally(measurement.byPool[pool] ??= {}, finding.kind);
  tally(measurement.byRemainder, !other.length ? 'no_other_clause' : 'other_clauses_unresolved');
  if (other.some(clause => ['imperative', 'interrogative'].includes(field(clause, 'form')))) measurement.otherDirectFormPresent++;
  const governed = governing.some(root => field(root, 'clause') === finding.clause);
  const scopedHere = scoped.some(root => field(root, 'clause') === finding.clause);
  tally(measurement.overlap, governed && scopedHere ? 'both_match_opening' : governed ? 'governing_matches_opening'
    : scopedHere ? 'scoped_matches_opening' : earlier ? 'prior_projection_elsewhere' : 'neither_projects');
  return finding;
}
