import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../../../../src/core/sop.mjs';
import { executeWireStage } from '../../../../src/core/wire-stages.mjs';
import { createSynthesizer } from '../../../../src/index.mjs';
import { compileWireProgram } from '../../../../src/runtime/program.mjs';
import { discourseCompositeStrategies, discoursePrimaryStrategies } from '../../src/strategies/discourse-composition.mjs';

async function open(t, stageStrategies = discourseCompositeStrategies) {
  const engine = await createSynthesizer({ stageStrategies, storage: 'memory', records: [], nluReader: { name: 'fixture' } });
  t.after(() => engine.close());
  return (text, syntaxSopOverride) =>
    engine.createSession().turn(text, { syntaxSopOverride, captureStages: true });
}

function only(result, type) {
  const wires = result.circuit.byType(type);
  assert.equal(wires.length, 1, type);
  return wires[0];
}

test('standalone acts keep source provenance through a planned template invocation and reply', async t => {
  const turn = await open(t);
  for (const [text, discourse, act, expected] of [
    ['Hello.', 'Hello', 'greeting', 'Hello!'],
    ['Thanks!', 'Thanks', 'gratitude', "You're welcome."],
    ['Good night!', null, 'farewell', 'Goodbye!'],
  ]) {
    const result = await turn(text, discourse ? `@x0 syntax.clause form=fragment discourse="${discourse}"` : '');
    const evidence = only(result, 'sem.discourse_act');
    const goal = only(result, 'plan.discourse_goal');
    const step = only(result, 'plan.discourse_step');
    const invocation = only(result, 'tool.template_render');
    const output = only(result, 'tool.template_result');
    const reply = only(result, 'chat.reply');
    assert.equal(attrFirst(evidence, 'act'), act);
    assert.equal(attrFirst(evidence, 'fragment'), discourse ? 'x0' : undefined);
    assert.equal(Boolean(attrFirst(evidence, 'span')), Boolean(discourse));
    assert.equal(attrFirst(goal, 'evidence'), evidence.id);
    assert.equal(attrFirst(step, 'goal'), goal.id);
    assert.equal(attrFirst(invocation, 'source'), step.id);
    assert.equal(attrFirst(output, 'invocation'), invocation.id);
    assert.equal(attrFirst(reply, 'source'), output.id);
    assert.equal(result.reply, expected);
    assert.equal(result.meta.status, 'discourse_found');
  }
});

test('quotes, mixed requests, negation and extra syntax cannot claim a standalone act', async t => {
  const turn = await open(t);
  for (const [text, syntax] of [
    ['"Hello"', ''],
    ['Hello, tell me the answer.', ''],
    ['Please say hello.', ''],
    ['No thanks.', ''],
    ['Hello and goodbye.', ''],
    ['Hello.', '@x0 syntax.clause form=fragment discourse="Hello" negation="not"'],
  ]) {
    const result = await turn(text, syntax);
    assert.deepEqual(result.circuit.byType('sem.discourse_act'), [], text);
    assert.deepEqual(result.circuit.byType('plan.discourse_goal'), [], text);
  }
});

test('planning rechecks an existing discourse act against the exact input and fragment', async t => {
  const turn = await open(t);
  const original = await turn('Hello.', '@x0 syntax.clause form=fragment discourse="Hello"');
  const input = parseSop(original.stages.find(s => s.name === 'syntax_to_plan').input)
    .filter(w => w.id !== 'stage.syntax_to_plan.entry');
  const { validator, program: [{ stage, registry, limits }] } = compileWireProgram(null, 'syntax_to_plan', { stageStrategies: discourseCompositeStrategies });
  const replay = wires => executeWireStage(wires, stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  }).outputs.filter(w => w.type === 'plan.discourse_goal');
  assert.equal(replay(input).length, 1);
  for (const [type, patch] of [
    ['sem.discourse_act', { act: ['gratitude'] }],
    ['turn.input', { text: ['"Hello. Thanks!"'] }],
    ['turn.lexical_span', { start: ['1'] }],
  ]) {
    assert.equal(replay(input.map(w => w.type === type ? { ...w, attrs: { ...w.attrs, ...patch } } : w)).length, 0);
  }
});


test('the primary strategy excludes reader syntax beyond its aligned discourse fragment', async t => {
  const turn = await open(t, discoursePrimaryStrategies);
  const result = await turn('Thanks!', '@x0 syntax.clause form=fragment discourse="Thanks" complement=$x1\n@x1 syntax.nominal head="Help"');
  assert.deepEqual(result.circuit.byType('sem.discourse_act'), []);
  assert.deepEqual(result.circuit.byType('plan.discourse_goal'), []);
});
