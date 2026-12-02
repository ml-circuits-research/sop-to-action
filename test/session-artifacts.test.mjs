import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst } from '../src/core/sop.mjs';
import { loadGraphRules, runGraphProgram } from '../src/core/graph-rules.mjs';
import { commitWireTurn, materializeSessionInputs } from '../src/core/session-artifacts.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { commitTurnToSession } from '../src/rewriters/transforms.mjs';

function publishTurn(reply, status = 'ready') {
  return Circuit.fromSop(`
@goal plan.goal mode=rewrite kind=transform_text topic=orchard artifact=verbatim_artifact status=${status} intents=$intent steps=$step
@intent turn.intent kind=rewrite target=orchard
@step plan.step order=1 cap=text.rewrite status=${status === 'ready' ? 'done' : status} outputs=$output
@output text.artifact kind=rewrite_result text="Orchards need water." source_shard=text.rewrite origin=step
@finding solve.finding kind=rewrite_result text="Orchards need water." source_shard=text.rewrite artifact=$output
@discarded solve.finding kind=proofread_result text="The discarded artifact." source_shard=text.proofread
@selected discourse.move move=emit_artifact order=1 finding=$finding
@unused discourse.move move=emit_artifact order=2 finding=$discarded
@reply1 chat.reply text=${JSON.stringify(reply)} moves=$selected
  `);
}

function materialize(session, circuit = new Circuit()) {
  materializeSessionInputs({ circuit, ctx: { session }, wave: 0 });
  return circuit;
}

test('captures only delivered output and materializes an exact provenance link once', () => {
  const session = { history: [] };
  const circuit = publishTurn('Orchards need water.');
  const entry = commitTurnToSession(session, circuit, { text: 'Rewrite my sentence.' });
  assert.deepEqual(entry.lastArtifact, {
    kind: 'rewrite_result', text: 'Orchards need water.', sourceShard: 'text.rewrite',
    sourceWire: 'output', sourceGoal: 'goal', sourceTurn: 1, status: 'delivered',
  });
  assert.equal(entry.taskOutcome.status, 'delivered');
  assert.equal(entry.taskOutcome.target, 'orchard');
  assert.deepEqual(session.said, []);

  const next = materialize(session);
  materialize(session, next);
  const [prior] = next.byType('text.artifact');
  const [task] = next.byType('mem.task');
  assert.equal(next.byType('text.artifact').length, 1);
  assert.equal(next.byType('mem.task').length, 1);
  assert.equal(attrFirst(prior, 'origin'), 'prior');
  assert.equal(attrFirst(prior, 'source_turn'), '1');
  assert.equal(attrFirst(prior, 'source_goal'), 'goal');
  assert.equal(attrFirst(prior, 'source_wire'), 'output');
  assert.equal(attrFirst(task, 'artifact'), prior.id);
  assert.equal(attrFirst(task, 'request'), 'Rewrite my sentence.');
  assert.equal(attrFirst(task, 'intent'), 'rewrite');
  assert.equal(attrFirst(task, 'immediate'), 'true');
});

test('records blocked and undelivered tasks without substituting a prior or unspoken artifact', () => {
  const session = { history: [] };
  const original = publishTurn('Orchards need water.');
  commitTurnToSession(session, original, { text: 'A real request.' });
  const blocked = publishTurn('A different reply.', 'blocked');
  const failed = commitTurnToSession(session, blocked, { text: 'An unsupported request.' });
  assert.equal(failed.taskOutcome.status, 'blocked');
  assert.equal(failed.lastArtifact, undefined);
  const unused = publishTurn('The discarded artifact.');
  const undelivered = commitTurnToSession(session, unused, { text: 'An unanswered request.' });
  assert.equal(undelivered.taskOutcome.status, 'undelivered');
  assert.equal(undelivered.lastArtifact, undefined);
  const memory = materialize(session);
  const [current, older, delivered] = memory.byType('mem.task');
  assert.equal(attrFirst(current, 'status'), 'undelivered');
  assert.equal(attrFirst(current, 'immediate'), 'true');
  assert.equal(attrFirst(current, 'artifact'), undefined);
  assert.equal(attrFirst(older, 'status'), 'blocked');
  assert.equal(attrFirst(older, 'immediate'), 'false');
  assert.equal(attrFirst(delivered, 'artifact'), memory.byType('text.artifact')[0].id);
  assert.equal(attrFirst(delivered, 'immediate'), 'false');
});

test('distinct repeated turns carry new provenance while retrying the same circuit remains idempotent', () => {
  const session = {};
  const first = publishTurn('Orchards need water.');
  const second = publishTurn('Orchards need water.');
  const input = { text: 'Rewrite my sentence.' };
  commitTurnToSession(session, first, input);
  commitTurnToSession(session, first, input);
  commitTurnToSession(session, second, input);
  commitTurnToSession(session, first, input);
  assert.deepEqual(session.history.map((entry) => entry.lastArtifact.sourceTurn), [1, 2]);
  assert.deepEqual(session.history.map((entry) => entry.taskOutcome.sourceTurn), [1, 2]);
  assert.equal(session.lastArtifact.sourceTurn, 2);
});

test('reads legacy snapshots without promoting a stale session pointer or an unrelated recent reply', () => {
  const real = { kind: 'outline_result', text: '1. Plum\n2. Peaches', sourceShard: 'legacy' };
  const session = {
    lastArtifact: { kind: 'rewrite_result', text: 'Stale decoy.' },
    history: [
      { lastArtifact: real, task: { kind: 'outline', delivered: true }, userText: 'Outline it.' },
      { replyText: 'Unrelated discussion.' },
    ],
  };
  const copy = structuredClone(session);
  const memory = materialize(session);
  assert.deepEqual(session, copy);
  const prior = memory.byType('text.artifact')[0];
  assert.equal(attrFirst(prior, 'text'), real.text);
  assert.equal(attrFirst(prior, 'source_turn'), '1');
  assert.equal(attrFirst(prior, 'source_goal'), undefined);
  assert.equal(attrFirst(memory.byType('mem.task')[0], 'immediate'), 'false');
  assert.equal(materialize({ lastArtifact: real }).byType('text.artifact').length, 1);
  assert.equal(materialize({}).byType('text.artifact').length, 0);
});

test('a delivered result can count as task completion without replacing reusable material', () => {
  const session = {};
  const first = publishTurn('Orchards need water.');
  const rules = loadGraphRules(new URL('../knowledge/rules/wire/session.sop', import.meta.url));
  const publishDelta = (circuit, text) => {
    circuit.rewriteWire('reply1', { result: ['answered'] }, { replace: false });
    circuit.addWire(circuit.makeWire('turn.raw', 'wire.raw', { text }, { text: 'string' }));
    return new Circuit(runGraphProgram(circuit.wires, rules).wires);
  };
  assert.equal(commitWireTurn(session, first), null, 'no host selection without a published delta');
  assert.deepEqual(session, {});
  const prior = commitWireTurn(session, publishDelta(first, 'Rewrite my sentence.'));
  const result = publishTurn('Orchards need water.');
  result.rewriteWire('output', { reusable: ['false'] }, { replace: false });
  const selected = publishDelta(result, 'Check the supplied sentence.');
  const delivered = commitWireTurn(session, selected);
  assert.equal(delivered.userText, 'Check the supplied sentence.');
  assert.equal(delivered.taskOutcome.status, 'delivered');
  assert.equal(delivered.lastArtifact, undefined);
  assert.equal(session.lastArtifact, prior.lastArtifact);
  assert.equal(session.history.length, 2);
  assert.equal(commitWireTurn(session, selected), delivered);
});

test('synthesizer puts prior evidence on the shared input and keeps fresh sessions isolated', async () => {
  const synth = await createSynthesizer({ strategy: 'decision-table', nluStrategy: 'hmm-rules' });
  try {
    const session = synth.createSession();
    const first = await session.turn('Outline this: First, pack a coat. Then take the train.');
    const saved = session.getMemory().lastArtifact;
    assert.equal(saved.text, first.reply);
    const next = await session.turn('Who was Cleopatra?', { captureStages: true });
    const input = next.stages.find((frame) => frame.stage === 'bound syntax and memory');
    const material = Circuit.fromSop(input.sop);
    const [prior] = material.byType('text.artifact');
    assert.equal(attrFirst(prior, 'text'), saved.text);
    assert.equal(attrFirst(prior, 'source_goal'), saved.sourceGoal);
    assert.equal(attrFirst(material.byType('mem.task')[0], 'artifact'), prior.id);
    assert.equal(synth.validateCircuit(next.circuit).ok, true);
    const isolated = await synth.createSession().turn('Who was Cleopatra?');
    assert.equal(isolated.circuit.byType('text.artifact').length, 0);
    assert.equal(isolated.circuit.byType('mem.task').length, 0);
  } finally {
    await synth.close();
  }
});
