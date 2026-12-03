import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ConversationTurnConflict, openConversationHistory } from '../libs/memory/src/history.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const repository = fileURLToPath(new URL('../', import.meta.url));
const cli = fileURLToPath(new URL('../demo-chat/cli.mjs', import.meta.url));
const description = [
  '@what syntax.nominal head="What"',
  '@question syntax.clause form=interrogative verb="is" subject=$entity complement=$what',
  '@entity syntax.nominal head="France"',
].join('\n');
const records = parseSop([
  '@france kb.record label="France" relation=description value="Description of France." source=fixture source_id="fixture:france"',
  '@portugal kb.record label="Portugal" relation=description value="Description of Portugal." source=fixture source_id="fixture:portugal"',
].join('\n'));

function historyPath(t) {
  const directory = mkdtempSync(join(repository, '.session-history-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'history.sqlite');
}

const number = turn => Number(attrFirst(turn.circuit.get('turn.context'), 'number'));
const override = (session, text, syntax = '') => session.turn(text, { syntaxSopOverride: syntax });

test('named sessions reopen SQLite with a whole prior frame and anonymous sessions stay isolated', async (t) => {
  const path = historyPath(t);
  const options = { storage: 'memory', records, nluReader: { name: 'fixture' }, historyPath: path };
  const first = await createSynthesizer(options);
  try {
    const session = first.createSession({ sessionId: 'alpha' });
    const initial = await override(session, 'What is France?', description);
    assert.equal(number(initial), 1);
    assert.equal(initial.reply, 'Description of France.');
    assert.equal(number(await override(session, 'Hello.')), 2);
    assert.equal(number(await override(first.createSession({ sessionId: 'beta' }), 'Hello.')), 1);
    assert.equal(number(await override(first.createSession(), 'Hello.')), 1);
  } finally { await first.close(); }

  const reopened = await createSynthesizer(options);
  try {
    const session = reopened.createSession({ sessionId: 'alpha' });
    const resumed = await override(session, 'Hello again.');
    assert.equal(number(resumed), 3);
    const view = resumed.circuit.get('session.history_view');
    assert.deepEqual(['source_turn', 'current_turn'].map(field => attrFirst(view, field)), ['1', '3']);
    const stored = openConversationHistory({ storage: 'sqlite', path });
    try {
      const original = stored.latestOfType('alpha', 'session.focus');
      assert.equal(original.turn, 1);
      assert.deepEqual(attrValues(view, 'input'), original.wires.map(({ id }) => id));
      assert.deepEqual(attrValues(view, 'input').map(id => resumed.circuit.get(id)), original.wires);
      assert.equal(stored.latest('beta').turn, 1);
      assert.equal(stored.latest('default'), null);
    } finally { stored.close(); }

    assert.equal(number(await override(session, 'What is Portugal?', description.replace('France', 'Portugal'))), 4);
    assert.equal(number(await override(session, 'Hello.')), 5);
    const latest = await override(session, 'Hello again.');
    const latestView = latest.circuit.get('session.history_view');
    assert.equal(number(latest), 6);
    assert.equal(attrFirst(latestView, 'source_turn'), '4');
    assert.ok(attrValues(latestView, 'input').every(id => id.startsWith('carry.4.')));
    assert.ok(latest.circuit.wires.every(({ id }) => !id.startsWith('carry.1.')));
    assert.equal(number(await override(reopened.createSession({ sessionId: 'beta' }), 'Hello.')), 2);
  } finally { await reopened.close(); }
});

test('a stale SQLite writer rejects without advancing or replaying and can retry a new turn', async (t) => {
  const path = historyPath(t);
  let release;
  let entered;
  let reads = 0;
  const started = new Promise(resolve => { entered = resolve; });
  const pending = new Promise(resolve => { release = resolve; });
  const delayedReader = { name: 'delayed', async parse() {
    reads++;
    entered();
    await pending;
    return { sop: '' };
  } };
  const slow = await createSynthesizer({ storage: 'memory', historyPath: path, nluReader: delayedReader });
  const fast = await createSynthesizer({ storage: 'memory', historyPath: path, nluReader: { name: 'fixture' } });
  try {
    const first = slow.createSession({ sessionId: 'concurrent' });
    const second = fast.createSession({ sessionId: 'concurrent' });
    const stale = first.turn('Delayed.');
    await started;
    const rejected = assert.rejects(stale, error => error instanceof ConversationTurnConflict
      && error.requestedTurn === 1 && error.nextTurn === 2);
    assert.equal(number(await override(second, 'Completed first.')), 1);
    release();
    await rejected;
    assert.equal(reads, 1);
    assert.equal(number(await first.turn('Retry.')), 2);
    assert.equal(reads, 2);
  } finally {
    release();
    await slow.close();
    await fast.close();
  }
});

test('CLI requires paired history flags and rejects the same knowledge and history database', () => {
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd: repository });
  const help = run('--help');
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /--session ID --history-db FILE/u);
  for (const args of [['--session', 'named'], ['--history-db', 'history.sqlite']]) {
    const result = run(...args);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Provide both --session ID and --history-db FILE/u);
  }
  const shared = run('--session', 'named', '--db', 'same.sqlite', '--history-db', './same.sqlite');
  assert.notEqual(shared.status, 0);
  assert.match(shared.stderr, /separate database/u);
});
