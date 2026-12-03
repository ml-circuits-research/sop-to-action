import assert from 'node:assert/strict';
import test from 'node:test';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { attrFirst, attrValues, parseSop, readVal } from '../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';

const runtime = createDialogueSemantics();
const wiresOf = (wires, type) => wires.filter(wire => wire.type === type);
const earlierTopics = turn => wiresOf(turn.semantics.outputs, 'sem.reference_candidate')
  .filter(wire => attrFirst(wire, 'origin') === 'dialogue_topic');
const reading = (text, ...lines) => ({ text, parse: { sop: lines.join('\n') } });
const describe = name => reading('Describe ' + name + '.',
  '@name syntax.nominal head="' + name + '"',
  '@description syntax.clause form=imperative verb="Describe" complement=$name');
const typedReply = name => reading(name + ' is coastal.',
  '@name syntax.nominal head="' + name + '"',
  '@clause syntax.clause form=declarative verb="is" modifier="coastal" subject=$name');
const possessive = reading('What is its emblem?',
  '@what syntax.nominal head="What"',
  '@emblem syntax.nominal dependent="its" head="emblem"',
  '@question syntax.clause form=interrogative verb="is" subject=$emblem complement=$what');

test('the same current syntax responds to isolated prior user and assistant circuits', () => {
  const a = runtime.createConversation('topic-a');
  const b = runtime.createConversation('topic-b');
  const empty = runtime.createConversation('topic-empty');
  const priorA = a.turn({ ...describe('Portugal'), assistant: 'I meant Chile.' });
  const priorB = b.turn({ ...describe('Portugal'), assistant: typedReply('Chile') });
  const currentA = a.turn({ ...possessive, assistant: typedReply('Finland') });
  const currentB = b.turn(possessive);
  const currentEmpty = empty.turn(possessive);
  assert.deepEqual(currentA.source.outputs, currentB.source.outputs);
  assert.deepEqual(currentA.source.outputs, currentEmpty.source.outputs);
  assert.deepEqual(earlierTopics(currentA).map(wire => attrFirst(wire, 'entity')), ['Portugal']);
  assert.deepEqual(earlierTopics(currentB).map(wire => attrFirst(wire, 'entity')), ['Chile']);
  assert.deepEqual(earlierTopics(currentEmpty), []);
  assert.deepEqual(currentA.context.filter(wire => wire.type === 'dialogue.message'), [priorA.message, priorA.assistant]);
  assert.equal(attrFirst(priorA.assistant, 'evidence'), 'literal');
  assert.equal(attrFirst(priorA.assistant, 'text'), 'I meant Chile.');
  assert.equal(attrFirst(priorB.assistant, 'evidence'), 'typed');
  assert.equal(a.resolve(priorB.assistant.id), undefined);
  assert.equal(b.readCircuit(priorA.source.id), undefined);
  const candidate = earlierTopics(currentB)[0];
  const witness = b.resolve(attrFirst(candidate, 'evidence'));
  assert.equal(attrFirst(witness, 'circuit'), priorB.assistantStages[1].id);
  assert.equal(attrFirst(witness, 'message'), priorB.assistant.id);
  const outgoing = b.readCircuit(attrFirst(witness, 'circuit'));
  assert.ok(outgoing.outputs.some(wire => wire.id === attrFirst(witness, 'source_id')));
  const proof = b.resolve(attrFirst(witness, 'source_id'));
  assert.equal(proof.type, 'sem.dialogue_topic');
  const turn = b.resolve(attrFirst(proof, 'turn'));
  const span = b.resolve(attrFirst(proof, 'span'));
  assert.equal(attrFirst(turn, 'text').slice(Number(attrFirst(span, 'start')), Number(attrFirst(span, 'end'))), 'Chile');
  for (const wire of outgoing.wires) for (const values of Object.values(wire.attrs)) for (const raw of values) {
    const value = readVal(raw);
    if (value.kind === 'ref') assert.ok(b.resolve(value.v), wire.id + ' -> ' + value.v);
  }
  assert.deepEqual(wiresOf(currentB.semantics.outputs, 'sem.reference'), []);
  assert.equal(attrFirst(wiresOf(currentB.semantics.outputs, 'sem.resolution_state')[0], 'status'), 'candidate_only');
});

test('history never supplies stale inputs or changes attribution through returned snapshots', () => {
  const conversation = runtime.createConversation('causal-prefix');
  const first = conversation.turn({ ...describe('Portugal'), assistant: 'That is the subject.' });
  const second = conversation.turn(possessive);
  const firstMessage = second.context.find(wire => wire.id === first.message.id);
  firstMessage.attrs.text[0] = '"Corrupted"';
  const third = conversation.turn(possessive);
  assert.deepEqual(earlierTopics(third), []);
  assert.equal(attrFirst(third.context.find(wire => wire.id === first.message.id), 'text'), 'Describe Portugal.');
  assert.ok(third.context.some(wire => wire.type === 'dialogue.history_topic'));
  assert.equal(wiresOf(third.semantics.initial, 'turn.input').length, 1);
  assert.deepEqual(third.context.filter(wire => wire.type === 'dialogue.message').map(wire => attrFirst(wire, 'position')), ['1', '2', '3']);
  assert.equal(second.assistant, null);
  for (const previous of [first, second]) {
    assert.ok(previous.stages.every(stage => third.context.some(wire => wire.id === stage.id)));
  }
});

test('external verified focus keeps its distinct authority', () => {
  const conversation = runtime.createConversation('external-focus');
  conversation.turn(describe('Portugal'));
  const focus = parseSop('@verified session.focus turn=1 kind=description relation=description entity="Chile" result_id="external"');
  const current = conversation.turn({ ...possessive, focus });
  assert.deepEqual(earlierTopics(current), []);
  assert.equal(attrFirst(wiresOf(current.semantics.outputs, 'sem.reference')[0], 'entity'), 'Chile');
  assert.equal(attrFirst(wiresOf(current.semantics.outputs, 'sem.reference')[0], 'focus'), 'verified');
  assert.deepEqual(wiresOf(current.context, 'session.focus'), []);
});

const identify = (name, ...prefix) => reading('What is ' + [...prefix, name].join(' ') + '?',
  '@what syntax.nominal head="What"',
  '@query syntax.clause form=interrogative verb="is" subject=$name complement=$what',
  '@name syntax.nominal head="' + name + '"' + prefix.map(word => ' dependent="' + word + '"').join(''));
const interrogative = reading('When did you buy it?',
  '@query syntax.clause form=interrogative modifier="When" auxiliary="did" verb="buy" subject=$you complement=$it',
  '@you syntax.nominal head="you"',
  '@it syntax.nominal head="it"');

test('extended grammar preserves complete topic spans and uses the direct-object reading', () => {
  const attested = runtime.createConversation('multiword-topic');
  const prior = attested.turn(identify('Scanner', 'the', 'Portable'));
  const topic = wiresOf(prior.semantics.outputs, 'sem.dialogue_topic')[0];
  assert.equal(attrFirst(topic, 'entity'), 'the Portable Scanner');
  assert.equal(attrValues(topic, 'dependent_span').length, 2);
  assert.deepEqual(earlierTopics(attested.turn(interrogative)).map(wire => attrFirst(wire, 'entity')), ['the Portable Scanner']);

  const bare = createDialogueSemantics({ extendedRoles: false }).createConversation('multiword-topic');
  bare.turn(identify('Scanner', 'the', 'Portable'));
  assert.deepEqual(earlierTopics(bare.turn(interrogative)), []);

  const other = runtime.createConversation('other-multiword-topic');
  other.turn(identify('Scanner', 'an', 'Industrial'));
  assert.deepEqual(earlierTopics(other.turn(interrogative)).map(wire => attrFirst(wire, 'entity')), ['an Industrial Scanner']);
});

test('extended grammar excludes quoted text, unattached and competing pronouns, and mismatched topic readings', () => {
  const negativeTargets = [
    { ...interrogative, text: '“When did you buy it?”' },
    reading('Is it expensive?', '@q syntax.clause form=interrogative verb="Is" subject=$it modifier="expensive"', '@it syntax.nominal head="it"'),
    reading('When did you buy it? Can you trade it?',
      '@q syntax.clause form=interrogative modifier="When" auxiliary="did" verb="buy" subject=$you complement=$it',
      '@you syntax.nominal head="you"', '@it syntax.nominal head="it"',
      '@q2 syntax.clause form=interrogative auxiliary="Can" verb="trade" subject=$you2 complement=$it2',
      '@you2 syntax.nominal head="you"', '@it2 syntax.nominal head="it"'),
    { ...interrogative, parse: { sop: interrogative.parse.sop.replace('subject=$you complement=$it', 'subject=$you') } },
  ];
  for (const [index, target] of negativeTargets.entries()) {
    const conversation = runtime.createConversation('ineligible-' + index);
    conversation.turn(identify('Scanner', 'the', 'Portable'));
    assert.deepEqual(earlierTopics(conversation.turn(target)), []);
  }
  const crossed = runtime.createConversation('crossed-reading');
  crossed.turn({ ...identify('Scanner', 'the', 'Portable'), text: 'What is the Salvaged Scanner?' });
  assert.deepEqual(earlierTopics(crossed.turn(interrogative)), []);
});

test('production stage worlds leave the offline dialogue rules disabled', () => {
  const { program: [{ stage }] } = compileWireProgram(null, 'syntax_to_semantics');
  assert.ok(stage.ruleWorlds.every(path => !path.startsWith('syntax-to-semantics/dialogue-')));
});
