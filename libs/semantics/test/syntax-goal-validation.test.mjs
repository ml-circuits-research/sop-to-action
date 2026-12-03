import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';

const clause = '@command syntax.clause form=imperative verb="Calibrate"';

test('native mode synthesizes a collision-free textless identity and revalidates its output', () => {
  const input = parseSop(clause + '\n@syntax.turn.1 syntax.nominal head="sensor"');
  const result = interpretSemanticGoals(input);
  const turnId = attrFirst(result.roots[0], 'turn');
  assert.equal(turnId, 'syntax.turn.2');
  assert.equal(result.circuit.get('syntax.turn.1').type, 'syntax.nominal');
  assert.deepEqual(result.circuit.get(turnId), { id: turnId, type: 'turn.syntax_input', attrs: {} });
  assert.deepEqual(interpretSemanticGoals(result.circuit).circuit.wires, result.circuit.wires);

  const stale = structuredClone(result.circuit.wires);
  stale.find(wire => wire.type === 'sem.syntax_goal_candidate').attrs.observed_verb = ['"Different verb"'];
  assert.throws(() => interpretSemanticGoals(stale), /conflicting syntax-only goal projection/u);
  const syntheticIdCollision = { id: result.roots[0].id, type: 'syntax.nominal', attrs: { head: ['"sensor"'] } };
  assert.throws(() => interpretSemanticGoals([...input, syntheticIdCollision]), /Duplicate graph node id/u);
});

test('opaque turn attributes can be absent, while admitted context must be typed', () => {
  const input = parseSop(clause);
  for (const attrs of [undefined, null]) {
    const turn = { id: 'user-turn', type: 'turn.input', attrs };
    const result = interpretSemanticGoals([turn, ...input]);
    assert.deepEqual(result.circuit.get('user-turn'), { id: 'user-turn', type: 'turn.input', attrs: {} });
    assert.equal(attrFirst(result.roots[0], 'turn'), 'user-turn');
  }

  const context = parseSop('@ctx turn.context number=3\n@now dialogue.current speaker=user position=4 context=$ctx prior_round=2');
  const result = interpretSemanticGoals([...input, ...context]);
  assert.equal(result.goalCircuits[0].get('now').type, 'dialogue.current');
  assert.equal(attrFirst(result.goalCircuits[0].get('ctx'), 'number'), '3');
  for (const extra of [
    [{ id: 'bad', type: 'dialogue.current', attrs: null }],
    [{ id: 'bad', type: 'dialogue.current', attrs: { speaker: null } }],
    parseSop('@bad dialogue.current speaker="assistant"'),
    parseSop('@bad dialogue.current speaker=assistant context=$missing'),
    parseSop('@ctx turn.context number="bad"\n@current dialogue.current speaker=assistant context=$ctx'),
    parseSop('@bad turn.context'),
  ]) {
    assert.throws(() => interpretSemanticGoals([...input, ...extra]), TypeError);
  }
});

test('native mode rejects conflicting envelopes and incorrectly typed grammar atoms', () => {
  const input = parseSop(clause);
  assert.throws(() => interpretSemanticGoals([...input, ...parseSop('@a turn.input\n@b turn.syntax_input')]), /one current turn/u);
  assert.throws(() => interpretSemanticGoals([...input, ...input]), /distinct .*addresses/u);
  assert.throws(() => interpretSemanticGoals(parseSop(clause.replace('form=imperative', 'form="imperative"'))), /Invalid syntax-only/u);
});

test('standalone semantics rejects raw carriers and old profiles before reading payloads', () => {
  const input = parseSop(clause);
  const prohibited = () => { throw new Error('Read a prohibited accessor'); };
  const rawTurn = { id: 'turn', type: 'turn.input', attrs: { get text() { return prohibited(); } } };
  const rawSpan = { id: 'span', type: 'turn.lexical_span', get attrs() { return prohibited(); } };
  const untypedRole = {
    id: 'current', type: 'dialogue.current',
    attrs: { speaker: ['user'], get transcript() { return prohibited(); } },
  };
  assert.throws(() => interpretSemanticGoals([rawTurn, ...input]), /Unsupported attribute at the syntax-only boundary/u);
  assert.throws(() => interpretSemanticGoals([rawSpan, ...input]), /Unsupported wire type at the syntax-only boundary/u);
  assert.throws(() => interpretSemanticGoals([untypedRole, ...input]), /Unsupported attribute at the syntax-only boundary/u);
  assert.throws(() => interpretSemanticGoals({ get wires() { return prohibited(); } }, { strategy: 'evidence-first' }),
    /Unknown native semantic strategy/u);
});
