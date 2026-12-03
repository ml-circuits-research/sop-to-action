import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues as values } from '../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { interpretGoverningSemanticGoals } from '../src/governing-goals.mjs';
import { interpretLegacySemanticGoals } from '../src/interpret-legacy-goals.mjs';
import { projectInterpretationOutcome } from '../src/interpretation-outcome.mjs';

const fallback = input => interpretLegacySemanticGoals(input, { strategy: 'governing-fallback' });
const matrix = '@matrix syntax.clause form=imperative verb="Prepare"';
const child = '@training syntax.clause form=nonfinite verb="train"';
const edge = '@purpose syntax.relation from=$matrix to=$training marker="to"';
const source = 'Prepare to train.';

function reader(t) {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => runtime.close());
  return (text, ...syntax) => runtime.createConversation(text).turn({ text, parse: { sop: syntax.join('\n') } }).semantics;
}

test('governing fallback publishes only the common goal and outcome for an eligible unmatched request', t => {
  const input = reader(t)(source, matrix, child, edge);
  const original = structuredClone(input.wires);
  const canonical = interpretLegacySemanticGoals(input, { strategy: 'evidence-first' });
  assert.equal(canonical.status, 'no_licensed_goal');
  assert.equal(canonical.roots.length, 0);

  const experiment = interpretGoverningSemanticGoals(input);
  const result = fallback(input);
  const [root] = result.roots;
  const [goal] = result.goalCircuits;
  assert.equal(result.status, 'goal_hypotheses');
  assert.deepEqual(result.circuit.wires.slice(0, original.length), original);
  assert.deepEqual(input.wires, original);
  assert.equal(result.roots.length, 1);
  assert.equal(root.type, 'sem.request_goal');
  assert.equal(field(root, 'turn'), 'turn.input');
  assert.equal(field(root, 'clause'), 'matrix');
  assert.equal(result.outcome.type, 'sem.interpretation_outcome');
  assert.deepEqual(values(result.outcome, 'goal'), [root.id]);
  assert.deepEqual(goal.get(field(root, 'candidate')), experiment.roots[0]);

  const evidence = goal.get(field(experiment.roots[0], 'dependent'));
  assert.equal(evidence.type, 'sem.governing_dependent');
  assert.equal(field(evidence, 'role'), 'unclassified');
  assert.equal(field(goal.get(field(evidence, 'relation')), 'from'), 'matrix');
  assert.equal(field(goal.get(field(evidence, 'relation')), 'to'), 'training');
  assert.equal(field(goal.get(field(evidence, 'verb_span')), 'text'), 'train');
  assert.equal(field(goal.get(field(evidence, 'marker_span')), 'text'), 'to');
  assert.equal(field(goal.get('turn.input'), 'text'), source);
  assert.deepEqual(result.circuit.wires.slice(original.length).map(wire => wire.type).sort(),
    ['sem.governing_dependent', 'sem.governing_request', 'sem.interpretation_outcome', 'sem.request_goal']);
  assert.deepEqual(projectInterpretationOutcome(result.circuit).wires, result.circuit.wires);

  const repeated = fallback(result.circuit.wires);
  assert.deepEqual(repeated.circuit.wires, result.circuit.wires);
  assert.deepEqual(repeated.goalCircuits[0].wires, goal.wires);
});

test('a governed question keeps its distinct source opening and matrix verb', t => {
  const input = reader(t)('Could you check whether it rained?',
    '@matrix syntax.clause form=interrogative verb="check" auxiliary="Could" subject=$you',
    '@you syntax.nominal head="you"',
    '@child syntax.clause form=declarative verb="rained" subject=$it',
    '@it syntax.nominal head="it"',
    '@whether syntax.relation from=$matrix to=$child marker="whether"');
  assert.equal(interpretLegacySemanticGoals(input, { strategy: 'evidence-first' }).status, 'no_licensed_goal');
  const result = fallback(input);
  const [root] = result.roots;
  const [goal] = result.goalCircuits;
  const candidate = goal.get(field(root, 'candidate'));
  assert.equal(field(candidate, 'form'), 'interrogative');
  assert.equal(field(goal.get(field(candidate, 'opening_span')), 'text'), 'Could');
  assert.equal(field(goal.get(field(candidate, 'verb_span')), 'text'), 'check');
});

test('canonical and unsupported turns return the ordinary interpretation unchanged', t => {
  const read = reader(t);
  for (const [input, status] of [
    [read('Prepare.', matrix), 'goal_hypotheses'],
    [read('Who called?', '@q syntax.clause form=interrogative verb="called" subject=$who',
      '@who syntax.nominal head="Who"'), 'goal_hypotheses'],
    [read(source, matrix, child, edge + ' attachment=ambiguous'), 'no_licensed_goal'],
    [read('Prepare "to train".', matrix, child, edge), 'no_licensed_goal'],
    [read('No saved reading.'), 'missing_syntax'],
  ]) {
    const canonical = interpretLegacySemanticGoals(input, { strategy: 'evidence-first' });
    const result = fallback(input);
    assert.equal(canonical.status, status);
    assert.deepEqual(result, canonical);
  }
});

test('fallback rejects missing source support and conflicting projected evidence', t => {
  const input = reader(t)(source, matrix, child, edge);
  const marker = input.wires.find(wire => wire.type === 'turn.lexical_span' && field(wire, 'source') === 'purpose');
  const incomplete = input.wires.filter(wire => wire !== marker);
  assert.deepEqual(fallback(incomplete), interpretLegacySemanticGoals(incomplete, { strategy: 'evidence-first' }));

  const result = fallback(input);
  const stale = structuredClone(result.circuit.wires);
  const dependent = stale.find(wire => wire.type === 'sem.governing_dependent');
  dependent.attrs.marker_span = [...dependent.attrs.verb_span];
  assert.throws(() => projectInterpretationOutcome(stale), /original source and dependent evidence/u);
  assert.throws(() => fallback(stale), /conflicting governing goal projection/u);
});
