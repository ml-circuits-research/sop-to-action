import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../src/interpret-legacy-goals.mjs';

function reader(t) {
  const dialogue = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => dialogue.close());
  const conversation = dialogue.createConversation(t.name);
  return (text, ...sop) => new Circuit(conversation.turn({
    text, parse: { status: 'parsed', candidateCount: 1, sop: sop.join('\n') },
  }).semantics.wires);
}

test('the evidence-first profile preserves unknown and opaque commands and all input evidence without a root', t => {
  const read = reader(t);
  for (const [verb, text, form] of [
    ['Levitate', 'Levitate the report.', 'standalone'],
    ['Summarize', 'Summarize: the report.', 'opaque_tail'],
  ]) {
    const input = read(text, `@cmd syntax.clause form=imperative verb="${verb}" complement=$report`,
      '@report syntax.nominal head="report" dependent="the"');
    const result = interpretLegacySemanticGoals(input, { strategy: 'evidence-first' });
    assert.equal(result.status, 'goal_hypotheses');
    assert.equal(result.roots.length, 1);
    const [goal] = result.goalCircuits;
    const candidate = goal.get(attrFirst(result.roots[0], 'candidate'));
    assert.equal(attrFirst(candidate, 'form'), form);
    assert.equal(attrFirst(candidate, 'residual'), text.slice(verb.length));
    assert.deepEqual(attrValues(result.roots[0], 'frame'), []);
    assert.deepEqual(result.circuit.wires.slice(0, input.wires.length), input.wires);
  }

  const report = read('The report arrived.', '@cmd syntax.clause form=declarative verb="arrived" subject=$report',
    '@report syntax.nominal head="report" dependent="The"');
  const unrecognized = interpretLegacySemanticGoals(report.wires, { strategy: 'evidence-first' });
  assert.equal(unrecognized.status, 'no_licensed_goal');
  assert.equal(unrecognized.outcome.type, 'sem.interpretation_outcome');
  assert.deepEqual(unrecognized.roots, []);
  assert.deepEqual(unrecognized.goalCircuits, []);
  assert.deepEqual(unrecognized.circuit.wires.slice(0, report.wires.length), report.wires);

  const unparsed = interpretLegacySemanticGoals(read('The report.'), { strategy: 'evidence-first' });
  assert.equal(unparsed.status, 'missing_syntax');
  assert.deepEqual(unparsed.goalCircuits, []);
});

test('a question is represented on the same goal boundary without an answer or downstream input', t => {
  const input = reader(t)('Who called?', '@q syntax.clause form=interrogative verb="called" subject=$person',
    '@person syntax.nominal head="Who"');
  const baseline = interpretLegacySemanticGoals(input, { strategy: 'evidence-first' });
  const [root] = baseline.roots;
  const [slice] = baseline.goalCircuits;
  const candidate = slice.get(attrFirst(root, 'candidate'));
  assert.equal(candidate.type, 'sem.question_candidate');
  assert.equal(attrFirst(candidate, 'target'), 'unknown_value');
  assert.equal(attrFirst(slice.get(attrFirst(root, 'turn')), 'text'), 'Who called?');

  const downstream = parseSop('@consumer plan.read_only_argument_consumer use=read_only_lookup\n'
    + '@tool tool.request source=$' + root.id);
  const augmented = interpretLegacySemanticGoals([...input.wires, ...downstream], { strategy: 'evidence-first' });
  assert.deepEqual(augmented.roots, baseline.roots);
  assert.deepEqual(augmented.goalCircuits[0].wires, slice.wires);
  assert.deepEqual(augmented.circuit.get('tool'), downstream[1]);
});

test('linguistic frames are opt-in for a literal argument and take command-local preferences', t => {
  const input = reader(t)('Translate the report carefully.',
    '@cmd syntax.clause form=imperative verb="Translate" complement=$report modifier="carefully"',
    '@report syntax.nominal head="report" dependent="the"');
  const span = input.byType('turn.lexical_span').find(wire => attrFirst(wire, 'field') === 'modifier');
  input.addWire(input.makeWire('annotation', 'sem.command_annotation', {
    turn: 'turn.input', clause: 'cmd', span: span.id, kind: 'preference',
  }, { turn: 'ref', clause: 'ref', span: 'ref' }));

  const basic = interpretLegacySemanticGoals(input, { strategy: 'evidence-first' });
  const [root] = basic.roots;
  assert.deepEqual(attrValues(root, 'frame'), []);
  assert.deepEqual(attrValues(root, 'open_role'), []);
  const [candidate] = attrValues(root, 'candidate');
  const [attachment] = attrValues(root, 'attachment');
  assert.ok(attachment);
  const [preference] = parseSop(`@prefer sem.command_frame_preference candidate=$${candidate}
    frame=$command.translate attachment=$${attachment}`);
  const enriched = interpretLegacySemanticGoals(input, { strategy: 'linguistic-frames', preference });
  const [goal] = enriched.goalCircuits;
  assert.equal(goal.byType('sem.command_preferred_frame').length, 1);
  assert.equal(attrFirst(goal.byType('sem.command_role_candidate')[0], 'role'), 'theme');
  assert.equal(attrFirst(goal.byType('sem.command_role_open')[0], 'role'), 'target_language');
  assert.throws(() => interpretLegacySemanticGoals(input, { strategy: 'baseline', preference }), /require the linguistic-frames/u);
  assert.throws(() => interpretLegacySemanticGoals(input, { strategy: 'unsupported' }), /Unknown semantic goal strategy/u);
});
