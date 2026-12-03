import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';

function circuit(speaker, ...syntax) {
  const current = speaker ? '@current dialogue.current speaker=' + speaker + ' position=3\n' : '';
  return parseSop(current + syntax.join('\n'));
}

function reading(result, nominal) {
  const roles = result.conversationRoles.filter(role => field(role, 'nominal') === nominal);
  assert.equal(roles.length, 1, nominal);
  return roles[0];
}

function assertLexicalProof(result, role) {
  const { circuit: evidence } = result;
  const entry = evidence.get(field(role, 'entry'));
  const voice = evidence.get(field(role, 'voice'));
  const current = evidence.get(field(role, 'current'));
  assert.equal(entry.type, 'source.conversation_pronoun');
  assert.equal(voice.type, 'source.conversation_voice');
  assert.equal(field(entry, 'slot'), field(role, 'slot'));
  assert.equal(field(entry, 'person'), field(role, 'person'));
  assert.equal(field(voice, 'speaker'), field(current, 'speaker'));
}

test('user and assistant voices anchor first person and only suggest the other channel role', () => {
  for (const [speaker, other] of [['user', 'assistant'], ['assistant', 'user']]) {
    const input = circuit(speaker,
      '@story syntax.clause form=declarative verb="gave" subject=$i complement=$you complement=$note',
      '@i syntax.nominal head="I"',
      '@you syntax.nominal head="you"',
      '@note syntax.nominal head="note" dependent="my"');
    const previous = parseSop('@p syntax.clause form=declarative verb="spoke" subject=$named\n@named syntax.nominal head="Robin"');
    const result = interpretSemanticGoals(input, { priorFrames: [{ id: 'earlier', position: 1, speaker: other, syntax: previous }] });
    assert.equal(result.roots.length, 0);
    const first = reading(result, 'i');
    assert.equal(field(first, 'participant'), speaker);
    assert.equal(field(first, 'status'), 'anchored_role');
    assert.equal(field(first, 'port'), 'subject');
    assert.equal(field(first, 'owner'), 'story');
    assertLexicalProof(result, first);

    const second = reading(result, 'you');
    assert.equal(field(second, 'participant'), undefined);
    assert.equal(field(second, 'candidate_participant'), other);
    assert.equal(field(second, 'status'), 'possible_addressee');
    assert.equal(field(second, 'number'), 'undetermined');
    assertLexicalProof(result, second);

    const possessive = reading(result, 'note');
    const [ownership] = result.conversationPossessives;
    assert.equal(field(possessive, 'surface'), 'my');
    assert.equal(field(possessive, 'slot'), 'dependent');
    assert.equal(field(ownership, 'possessor'), possessive.id);
    assert.equal(field(ownership, 'possessed'), 'note');
    assert.equal(result.circuit.wires.some(wire => Object.values(wire.attrs).flat().includes('"Robin"')), false);
    assert.deepEqual(interpretSemanticGoals(result.circuit).circuit.wires, result.circuit.wires);
  }
});

test('grammatical plural leaves the group open, and standalone possessives have no possessed nominal', () => {
  const input = circuit('user',
    '@ask syntax.clause form=interrogative verb="compare" subject=$we complement=$reports complement=$yours complement=$us',
    '@we syntax.nominal head="We"',
    '@reports syntax.nominal head="reports" dependent="our"',
    '@yours syntax.nominal head="yours"',
    '@us syntax.nominal head="US"');
  const result = interpretSemanticGoals(input);
  assert.equal(result.roots.length, 1);
  for (const id of ['we', 'reports']) {
    const role = reading(result, id);
    assert.equal(field(role, 'status'), 'open_group');
    assert.equal(field(role, 'number'), 'plural');
    assert.equal(field(role, 'included_participant'), 'user');
    assert.equal(field(role, 'participant'), undefined);
    assert.equal(field(role, 'candidate_participant'), undefined);
  }
  const yours = reading(result, 'yours');
  assert.equal(field(yours, 'form'), 'possessive_pronoun');
  assert.equal(field(yours, 'candidate_participant'), 'assistant');
  assert.deepEqual(result.conversationPossessives.map(wire => field(wire, 'possessed')), ['reports']);
  assert.equal(result.conversationRoles.some(wire => field(wire, 'nominal') === 'us'), false);
});

test('generic second person retains a possible addressee without a participant binding', () => {
  const input = circuit('assistant',
    '@general syntax.clause form=declarative verb="add" subject=$you complement=$salt',
    '@you syntax.nominal head="you"',
    '@salt syntax.nominal head="salt"');
  const role = reading(interpretSemanticGoals(input), 'you');
  assert.equal(field(role, 'status'), 'possible_addressee');
  assert.equal(field(role, 'candidate_participant'), 'user');
  assert.equal(field(role, 'participant'), undefined);
  assert.equal(field(role, 'number'), 'undetermined');
});

test('fragment and relation ownership can license roles but absent or ambiguous ownership cannot', () => {
  const fragment = interpretSemanticGoals(circuit('user',
    '@answer syntax.clause form=fragment complement=$me', '@me syntax.nominal head="Me"'));
  assert.equal(fragment.roots.length, 0);
  assert.equal(field(reading(fragment, 'me'), 'participant'), 'user');

  const input = circuit('user',
    '@call syntax.clause form=imperative verb="Speak" complement=$friend',
    '@friend syntax.nominal head="friend"',
    '@relation syntax.relation from=$friend to=$mine marker="of"',
    '@mine syntax.nominal head="mine"');
  const result = interpretSemanticGoals(input);
  const mine = reading(result, 'mine');
  assert.equal(field(mine, 'owner'), 'relation');
  assert.equal(field(mine, 'clause'), 'call');
  assert.equal(field(mine, 'port'), 'relation_object');
  assert.equal(result.conversationPossessives.length, 0);

  const controls = [
    circuit(null, '@a syntax.clause form=fragment complement=$me', '@me syntax.nominal head="me"'),
    circuit('user', '@me syntax.nominal head="me"'),
    circuit('user', '@a syntax.clause form=declarative verb="waited" subject=$i',
      '@i syntax.nominal head="I"', '@b syntax.clause form=interrogative verb="asked" subject=$i'),
    circuit('user', '@main syntax.clause form=declarative verb="said" subject=$they',
      '@they syntax.nominal head="they"', '@embedded syntax.clause form=declarative verb="wait" subject=$i',
      '@i syntax.nominal head="I"', '@report syntax.relation from=$main to=$embedded marker="that"'),
    circuit('user', '@a syntax.clause form=imperative verb="Use" complement=$note',
      '@note syntax.nominal head="note" dependent="my" dependent="your"'),
    circuit('user', '@a syntax.clause form=imperative verb="Use" complement=$note',
      '@note syntax.nominal head="note" dependent="her"'),
    circuit('user', '@a syntax.clause form=fragment complement=$my', '@my syntax.nominal head="my"'),
    [...input.filter(wire => wire.id !== 'relation'),
      ...parseSop('@relation syntax.relation from=$friend to=$mine marker="of" attachment=ambiguous')],
  ];
  for (const control of controls) {
    const result = interpretSemanticGoals(control);
    assert.deepEqual(result.conversationRoles, []);
    assert.deepEqual(result.conversationPossessives, []);
  }
});

test('caller-supplied roles are verified against original ownership and voice', () => {
  const input = circuit('user',
    '@clause syntax.clause form=interrogative verb="explain" subject=$you',
    '@you syntax.nominal head="you"');
  const result = interpretSemanticGoals(input);
  const replay = structuredClone(result.circuit.wires);
  replay.find(wire => wire.type === 'sem.conversation_role').attrs.candidate_participant = ['user'];
  assert.throws(() => interpretSemanticGoals(replay), /conflicting syntax-only goal projection/u);
});

test('goal slices include roles for current nominals and never transfer them to an archived same-ID nominal', () => {
  const input = circuit('user',
    '@ask syntax.clause form=interrogative verb="describe" subject=$you complement=$it',
    '@you syntax.nominal head="you"',
    '@it syntax.nominal head="it"');
  const syntax = parseSop('@w syntax.clause form=declarative verb="arrived" subject=$you\n@you syntax.nominal head="gauge"');
  const result = interpretSemanticGoals(input, { priorFrames: [{ id: 'prior', position: 1, speaker: 'assistant', syntax }] });
  const role = reading(result, 'you');
  const [goal] = result.goalCircuits;
  const [option] = result.participantOptions;
  const archived = field(option, 'nominal');
  assert.notEqual(archived, 'you');
  assert.equal(field(goal.get(archived), 'head'), 'gauge');
  assert.deepEqual(goal.byType('sem.conversation_role'), [role]);
  assert.equal(field(goal.get(field(role, 'nominal')), 'head'), 'you');
});

test('authored proof addresses cannot collide with native turn or context IDs', () => {
  const input = parseSop([
    '@conversation.i turn.syntax_input',
    '@conversation.user_voice dialogue.current speaker=user',
    '@clause syntax.clause form=declarative verb="came" subject=$i',
    '@i syntax.nominal head="I"',
  ].join('\n'));
  const result = interpretSemanticGoals(input);
  const role = reading(result, 'i');
  assert.equal(field(role, 'turn'), 'conversation.i');
  assert.equal(field(role, 'current'), 'conversation.user_voice');
  assert.equal(result.circuit.get(field(role, 'entry')).type, 'source.conversation_pronoun');
  assert.equal(result.circuit.get(field(role, 'voice')).type, 'source.conversation_voice');
  assert.deepEqual(interpretSemanticGoals(result.circuit).circuit.wires, result.circuit.wires);
});
