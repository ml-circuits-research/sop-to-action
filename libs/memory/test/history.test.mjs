import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { Worker } from 'node:worker_threads';
import { parseSop } from '../../kernel/src/sop.mjs';
import { ConversationTurnConflict, openConversationHistory } from '../src/history.mjs';

function databasePath(t) {
  const directory = mkdtempSync(join(tmpdir(), 'conversation-history-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'frames.sqlite');
}

const older = parseSop(`
  @carry.1.focus session.focus evidence=$carry.1.evidence
  @carry.1.evidence session.evidence related=$carry.1.token
  @carry.1.token session.token label="First record"
`);
const newer = parseSop('@carry.2.preference session.preference style=brief');
const separate = parseSop('@carry.1.preference session.preference style=expanded');

for (const storage of ['memory', 'sqlite']) {
  test(storage + ' stores canonical frames and retrieves indexed matches without mixing turns or sessions', (t) => {
    const history = openConversationHistory({ storage, path: storage === 'sqlite' ? databasePath(t) : undefined });
    t.after(() => history.close());
    assert.equal(history.latest('alpha'), null);
    const sent = structuredClone(older);
    assert.deepEqual(history.append('alpha', 1, sent), { turn: 1, wires: older });
    sent[2].attrs.label[0] = '"changed by caller"';
    history.append('alpha', 2, newer);
    history.append('beta', 1, separate);
    history.append('alpha', 3, []);
    assert.deepEqual(history.latest('alpha'), { turn: 3, wires: [] });
    assert.deepEqual(history.latest('alpha', { beforeTurn: 3 }), { turn: 2, wires: newer });
    assert.deepEqual(history.latestOfType('alpha', 'session.focus'), { turn: 1, wires: older });
    assert.deepEqual(history.latestOfType('alpha', 'session.token'), { turn: 1, wires: older });
    assert.deepEqual(history.latestOfType('alpha', 'session.preference'), { turn: 2, wires: newer });
    assert.equal(history.latestOfType('alpha', 'session.preference', { beforeTurn: 2 }), null);
    assert.equal(history.latestOfType('beta', 'session.focus'), null);
    assert.deepEqual(history.latest('beta'), { turn: 1, wires: separate });
    const selected = history.latestOfType('alpha', 'session.focus');
    selected.wires[0].attrs.evidence[0] = '$wrong';
    assert.deepEqual(history.latestOfType('alpha', 'session.focus'), { turn: 1, wires: older });
  });

  test(storage + ' rejects malformed snapshots and stale or skipped turns without advancing the head', (t) => {
    const history = openConversationHistory({ storage, path: storage === 'sqlite' ? databasePath(t) : undefined });
    t.after(() => history.close());
    history.append('alpha', 1, older);
    assert.throws(() => history.append('alpha', 2, parseSop('@carry.2.focus session.focus ref=$carry.1.evidence')),
      /Uncarried reference/u);
    assert.throws(() => history.append('alpha', 2, [older[2], older[2]]), /Duplicate address/u);
    const bad = { id: 'fake', type: 'session.evidence', attrs: { label: ['atom extra=field'] } };
    assert.throws(() => history.append('alpha', 2, [bad]), /not losslessly serializable/u);
    assert.throws(() => history.append('alpha', 1, []), { name: 'ConversationTurnConflict', nextTurn: 2, requestedTurn: 1 });
    assert.throws(() => history.append('alpha', 3, []), { name: 'ConversationTurnConflict', nextTurn: 2, requestedTurn: 3 });
    assert.deepEqual(history.latest('alpha'), { turn: 1, wires: older });
    assert.equal(history.latestOfType('alpha', 'session.preference'), null);
    assert.deepEqual(history.append('alpha', 2, newer), { turn: 2, wires: newer });
    history.close();
    assert.throws(() => history.latest('alpha'), /closed/u);
  });
}

test('SQLite commits the frame and its type index atomically even when index insertion fails', (t) => {
  const path = databasePath(t);
  const history = openConversationHistory({ storage: 'sqlite', path });
  t.after(() => history.close());
  history.append('alpha', 1, older);

  const sqlite = new DatabaseSync(path);
  t.after(() => sqlite.close());
  sqlite.exec(`
    CREATE TRIGGER fail_test_insert BEFORE INSERT ON conversation_history_frame_types
    WHEN NEW.wire_type = 'session.preference'
    BEGIN SELECT RAISE(ABORT, 'fail after first type insert'); END;
  `);
  const mixed = parseSop('@okay session.note label="valid"\n@trigger session.preference style=brief');
  assert.throws(() => history.append('alpha', 2, mixed), /fail after first type insert/u);
  assert.deepEqual(history.latest('alpha'), { turn: 1, wires: older });
  assert.equal(history.latestOfType('alpha', 'session.note'), null);
  assert.equal(history.latestOfType('alpha', 'session.preference'), null);
  sqlite.exec('DROP TRIGGER fail_test_insert');
  history.append('alpha', 2, mixed);
  history.close();

  const reopened = openConversationHistory({ storage: 'sqlite', path });
  t.after(() => reopened.close());
  assert.deepEqual(reopened.latestOfType('alpha', 'session.note'), { turn: 2, wires: mixed });
  assert.deepEqual(reopened.latestOfType('alpha', 'session.focus'), { turn: 1, wires: older });
});

test('independent SQLite handles atomically claim the same next turn only once', async (t) => {
  const path = databasePath(t);
  const history = openConversationHistory({ storage: 'sqlite', path });
  t.after(() => history.close());
  history.append('alpha', 1, older);
  history.append('other', 1, separate);
  const release = new Int32Array(new SharedArrayBuffer(4));
  const code = `
    const { parentPort, workerData } = require('node:worker_threads');
    (async () => {
      const { openConversationHistory } = await import(workerData.provider);
      const history = openConversationHistory({ storage: 'sqlite', path: workerData.path });
      const revision = history.latest('alpha').turn + 1;
      parentPort.postMessage('ready');
      Atomics.wait(workerData.release, 0, 0);
      try {
        history.append('alpha', revision, [{ id: 'carry.2.note', type: 'session.note',
          attrs: { label: [JSON.stringify(workerData.label)] } }]);
        parentPort.postMessage({ outcome: 'committed', label: workerData.label });
      } catch (error) {
        parentPort.postMessage({ outcome: error.name, nextTurn: error.nextTurn });
      } finally {
        history.close();
      }
    })().catch(error => { throw error; });
  `;
  const contenders = ['one', 'two'].map(label => {
    const worker = new Worker(code, { eval: true, workerData: {
      path, release, label, provider: new URL('../src/history.mjs', import.meta.url).href,
    } });
    t.after(() => worker.terminate());
    const ready = new Promise((resolve, reject) => {
      worker.once('message', resolve);
      worker.once('error', reject);
    });
    const result = new Promise((resolve, reject) => {
      worker.on('message', message => { if (message !== 'ready') resolve(message); });
      worker.once('error', reject);
    });
    return { ready, result };
  });
  await Promise.all(contenders.map(contender => contender.ready));
  Atomics.store(release, 0, 1);
  Atomics.notify(release, 0);
  const outcomes = await Promise.all(contenders.map(contender => contender.result));
  assert.deepEqual(outcomes.map(value => value.outcome).sort(), ['ConversationTurnConflict', 'committed']);
  assert.equal(outcomes.find(value => value.outcome === 'ConversationTurnConflict').nextTurn, 3);
  const winner = outcomes.find(value => value.outcome === 'committed');
  assert.deepEqual(history.latest('alpha'), { turn: 2, wires: parseSop('@carry.2.note session.note label=' + JSON.stringify(winner.label)) });
  assert.deepEqual(history.latest('other'), { turn: 1, wires: separate });
  assert.ok(ConversationTurnConflict.prototype instanceof Error);
});
