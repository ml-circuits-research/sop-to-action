import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { openConversationHistory, ConversationTurnConflict } from '../../memory/src/history.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { createNativeSemanticSession } from '../src/native-session.mjs';

const earlier = parseSop('@n syntax.nominal head="sensor"\n@c syntax.clause form=declarative subject=$n verb="failed"');
const later = parseSop('@n syntax.nominal head="it"\n@c syntax.clause form=imperative complement=$n verb="replace"');
const ask = (session, position) => session.turn({ position, speaker: 'user', syntax: later });
const browserPack = new URL('../../../knowledge/data/browser.sqlite', import.meta.url);

test('a reopened native session can support a property owner with a knowledge graph edge', {
  skip: !existsSync(browserPack),
}, t => {
  const directory = mkdtempSync(join(tmpdir(), 'native-graph-history-'));
  const path = join(directory, 'session.sqlite');
  const knowledgeStore = openKnowledgeStore({ path: browserPack });
  let history = openConversationHistory({ storage: 'sqlite', path });
  t.after(() => { history.close(); knowledgeStore.close(); rmSync(directory, { recursive: true, force: true }); });
  const open = () => createNativeSemanticSession({ history, sessionId: 'reference', knowledgeStore });
  open().turn({ position: 1, speaker: 'assistant',
    syntax: parseSop('@n syntax.nominal head="Portuguese Republic"\n@c syntax.clause form=declarative subject=$n verb="joined"') });
  history.close();
  history = openConversationHistory({ storage: 'sqlite', path });
  const result = open().turn({ position: 2, speaker: 'user', syntax: parseSop(`
    @c syntax.clause form=interrogative verb="is" subject=$property complement=$q
    @q syntax.nominal head="What"
    @property syntax.nominal head="capital"
    @owner syntax.nominal head="it"
    @relation syntax.relation from=$property to=$owner marker="of"
  `) });
  assert.deepEqual(result.session.positionsRead, [1]);
  assert.equal(attrFirst(result.relationRequests[0], 'origin'), 'history');
  assert.equal(attrFirst(result.relationAssessments[0], 'status'), 'supported');
  for (const proof of result.relationEvidence) {
    const edge = result.goalCircuits[0].get(attrFirst(proof, 'edge'));
    assert.equal(attrFirst(edge, 'predicate'), 'http://www.wikidata.org/prop/direct/P36');
    assert.equal(attrFirst(edge, 'subject'), 'http://www.wikidata.org/entity/Q45');
  }
  assert.ok(result.relationEvidence.length);
});

for (const storage of ['memory', 'sqlite']) {
  test(storage + ' retrieves native participants on demand from the same session', t => {
    const directory = mkdtempSync(join(tmpdir(), 'olivaw-native-history-'));
    const options = { storage, path: join(directory, 'history.sqlite') };
    let history = openConversationHistory(options);
    t.after(() => { history.close(); rmSync(directory, { recursive: true, force: true }); });
    const session = id => createNativeSemanticSession({ history, sessionId: id });
    const first = session('work').turn({ position: 1, speaker: 'assistant', syntax: earlier });
    assert.deepEqual(first.session.positionsRead, []);
    if (storage === 'sqlite') {
      history.close();
      history = openConversationHistory(options);
    }
    const result = ask(session('work'), 2);
    assert.deepEqual(result.session.positionsRead, [1]);
    assert.equal(result.participantOptions.length, 1);
    const option = result.participantOptions[0];
    const nominal = result.circuit.get(attrFirst(option, 'nominal'));
    assert.equal(attrFirst(nominal, 'head'), 'sensor');
    const origin = result.circuit.get(attrFirst(option, 'frame'));
    assert.equal(attrFirst(origin, 'speaker'), 'assistant');
    assert.equal(attrFirst(origin, 'key'), first.session.frame);
    assert.deepEqual(ask(session('elsewhere'), 1).participantOptions, []);
    assert.throws(() => ask(session('work'), 2), ConversationTurnConflict);
    assert.equal(session('work').nextPosition(), 3);
  });
}

test('rejected frames do not advance the session and its SOP retrieval window is observable', t => {
  const history = openConversationHistory();
  t.after(() => history.close());
  const [windowPolicy] = parseSop('@one session.syntax_window frames=1');
  const session = createNativeSemanticSession({ history, sessionId: 'bench', windowPolicy });
  assert.throws(() => session.turn({ position: 1, speaker: 'user', syntax: earlier,
    get text() { throw new Error('unexpected access'); } }), /accept only/);
  assert.throws(() => session.turn({ position: 1, speaker: 'user',
    syntax: parseSop('@n syntax.nominal head="it"\n@c syntax.clause form=imperative complement=$missing') }));
  assert.equal(session.nextPosition(), 1);
  session.turn({ position: 1, speaker: 'user', syntax: earlier });
  session.turn({ position: 2, speaker: 'assistant', syntax: [] });
  const result = ask(session, 3);
  assert.deepEqual(result.session.positionsRead, [2]);
  assert.deepEqual(result.participantOptions, []);
  assert.deepEqual(result.session.windowPolicy, windowPolicy);
});

test('native strategy selection is honored with memory-only or graph-enriched turns', t => {
  const history = openConversationHistory();
  t.after(() => history.close());
  const syntax = parseSop(`
    @command syntax.clause form=imperative verb="adjust" complement=$ref
    @ref syntax.nominal head="it"
    @condition syntax.relation marker="after" from=$command to=$event
    @event syntax.clause form=declarative verb="warms" subject=$subject
    @subject syntax.nominal head="radiator"
  `);
  for (const [index, knowledgeStore] of [undefined, { graphAvailable: false }].entries()) {
    const session = strategy => createNativeSemanticSession({ history, sessionId: index + '-' + strategy,
      strategy, knowledgeStore }).turn({ syntax, position: 1, speaker: 'user' });
    const actual = session(undefined);
    const control = session('syntax-only-unlinked');
    assert.equal(actual.strategy, 'syntax-only');
    assert.equal(control.strategy, 'syntax-only-unlinked');
    assert.deepEqual(actual.roots, control.roots);
    assert.ok(actual.participantOptions.some(wire => attrFirst(wire, 'context_relation') === 'condition'));
    assert.ok(control.participantOptions.every(wire => !attrFirst(wire, 'context_relation')));
  }
  assert.throws(() => createNativeSemanticSession({ history, sessionId: 'unused', strategy: 'missing' }),
    /Unknown native semantic strategy/u);
});

test('session record lookup follows a retained name and preserves unresolved evidence in its goal', t => {
  const [record] = parseSop('@fixture.person kb.record label="Tavia Orr" relation=description value="A musician." source=fixtures source_id="fixture:named-person"');
  const knowledgeStore = openKnowledgeStore({ storage: 'memory', records: [record] });
  const history = openConversationHistory();
  t.after(() => { history.close(); knowledgeStore.close(); });
  const session = createNativeSemanticSession({ sessionId: 'concert', knowledgeStore, history });
  session.turn({ position: 1, speaker: 'assistant', syntax: parseSop(
    '@c syntax.clause form=declarative subject=$n verb="appeared"\n@n syntax.nominal head="Tavia Orr"') });
  const syntax = parseSop('@q syntax.clause form=interrogative subject=$n complement=$who verb="are"\n@n syntax.nominal head="they"\n@who syntax.nominal head="Who"');
  const result = session.turn({ position: 2, speaker: 'user', syntax });
  assert.deepEqual(result.session.positionsRead, [1]);
  assert.equal(result.recordRequests.length, 1);
  assert.equal(attrFirst(result.recordRequests[0], 'origin'), 'history');
  assert.equal(result.recordEvidence.length, 1);
  assert.equal(attrFirst(result.recordEvidence[0], 'relevance'), 'unresolved');
  for (const wire of [record, ...result.recordEvidence, ...result.recordRequests, ...result.recordReceipts]) {
    assert.deepEqual(result.goalCircuits[0].get(wire.id), wire);
  }
  const other = createNativeSemanticSession({ sessionId: 'isolated', knowledgeStore, history });
  assert.deepEqual(other.turn({ position: 1, speaker: 'user', syntax }).recordRequests, []);
});

test('each goal has only its own descriptive query and witnessed records', t => {
  const history = openConversationHistory();
  const knowledgeStore = openKnowledgeStore({ storage: 'memory', records: parseSop(
    '@first kb.record label="Aster" relation=description value="One." source=fixtures source_id="fixture:first"\n@second kb.record label="Zinnia" relation=description value="Two." source=fixtures source_id="fixture:second"') });
  t.after(() => { history.close(); knowledgeStore.close(); });
  const syntax = parseSop(`
@c1 syntax.clause form=interrogative subject=$n1 complement=$q1 verb="is"
@n1 syntax.nominal head="Aster"
@q1 syntax.nominal head="What"
@c2 syntax.clause form=interrogative subject=$n2 complement=$q2 verb="is"
@n2 syntax.nominal head="Zinnia"
@q2 syntax.nominal head="What"`);
  const result = createNativeSemanticSession({ sessionId: 'flowers', history, knowledgeStore })
    .turn({ position: 1, speaker: 'user', syntax });
  assert.deepEqual(result.records.map(wire => wire.id).sort(), ['first', 'second']);
  assert.equal(result.goalCircuits.length, 2);
  for (const circuit of result.goalCircuits) {
    assert.equal(circuit.byType('kb.record').length, 1);
    const [scope] = circuit.byType('sem.native_record_scope');
    const topic = circuit.get(attrFirst(scope, 'topic'));
    assert.equal(attrFirst(circuit.byType('kb.record')[0], 'label'), attrFirst(topic, 'head'));
  }
});
