import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';

const records = parseSop([
  '@record.alder kb.record label="Alder Station" relation=description value="A research station on an island." source=fixture source_id="fixture:alder"',
  '@record.birch.one kb.record label="Birch Station" relation=description value="An inland station." source=fixture source_id="fixture:birch-one"',
  '@record.birch.two kb.record label="Birch Station" relation=description value="A coastal station." source=fixture source_id="fixture:birch-two"',
].join('\n'));

function questionSyntax(label) {
  const words = label.split(' ');
  const head = words.pop();
  const dependents = words.map((word) => ` dependent=${JSON.stringify(word)}`).join('');
  return [
    '@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity',
    '@question syntax.nominal head="What"',
    `@entity syntax.nominal head=${JSON.stringify(head)}${dependents}`,
  ].join('\n');
}

async function openSession(t, options = {}) {
  const synthesizer = await createSynthesizer({
    strategy: 'wire',
    storage: 'memory',
    records,
    nluReader: {
      name: 'syntax-fixture',
      async parse(text) {
        const match = /^What is (.+)\?$/u.exec(text);
        return { sop: match ? questionSyntax(match[1]) : '@clause syntax.clause form=imperative verb="Summarize"' };
      },
    },
    ...options,
  });
  t.after(() => synthesizer.close());
  return synthesizer.createSession();
}

function single(wires, type) {
  const matches = wires.filter((wire) => wire.type === type);
  assert.equal(matches.length, 1, `Expected a single ${type}`);
  return matches[0];
}

test('public wire stages preserve exact bindings from syntax through the CNL reply', async (t) => {
  const session = await openSession(t);
  const turn = await session.turn('What is ALDER Station?', { captureStages: true });
  assert.deepEqual(turn.stages.map(({ name, status }) => [name, status]), [
    ['source_analysis', 'quiescent'],
    ['syntax_to_semantics', 'quiescent'],
    ['expression_analysis', 'quiescent'], ['expression_validation', 'quiescent'],
    ['syntax_to_plan', 'quiescent'],
    ['plan_refinement', 'quiescent'],
    ['plan_to_tool', 'quiescent'],
    ['tool_execution', 'quiescent'], ['effect_verification', 'quiescent'],
    ['result_to_reply', 'quiescent'],
    ['realization', 'quiescent'],
    ['session_export', 'quiescent'],
  ]);
  const output = Object.fromEntries(turn.stages.map(({ name, output }) => [name, parseSop(output)]));

  const goal = single(output.syntax_to_plan, 'plan.goal');
  assert.deepEqual([attrFirst(goal, 'source'), attrFirst(goal, 'label'), attrFirst(goal, 'relation')],
    ['clause', 'ALDER Station', 'description']);

  const step = single(output.plan_refinement, 'plan.step');
  assert.deepEqual([attrFirst(step, 'goal'), attrFirst(step, 'operation'), attrFirst(step, 'label')],
    [goal.id, 'lookup', 'ALDER Station']);

  const lookup = single(output.plan_to_tool, 'tool.lookup');
  assert.equal(attrFirst(lookup, 'input'), step.id);

  const result = single(output.tool_execution, 'tool.result');
  const evidence = single(output.tool_execution, 'kb.record');
  assert.deepEqual([attrFirst(result, 'status'), attrFirst(result, 'step'), attrFirst(result, 'evidence')],
    ['found', step.id, evidence.id]);
  assert.deepEqual([evidence.id, attrFirst(evidence, 'source'), attrFirst(evidence, 'source_id')],
    ['record.alder', 'fixture', 'fixture:alder']);

  const render = single(output.result_to_reply, 'cnl.render');
  assert.deepEqual(attrValues(render, 'input'), [result.id, 'template.value']);

  const reply = single(output.realization, 'chat.reply');
  assert.deepEqual([attrFirst(reply, 'source'), attrFirst(reply, 'template'), attrFirst(reply, 'result')],
    [result.id, 'template.value', 'found']);
  assert.equal(attrFirst(reply, 'text'), attrFirst(evidence, 'value'));
  assert.equal(turn.reply, 'A research station on an island.');

  const artifact = single(output.session_export, 'session.artifact');
  assert.deepEqual(['kind', 'text', 'turn', 'reply_id', 'evidence_id'].map(key => attrFirst(artifact, key)),
    ['description', turn.reply, '1', reply.id, result.id]);
  const unsupported = await session.turn('Summarize', { captureStages: true });
  const previous = single(parseSop(unsupported.stages.find(({ name }) => name === 'syntax_to_semantics').input), 'session.artifact');
  assert.equal(previous.id, 'carry.1.' + artifact.id);
  assert.deepEqual(previous.attrs, artifact.attrs);
  assert.equal(unsupported.stages.find(({ name }) => name === 'session_export').outputCount, 0);
  const subsequent = await session.turn('Summarize', { captureStages: true });
  const retained = parseSop(subsequent.stages.find(({ name }) => name === 'syntax_to_semantics').input);
  assert.deepEqual(single(retained, 'session.artifact'), previous);
  const history = single(retained, 'session.history_view');
  assert.equal(attrFirst(history, 'source_turn'), '1');
  assert.ok(attrValues(history, 'input').includes(previous.id));
  assert.equal(subsequent.meta.status, 'unsupported');
  assert.equal(subsequent.stages.find(({ name }) => name === 'session_export').outputCount, 0);
});

test('an unsupported imperative produces an explicit reply without executing a lookup', async (t) => {
  const session = await openSession(t);
  const turn = await session.turn('Summarize', { captureStages: true });
  assert.equal(turn.meta.status, 'unsupported');
  assert.deepEqual(turn.circuit.byType('tool.lookup'), []);
  assert.deepEqual(turn.circuit.byType('tool.result'), []);
  assert.equal(attrFirst(single(turn.circuit.wires, 'chat.reply'), 'template'), 'template.unsupported');
});

test('a generated unknown multi-word label is planned and reported as missing', async (t) => {
  const session = await openSession(t);
  const label = ['Unlisted', 'Willow', 'Station'].join(' ');
  const turn = await session.turn(`What is ${label}?`);
  assert.equal(turn.meta.status, 'missing');
  assert.ok(turn.stages.every(stage => !Object.hasOwn(stage, 'outputTypes')));
  const result = single(turn.circuit.wires, 'tool.result');
  assert.equal(attrFirst(result, 'label'), label);
  assert.deepEqual(attrValues(result, 'evidence'), []);
  assert.match(turn.reply, /Unlisted Willow Station/u);
});

test('conflicting values retain both source records and request clarification', async (t) => {
  const session = await openSession(t);
  const turn = await session.turn('What is Birch Station?', { captureOutputTypes: true });
  assert.equal(turn.meta.status, 'ambiguous');
  const execution = turn.stages.find(({ name }) => name === 'tool_execution');
  assert.equal(execution.outputCount, 3);
  assert.deepEqual(execution.outputTypes, ['kb.record', 'tool.result']);
  assert.ok(turn.stages.every(stage => !Object.hasOwn(stage, 'output')));
  const result = single(turn.circuit.wires, 'tool.result');
  assert.deepEqual(attrValues(result, 'evidence'), ['record.birch.one', 'record.birch.two']);
  assert.deepEqual(attrValues(result, 'value'), []);
  assert.deepEqual(turn.circuit.byType('kb.record').map((wire) => attrFirst(wire, 'source_id')),
    ['fixture:birch-one', 'fixture:birch-two']);
  assert.match(turn.reply, /Which one/u);
});

test('an absent SQLite file is reported as unavailable', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'sop-stage-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const session = await openSession(t, { storage: 'sqlite', sqlitePath: join(directory, 'absent.sqlite') });
  const turn = await session.turn('What is Alder Station?');
  assert.equal(turn.meta.status, 'unavailable');
  const result = single(turn.circuit.wires, 'tool.result');
  assert.equal(attrFirst(result, 'status'), 'unavailable');
  assert.deepEqual(attrValues(result, 'evidence'), []);
  assert.match(turn.reply, /index is unavailable/u);
});
