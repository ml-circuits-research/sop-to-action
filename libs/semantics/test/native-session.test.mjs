import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { openConversationHistory, ConversationTurnConflict } from '../../memory/src/history.mjs';
import { createNativeSemanticSession } from '../src/native-session.mjs';

const earlier = parseSop('@n syntax.nominal head="sensor"\n@c syntax.clause form=declarative subject=$n verb="failed"');
const later = parseSop('@n syntax.nominal head="it"\n@c syntax.clause form=imperative complement=$n verb="replace"');
const ask = (session, position) => session.turn({ position, speaker: 'user', syntax: later });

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
