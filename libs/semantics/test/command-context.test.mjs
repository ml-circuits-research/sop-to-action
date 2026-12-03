import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { openConversationHistory } from '../../memory/src/history.mjs';
import { historyTurnInput, parseHistoryPolicy } from '../../memory/src/history-input.mjs';
import { sessionFrame } from '../../memory/src/session-frame.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../src/interpret-legacy-goals.mjs';
import { sessionEvidenceReader } from '../src/session-memory.mjs';
import { projectCommandCandidates, projectCommandRoles, semanticGoalCircuits } from '../src/index.mjs';

const read = (text, sop) => ({ text, parse: { sop } });
const opening = read('Describe Portugal.', '@c syntax.clause form=imperative verb="Describe" complement=$n\n@n syntax.nominal head="Portugal"');
const neutral = read('Hello.', '');
function command(verb, object) {
  return read(verb + ' ' + object + '.', '@c syntax.clause form=imperative verb=' + JSON.stringify(verb)
    + ' complement=$n\n@n syntax.nominal head=' + JSON.stringify(object));
}

function summaryOf(head, determiner) {
  const nominal = '@n syntax.nominal head=' + JSON.stringify(head)
    + (determiner ? ' dependent=' + JSON.stringify(determiner) : '');
  return read('Summarize ' + [determiner, head].filter(Boolean).join(' ') + '.',
    '@c syntax.clause form=imperative verb="Summarize" complement=$n\n' + nominal);
}

const { validator, program } = compileWireProgram(null);
const carryTypes = new Set(program.flatMap(({ stage }) => [...stage.carryTypes]));
const policyFile = new URL('../../../knowledge/preferences/defaults/session-history.sop', import.meta.url);
const policy = parseHistoryPolicy(readFileSync(policyFile, 'utf8'), validator, carryTypes);
const artifact = '@draft session.artifact kind=note turn=1 text="A note about the harvest." evidence_id="source.note" reply_id="reply.note"';
const subject = '@subject session.focus kind=description relation=description entity="Canada" turn=1 result_id="result.canada"';
const barrier = '@stop session.history_boundary turn=2 source_id="new.topic"';
function save(history, sessionId, turn, sop) {
  const outputs = new Map(parseSop(sop).map(wire => [wire.id, wire]));
  history.append(sessionId, turn, sessionFrame(outputs, turn, validator));
}
function project(conversation, request, focus) {
  const current = conversation.turn({ ...request, focus });
  const [goal] = semanticGoalCircuits(projectCommandRoles(projectCommandCandidates(current.semantics.wires)));
  assert.ok(goal, 'the user request survives independently of contextual options');
  const result = interpretLegacySemanticGoals(current.semantics.wires, { strategy: 'evidence-first' });
  const [preferred] = result.goalCircuits;
  const [root] = result.roots;
  const grouping = preferred.get(attrFirst(root, 'grouping'));
  assert.equal(grouping.type, 'sem.command_goal_grouping');
  assert.equal(attrFirst(grouping, 'mode'), 'evidence_first');
  assert.deepEqual(preferred.byType('sem.command_port'), goal.byType('sem.command_port'));
  const context = goal.byType('sem.command_role_context_option');
  assert.deepEqual(preferred.byType('sem.command_role_context_option'), context);
  assert.deepEqual(preferred.byType('sem.command_role_open'), []);
  if (context.length) {
    assert.deepEqual(preferred.byType('sem.command_role_candidate').map(wire => wire.id),
      [...new Set(context.map(option => attrFirst(option, 'assignment')))]);
    for (const option of context) {
      for (const slot of ['source', 'witness']) {
        const id = attrFirst(option, slot);
        assert.deepEqual(preferred.get(id), goal.get(id));
      }
    }
  } else {
    assert.deepEqual(preferred.byType('sem.command_frame_candidate'), []);
  }
  return goal;
}

for (const storage of ['memory', 'sqlite']) {
  test(storage + ' offers only the retained source licensed for this pronoun and event role', t => {
    const dir = mkdtempSync(join(tmpdir(), 'command-context-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const open = () => openConversationHistory({ storage, path: join(dir, 'conversation.sqlite') });
    let history = open();
    t.after(() => history.close());
    for (const session of ['active', 'reset']) {
      save(history, session, 1, artifact + '\n' + subject);
      save(history, session, 2, session === 'reset' ? barrier : '');
    }
    if (storage === 'sqlite') {
      history.close();
      history = open();
    }
    const runtime = createDialogueSemantics({ knowledgeStore: null });
    t.after(() => runtime.close());
    function scenario(session, verb, object, request = command(verb, object)) {
      const conversation = runtime.createConversation(session);
      conversation.turn(neutral);
      conversation.turn(neutral);
      const remembered = historyTurnInput({ history, sessionId: session, policy, carryTypes, validator });
      assert.equal(remembered.number, 3);
      return project(conversation, request, remembered.wires);
    }
    for (const [verb, expected] of [['Translate', 'session.artifact'], ['Rewrite', 'session.artifact'], ['Find', 'session.focus']]) {
      const goal = scenario('active', verb, 'it');
      const options = goal.byType('sem.command_role_context_option');
      assert.equal(options.length, 1);
      const source = goal.get(attrFirst(options[0], 'source'));
      assert.equal(source.type, expected);
      const witness = goal.get(attrFirst(options[0], 'witness'));
      assert.equal(attrFirst(witness, 'member'), source.id);
      assert.equal(attrFirst(witness, 'current_turn'), '3');
      assert.equal(goal.get(attrFirst(witness, 'view')).type, 'session.history_view');
      assert.equal(scenario('reset', verb, 'it').byType('sem.command_role_context_option').length, 0);
    }
    const withLanguage = scenario('active', 'Translate', 'it', read('Translate it into French.',
      '@c syntax.clause form=imperative verb="Translate" complement=$n\n'
      + '@n syntax.nominal head="it"\n@language syntax.nominal head="French"\n'
      + '@into syntax.relation from=$c to=$language marker="into"'));
    assert.equal(withLanguage.byType('sem.command_role_candidate').length, 2);
    assert.equal(scenario('active', 'Translate', 'grain').byType('sem.command_role_context_option').length, 0);
    assert.equal(scenario('active', 'Create', 'it').byType('sem.command_role_context_option').length, 0);
  });
}

test('the same referential role cites its conversation topic, with an unresolved option when history is absent', t => {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => runtime.close());
  const previous = runtime.createConversation('with-history');
  previous.turn(opening);
  const request = command('Find', 'it');
  const goal = project(previous, request, []);
  const options = goal.byType('sem.command_role_context_option');
  assert.equal(options.length, 1);
  const topic = goal.get(attrFirst(options[0], 'source'));
  assert.equal(attrFirst(topic, 'entity'), 'Portugal');
  assert.equal(previous.resolve(attrFirst(topic, 'source_id')).type, 'sem.dialogue_topic');
  assert.equal(project(runtime.createConversation('empty'), request, []).byType('sem.command_role_context_option').length, 0);
});

for (const storage of ['memory', 'sqlite']) {
  test(storage + ' resolves from a resumed session on demand without replaying its old turns', t => {
    const dir = mkdtempSync(join(tmpdir(), 'resume-semantics-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const open = () => openConversationHistory({ storage, path: join(dir, 'history.sqlite') });
    let history = open();
    t.after(() => history.close());
    save(history, 'active', 1, artifact + '\n' + subject);
    save(history, 'active', 2, '');
    save(history, 'reset', 1, artifact);
    save(history, 'reset', 2, barrier);
    save(history, 'past-reset', 1, artifact);
    save(history, 'past-reset', 2, barrier);
    save(history, 'past-reset', 3, '');
    save(history, 'neutral-only', 1, '');
    save(history, 'direct', 1, artifact);
    save(history, 'moving-frontier', 1, '');
    if (storage === 'sqlite') {
      history.close();
      history = open();
    }
    let frameReads = 0;
    const runtime = createDialogueSemantics({ knowledgeStore: null, historyStore: {
      nextTurn: history.nextTurn,
      latest(session, options) {
        frameReads++;
        const frame = history.latest(session, options);
        if (session === 'moving-frontier') save(history, session, 2, artifact.replace('turn=1', 'turn=2'));
        return frame;
      },
      latestOfType(...args) { frameReads++; return history.latestOfType(...args); },
    } });
    t.after(() => runtime.close());
    const conversation = runtime.createConversation('active');
    const literal = conversation.turn(command('Find', 'grain'));
    assert.equal(attrFirst(literal.message, 'round'), '3');
    assert.deepEqual(literal.sessionMemory, []);
    assert.equal(frameReads, 0);
    const resumed = conversation.turn(command('Translate', 'it'));
    const [goal] = interpretLegacySemanticGoals(resumed.semantics.wires, { strategy: 'evidence-first' }).goalCircuits;
    const [option] = goal.byType('sem.command_role_context_option');
    assert.equal(attrFirst(goal.get(attrFirst(option, 'source')), 'text'), 'A note about the harvest.');
    assert.equal(frameReads, 1 + policy.barrierTypes.length + policy.carryTypes.length);
    const receipt = resumed.sessionMemory.find(wire => wire.type === 'session.semantic_memory_read');
    assert.equal(attrFirst(receipt, 'turn'), '4');
    assert.equal(attrFirst(receipt, 'status'), 'available');
    assert.equal(attrFirst(receipt, 'frontier_turn'), '2');
    assert.equal(attrFirst(receipt, 'source_turn'), '1');
    assert.equal(attrFirst(receipt, 'barrier_turn'), undefined);
    const archivedReceipt = conversation.readCircuit(resumed.semantics.id).sessionMemory.at(-1);
    assert.deepEqual(conversation.resolve(archivedReceipt.id), archivedReceipt);
    assert.equal(attrFirst(archivedReceipt, 'source_turn'), '1');
    for (const id of attrValues(archivedReceipt, 'request')) {
      const request = conversation.resolve(id);
      assert.equal(request.type, 'session.semantic_memory_request');
      assert.ok(conversation.resolve(attrFirst(request, 'owner')));
    }
    for (const id of attrValues(archivedReceipt, 'input')) assert.ok(conversation.resolve(id));
    for (const demand of resumed.sessionMemory.filter(wire => wire.type === 'session.semantic_memory_request')) {
      assert.ok(resumed.semantics.wires.some(wire => wire.id === attrFirst(demand, 'owner')));
    }
    assert.equal(frameReads, 1 + policy.barrierTypes.length + policy.carryTypes.length);
    const readCount = frameReads;
    conversation.turn({ ...command('Find', 'it'), history: 'none' });
    conversation.turn({ ...command('Find', 'it'), focus: [] });
    assert.equal(frameReads, readCount);
    for (const [key, status, frontier, boundary] of [
      ['reset', 'blocked_by_topic_boundary', '2', '2'],
      ['past-reset', 'blocked_by_topic_boundary', '3', '2'],
      ['neutral-only', 'no_eligible_frame', '1', undefined],
      ['another-session', 'no_earlier_frame', undefined, undefined],
    ]) {
      const reader = runtime.createConversation(key);
      const turn = reader.turn(command('Translate', 'it'));
      const result = interpretLegacySemanticGoals(turn.semantics.wires, { strategy: 'evidence-first' });
      assert.equal(result.roots.length, 1);
      assert.equal(result.goalCircuits[0].byType('sem.command_role_context_option').length, 0);
      const receipt = reader.readCircuit(turn.semantics.id).sessionMemory.at(-1);
      assert.deepEqual(reader.resolve(receipt.id), receipt);
      assert.equal(attrFirst(receipt, 'status'), status);
      assert.equal(attrFirst(receipt, 'frontier_turn'), frontier);
      assert.equal(attrFirst(receipt, 'barrier_turn'), boundary);
      assert.equal(attrFirst(receipt, 'barrier_source_id'), boundary ? 'new.topic' : undefined);
      assert.equal(attrFirst(receipt, 'source_turn'), undefined);
      assert.deepEqual(attrValues(receipt, 'input'), []);
      assert.equal(turn.semantics.wires.some(wire => wire.id.startsWith('carry.')), false);
    }
    const direct = runtime.createConversation('direct').turn(command('Translate', 'it'));
    const directReceipt = direct.sessionMemory.at(-1);
    assert.equal(attrFirst(directReceipt, 'status'), 'available');
    assert.equal(attrFirst(directReceipt, 'frontier_turn'), '1');
    assert.equal(attrFirst(directReceipt, 'source_turn'), '1');
    assert.deepEqual(attrValues(directReceipt, 'input'), ['carry.1.draft']);

    const revision = runtime.createConversation('direct');
    const beforeRevisions = frameReads;
    for (const input of [summaryOf('Neptune'), summaryOf('recipe', 'a')]) {
      const turn = revision.turn(input);
      assert.ok(turn.semantics.wires.some(wire => wire.type === 'sem.artifact_request'));
      assert.deepEqual(turn.sessionMemory, []);
      assert.equal(frameReads, beforeRevisions);
    }
    const quoted = revision.turn({ text: 'Find “it”.', parse: command('Find', 'it').parse });
    assert.ok(quoted.semantics.wires.some(wire => wire.type === 'sem.mention'));
    assert.deepEqual(quoted.sessionMemory, []);
    assert.equal(frameReads, beforeRevisions);
    const targets = [summaryOf('note', 'the'), summaryOf('text', 'the'), ...['it', 'this', 'that'].map(head => summaryOf(head))];
    for (const [index, input] of targets.entries()) {
      const turn = revision.turn(input);
      const receipt = turn.sessionMemory.at(-1);
      assert.equal(attrFirst(receipt, 'source_turn'), '1');
      assert.deepEqual(attrValues(receipt, 'input'), ['carry.1.draft', 'session.history_view']);
      const requestIds = attrValues(receipt, 'request');
      assert.equal(requestIds.length, 1);
      const request = turn.sessionMemory.find(wire => wire.id === requestIds[0]);
      const owner = turn.semantics.wires.find(wire => wire.id === attrFirst(request, 'owner'));
      assert.equal(owner?.type, 'sem.artifact_request');
      const artifactReference = turn.semantics.wires.find(wire => wire.type === 'sem.artifact_reference');
      assert.equal(attrFirst(artifactReference, 'artifact'), 'carry.1.draft');
      assert.equal(frameReads, beforeRevisions + index + 1);
    }

    const moving = runtime.createConversation('moving-frontier');
    moving.turn(neutral);
    const snapshot = moving.turn(command('Translate', 'it')).sessionMemory.at(-1);
    assert.equal(attrFirst(snapshot, 'turn'), '3');
    assert.equal(attrFirst(snapshot, 'frontier_turn'), '1');
    assert.equal(attrFirst(snapshot, 'status'), 'no_eligible_frame');
    assert.equal(history.nextTurn('moving-frontier'), 3);
    // A newer external writer can advance the same persisted session while a
    // local reader still owns its earlier turn. That turn must not see the future.
    const earlier = runtime.createConversation('active');
    save(history, 'active', 3, barrier.replace('turn=2', 'turn=3'));
    const past = earlier.turn(command('Find', 'it'));
    assert.equal(attrFirst(past.message, 'round'), '3');
    assert.equal(attrFirst(past.sessionMemory.at(-1), 'status'), 'available');
    const next = earlier.turn(command('Find', 'it'));
    assert.equal(attrFirst(next.sessionMemory.at(-1), 'status'), 'blocked_by_topic_boundary');
    assert.equal(attrFirst(next.sessionMemory.at(-1), 'barrier_turn'), '3');
    runtime.close();
    assert.equal(history.nextTurn('active'), 4);
  });
}

test('committed reference and artifact bindings satisfy their demand before a history read', t => {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => runtime.close());
  let frameReads = 0;
  const readMemory = sessionEvidenceReader({
    latest() { frameReads++; },
    latestOfType() { frameReads++; },
  }, validator, new Map(program.map(({ stage }) => [stage.name, stage])));
  const question = read('What is its capital?', [
    '@wh syntax.nominal head="What"',
    '@property syntax.nominal dependent="its" head="capital"',
    '@q syntax.clause form=interrogative verb="is" subject=$property complement=$wh',
  ].join('\n'));
  const conversation = runtime.createConversation('commit-reference');
  conversation.turn(neutral);
  const bound = conversation.turn({ ...question, focus: parseSop(subject) });
  assert.ok(bound.semantics.wires.some(wire => wire.type === 'sem.resolution_state' && attrFirst(wire, 'status') === 'bound'));
  assert.deepEqual(readMemory(bound.semantics.wires, 'commit-reference', 2), { trace: [], carried: [] });

  const revision = runtime.createConversation('commit-artifact');
  revision.turn(neutral);
  const selected = revision.turn({ ...summaryOf('note', 'the'), focus: parseSop(artifact) });
  assert.ok(selected.semantics.wires.some(wire => wire.type === 'sem.artifact_reference'));
  assert.deepEqual(readMemory(selected.semantics.wires, 'commit-artifact', 2), { trace: [], carried: [] });
  assert.equal(frameReads, 0);
});
