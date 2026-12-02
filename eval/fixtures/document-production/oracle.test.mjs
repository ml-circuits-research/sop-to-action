import assert from 'node:assert/strict';
import test from 'node:test';
import { inspect } from './oracle.mjs';
import { readPanel } from './panels.mjs';

test('utility requires the shipment deadline and rejects a copy of the brief', () => {
  const row = readPanel('held-out').rows.find(row => row.id === 'supply-email');
  const reply = 'To: the supplier\n\nCould you ship three replacement filters by Thursday as requested?';
  assert.equal(inspect(row, { reply }).utility, true);
  assert.equal(inspect(row, { reply: reply.replace('by Thursday', 'for our order') }).utility, false);
  assert.equal(inspect(row, { reply: row.text }).utility, false);
  const echoedObligation = 'To: the supplier\n\n' + row.goal.roles.obligation[0] + '.';
  assert.equal(inspect(row, { reply: echoedObligation }).utility, false);
});

test('public body fidelity preserves CRLF and remains independent of execution evidence', () => {
  const row = readPanel('capability').rows.find(row => row.id === 'literal-template');
  const reply = 'Dear Mina,\n\n' + row.exactBody;
  const score = inspect(row, { reply });
  assert.equal(score.fidelity, true);
  assert.equal(score.utility, true);
  assert.equal(score.delivered, false);
  assert.equal(inspect(row, { reply: reply.replace('\r\n', '\n') }).fidelity, false);
  assert.equal(inspect(row, { reply: reply + '\nCall me later.' }).fidelity, false);
});

test('a runtime error leaves scored dimensions in the denominator', () => {
  const row = readPanel('capability').rows.find(row => row.id === 'literal-template');
  const score = inspect(row, { error: 'fixture error' });
  assert.equal(score.delivered, false);
  assert.equal(score.fidelity, false);
  assert.deepEqual(score.roles, { audience: [false], body: [false] });
});

test('malformed-body inactivity and source opacity are independent', () => {
  const row = readPanel('quote-transfer').rows.find(row => row.id === 'missing-close-quote');
  assert.equal(inspect(row, { reply: 'Unavailable.' }).malformedOpaque, true);
  const clause = { id: 'clause', type: 'syntax.clause', attrs: {} };
  const span = { id: 'span', type: 'turn.lexical_span', attrs: { end: [String(row.text.length)] } };
  const score = inspect(row, { reply: 'Unavailable.', circuit: [clause, span] });
  assert.equal(score.blocked, true);
  assert.equal(score.malformedOpaque, false);
});
