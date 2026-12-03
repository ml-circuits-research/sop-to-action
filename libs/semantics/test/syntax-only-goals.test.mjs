import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { assertSameNativeResult, measure, selectNativeInput } from '../eval/syntax-only/audit.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';

const command = '@command syntax.clause form=imperative verb="Calibrate" complement=$sensor\n@sensor syntax.nominal head="sensor"';
const question = '@question syntax.clause form=interrogative auxiliary="Can" verb="report" subject=$actor\n@actor syntax.nominal head="they"';
const description = '@description syntax.clause form=declarative verb="reported" subject=$human\n@human syntax.nominal head="operator"';
const corpus = (...lines) => parseSop(lines.join('\n'));
const unsupportedWire = { name: 'TypeError', message: /Unsupported wire type at the syntax-only boundary/u };
const unsupportedAttribute = { name: 'TypeError', message: /Unsupported attribute at the syntax-only boundary/u };

function native(input) {
  const result = interpretSemanticGoals(input);
  measure(input, result);
  return result;
}

function candidate(result) {
  return result.circuit.get(field(result.roots[0], 'candidate'));
}

test('native syntax alone leads to the same clean default as the explicit strategy', () => {
  const input = corpus(command);
  const result = native(input);
  assert.equal(result.status, 'goal_hypotheses');
  assert.equal(field(candidate(result), 'clause'), 'command');
  assert.equal(field(candidate(result), 'illocution'), 'unknown');
  assertSameNativeResult(result, interpretSemanticGoals(input, { strategy: 'syntax-only' }));
  assert.throws(() => interpretSemanticGoals(input, { strategy: 'evidence-first' }), /only the syntax-only strategy/u);
  assert.equal(native([]).status, 'missing_syntax');
});

test('clean semantics rejects source attributes, passages and forged spans without inspecting payloads', () => {
  const input = corpus('@turn.input turn.input text="Payload absent from native syntax"', command,
    '@passage turn.passage text="Another payload absent from native syntax"');
  const selected = selectNativeInput(input);
  assert.equal(native(selected).status, 'goal_hypotheses');
  assert.throws(() => interpretSemanticGoals(input.slice(0, -1)), unsupportedAttribute);
  assert.throws(() => interpretSemanticGoals([...selected, input.at(-1)]), unsupportedWire);
  const readProhibited = () => { throw new Error('Raw payload was read'); };
  const rawTurn = { id: 'turn.input', type: 'turn.input', attrs: { get text() { return readProhibited(); } } };
  const rawSpan = { id: 'eval.handwritten-span', type: 'turn.lexical_span', get attrs() { return readProhibited(); } };
  assert.throws(() => interpretSemanticGoals([rawTurn, ...corpus(command)]), unsupportedAttribute);
  assert.throws(() => interpretSemanticGoals([...selected, rawSpan]), unsupportedWire);
  assert.throws(() => interpretSemanticGoals([rawSpan]), unsupportedWire);
});

test('independent request forms retain their own hypotheses and an unresolved group relationship', () => {
  for (const input of [corpus(command, question), corpus(question, command)]) {
    const result = native(input);
    assert.equal(result.status, 'goal_hypotheses');
    assert.deepEqual(result.roots.map(root => field(root, 'clause')).sort(), ['command', 'question']);
    const group = result.circuit.get(field(result.outcome, 'goal_group'));
    assert.equal(field(group, 'status'), 'relationship_unresolved');
    assert.deepEqual(attrValues(group, 'goal').sort(), result.roots.map(root => root.id).sort());
    assertSameNativeResult(result, interpretSemanticGoals(result.circuit));
  }
  const contextual = native(corpus(description, command));
  assert.equal(field(candidate(contextual), 'clause'), 'command');
  assert.deepEqual(attrValues(candidate(contextual), 'unresolved_clause'), ['description']);
  assert.deepEqual(attrValues(candidate(contextual), 'unattached_clause'), ['description']);
  const incomplete = native(corpus('@incomplete syntax.clause form=imperative'));
  assert.equal(field(candidate(incomplete), 'predicate_status'), 'missing');
  assert.equal(field(candidate(incomplete), 'observed_verb'), undefined);
  const ellipsis = native(corpus(description, '@incomplete syntax.clause form=imperative verb="Record" ellipsis=$description'));
  assert.equal(field(ellipsis.outcome, 'reason'), 'no_independent_request_form');
});

test('a grouped root owns only its native dependents and the group carries unattached clauses', () => {
  const result = native(corpus(command, question, description,
    '@condition syntax.clause form=declarative verb="flashes"',
    '@edge syntax.relation from=$command to=$condition marker="if"'));
  const group = result.circuit.get(field(result.outcome, 'goal_group'));
  assert.deepEqual(attrValues(group, 'unattached_clause'), ['description']);
  const [commandIndex, questionIndex] = ['command', 'question'].map(id => result.roots.findIndex(root => field(root, 'clause') === id));
  const commandSlice = result.goalCircuits[commandIndex];
  const questionSlice = result.goalCircuits[questionIndex];
  assert.ok(commandSlice.get('condition'));
  assert.ok(commandSlice.get('edge'));
  assert.equal(commandSlice.get('question'), null);
  assert.equal(questionSlice.get('command'), null);
  assert.equal(questionSlice.get('condition'), null);
  assert.equal(questionSlice.get(group.id), null);
});

test('native reported and dependent clauses do not acquire independent roots', () => {
  const reported = native(corpus(description, command, '@report syntax.relation from=$description to=$command marker="that"'));
  assert.equal(field(reported.outcome, 'reason'), 'no_independent_request_form');
  const dependent = native(corpus(question, command, '@edge syntax.relation from=$question to=$command marker="if"'));
  assert.equal(field(candidate(dependent), 'clause'), 'question');
  assert.deepEqual(attrValues(candidate(dependent), 'unresolved_clause'), ['command']);
  assert.deepEqual(attrValues(candidate(dependent), 'dependent_relation'), ['edge']);
  const uncertain = native(corpus(question, command, '@edge syntax.relation from=$question to=$command marker="if" attachment=ambiguous'));
  assert.deepEqual(attrValues(candidate(uncertain), 'dependent_relation'), []);
  assert.deepEqual(attrValues(candidate(uncertain), 'unattached_clause'), ['command']);
  const nested = native(corpus(question, command, description,
    '@first syntax.relation from=$question to=$command marker="if"',
    '@second syntax.relation from=$command to=$description marker="when"'));
  assert.deepEqual(attrValues(candidate(nested), 'dependent_relation').sort(), ['first', 'second']);
  const competingOwners = native(corpus(question, command, description,
    '@first syntax.relation from=$question to=$command marker="if"',
    '@alternative syntax.relation from=$description to=$command marker="that"'));
  assert.deepEqual(attrValues(candidate(competingOwners), 'dependent_relation'), []);
});

test('clause coordination stays unlicensed while nominal coordination remains native argument syntax', () => {
  const joint = native(corpus(command, question, '@joined syntax.coordination conjunct=$command conjunct=$question conjunction="and"'));
  assert.equal(field(joint.outcome, 'reason'), 'no_independent_request_form');
  const nominal = native(corpus(command.replace('complement=$sensor', 'complement=$instruments'),
    '@meter syntax.nominal head="meter"', '@instruments syntax.coordination conjunct=$sensor conjunct=$meter conjunction="and"'));
  assert.equal(field(candidate(nominal), 'clause'), 'command');
  assert.ok(nominal.goalCircuits[0].get('instruments'));
});

test('structured speaker perspective can block an assistant turn without reading its text', () => {
  const input = corpus('@context turn.context number=1', '@turn.input turn.input', command,
    '@current dialogue.current position=2 speaker=assistant context=$context prior_round=1');
  const result = native(input);
  assert.equal(field(result.outcome, 'reason'), 'assistant_turn');
  const current = input.at(-1);
  const unscreened = [...input.slice(0, -1), { ...current, attrs: { ...current.attrs, text: ['"Raw context"'] } }];
  assert.throws(() => interpretSemanticGoals(unscreened), unsupportedAttribute);
});

test('the default consumes native syntax in an actual committed dialogue stage output', t => {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => runtime.close());
  const dialogue = runtime.createConversation('syntax-only-stage-output');
  const { semantics } = dialogue.turn({ text: 'Calibrate sensor.', parse: { status: 'parsed', candidateCount: 1, sop: command } });
  assert.equal(semantics.status, 'quiescent');
  assert.ok(dialogue.readCircuit(semantics.id));
  assert.ok(semantics.wires.some(wire => wire.type === 'turn.lexical_span'));
  const clean = native(selectNativeInput(semantics.wires));
  assert.throws(() => interpretSemanticGoals(semantics.wires), { name: 'TypeError', message: /at the syntax-only boundary/u });
  assert.equal(field(candidate(clean), 'clause'), 'command');
});
