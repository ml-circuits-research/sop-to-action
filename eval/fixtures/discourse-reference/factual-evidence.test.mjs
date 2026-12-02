import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { writeVal } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { fixtureStore, inspectSemantic } from './factual-evidence.mjs';

const raw = readFileSync(new URL('factual.json', import.meta.url), 'utf8');
const { rows, facts } = JSON.parse(raw);
const selection = rows.map(({ id, turns }) => ({ id, turns }));
const binding = {
  pool: 'authored-factual-discourse-reference', manifestDigest: digest(raw), percent: 100,
  sampleSeed: 'factual-discourse-reference-v1', nlu: 'brainvss',
};

test('verification follows source offsets, prior result and downstream edge', async () => {
  const reader = replaySyntaxReader(loadSyntaxSnapshot(new URL('factual.brainvss.json', import.meta.url)), selection, binding);
  const app = await createSynthesizer({ ...fixtureStore(facts), nluReader: reader });
  try {
    const session = app.createSession();
    const row = rows[0];
    const [prior, current] = [await session.turn(row.turns[0]), await session.turn(row.turns[1])];
    const fact = facts.find(item => item.id === row.lookup);
    const inspect = (previous, response) => inspectSemantic(row, [previous, response], facts, fact);
    const alter = (turn, type, field, value) => {
      const [wire] = turn.circuit.byType(type);
      assert.ok(wire, type);
      return { ...turn, circuit: new Circuit(turn.circuit.wires.map(item => item.id !== wire.id ? item : {
        ...item, attrs: { ...item.attrs, [field]: [value] },
      })) };
    };
    const result = inspect(prior, current);
    assert.equal(result.referent, 'bound_verified');
    assert.equal(result.jointCredit, true);
    assert.equal(result.currentTurnBindingVerified, true);
    for (const type of ['sem.mention', 'sem.reference_site', 'sem.candidate_license', 'sem.reference_candidate',
      'sem.reference', 'sem.candidate_set', 'sem.resolution_state']) {
      const changed = alter(current, type, 'turn', '$other.input');
      changed.circuit.addWire({ ...current.circuit.byType('turn.input')[0], id: 'other.input' });
      assert.equal(inspect(prior, changed).currentTurnBindingVerified, false, type);
      assert.equal(inspect(prior, alter(current, type, 'turn', '$invalid')).currentTurnBindingVerified, false, type);
    }
    assert.equal(inspect(prior, alter(current, 'turn.context', 'number', '1')).currentTurnBindingVerified, false);
    assert.equal(inspect(prior, alter(current, 'sem.candidate_set', 'span', '$wrong')).currentTurnBindingVerified, false);
    assert.equal(inspect(prior, alter(current, 'sem.resolution_state', 'basis', '$unrelated')).semanticCredit, false);
    assert.equal(inspect(prior, alter(current, 'sem.candidate_set', 'candidate', '$unrelated')).semanticCredit, false);
    const withoutState = new Circuit(current.circuit.wires.filter(wire => wire.type !== 'sem.resolution_state'));
    assert.equal(inspect(prior, { ...current, circuit: withoutState }).semanticCredit, false);
    assert.equal(inspect(prior, alter(current, 'sem.mention', 'span', '$unrelated')).semanticCredit, false);
    assert.equal(inspect(prior, alter(current, 'session.focus', 'result_id', writeVal('wrong', 'string'))).semanticCredit, false);
    assert.equal(inspect(alter(prior, 'turn.input', 'text', writeVal('Describe a different country.', 'string')), current).semanticCredit, false);
    const badEdge = inspect(prior, alter(current, 'kb.edge', 'object', writeVal('https://invalid.example/101', 'string')));
    assert.equal(badEdge.semanticCredit, true);
    assert.equal(badEdge.jointCredit, false);
    assert.equal(inspect(prior, alter(current, 'chat.reply', 'source', '$unrelated')).jointCredit, false);
  } finally {
    await app.close();
  }
});
