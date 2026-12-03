import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';
import { projectCommandCandidates, projectCommandRoles, semanticGoalCircuits } from '../src/index.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';

test('goal circuits follow only outgoing refs and independently copy shared evidence', () => {
  const source = Circuit.fromSop(`
    @unused sem.command_frame verb="fly"
    @goal.one sem.request_goal candidate=$one turn=$turn
    @goal.two sem.request_goal candidate=$two turn=$turn
    @one sem.command_candidate verb="draft" span=$span
    @two sem.command_candidate verb="draw"
    @span turn.lexical_span source=$one text="$external.message"
    @turn turn.input text="Draft a map."
    @plan plan.goal source=$goal.one
    @preference plan.preference frame=$unused defer=$missing
    @tool tool.request plan=$plan
  `);
  const [first, second] = semanticGoalCircuits(source);
  assert.deepEqual(first.wires.map(wire => wire.id), ['goal.one', 'one', 'turn', 'span']);
  assert.deepEqual(second.wires.map(wire => wire.id), ['goal.two', 'two', 'turn']);
  assert.deepEqual(first.get('span').attrs.text, ['"$external.message"']);
  assert.equal(semanticGoalCircuits(source)[0].toSop(), first.toSop());
  first.get('turn').attrs.text.push('"Changed."');
  assert.deepEqual(second.get('turn').attrs.text, ['"Draft a map."']);
  assert.deepEqual(source.get('turn').attrs.text, ['"Draft a map."']);
});

test('a malformed reachable reference reports the root, owner, field, and target', () => {
  const source = Circuit.fromSop(`
    @goal sem.request_goal candidate=$command
    @command sem.command_candidate span=$missing
  `);
  assert.throws(() => semanticGoalCircuits(source), {
    name: 'TypeError',
    message: 'Goal @goal has dangling reference $missing in @command.span',
  });
  source.retractWire('goal');
  assert.deepEqual(semanticGoalCircuits(source), []);
});

test('projected goals carry their original source and only their referenced interpretation', t => {
  const dialogue = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => dialogue.close());

  const examples = [
    ['Translate', 'Translate the report.', 'command.translate'],
    ['Levitate', 'Levitate the report.', undefined],
    ['Translate', 'Translate: the report.', undefined],
  ];
  for (const [verb, text, frame] of examples) {
    const sop = [
      `@cmd syntax.clause form=imperative verb="${verb}" complement=$report`,
      '@report syntax.nominal head="report" dependent="the"',
    ].join('\n');
    const turn = dialogue.createConversation(text).turn({
      text, parse: { status: 'parsed', candidateCount: 1, sop },
    });
    const roles = projectCommandRoles(projectCommandCandidates(turn.semantics.wires));
    const slices = semanticGoalCircuits(roles);
    assert.equal(slices.length, 1, text);
    const [slice] = slices;
    const [goal] = slice.byType('sem.request_goal');
    assert.equal(attrFirst(slice.get(attrFirst(goal, 'turn')), 'text'), text);
    assert.equal(attrFirst(slice.get(attrFirst(goal, 'candidate')), 'residual'), text.slice(verb.length));
    assert.deepEqual(slice.byType('sem.command_frame').map(wire => wire.id), frame ? [frame] : []);
    assert.deepEqual(attrValues(goal, 'open_role').map(id => attrFirst(slice.get(id), 'role')),
      frame ? ['target_language'] : []);
  }
});
