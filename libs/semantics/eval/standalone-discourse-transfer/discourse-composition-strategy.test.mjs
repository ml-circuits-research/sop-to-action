import assert from 'node:assert/strict';
import test from 'node:test';
import { discourseCompositionStrategies, discourseCompositeStrategies, discoursePrimaryStrategies } from '../../src/strategies/discourse-composition.mjs';
import { attrFirst, parseSop } from '../../../../src/core/sop.mjs';
import { executeWireStage } from '../../../../src/core/wire-stages.mjs';
import { createSynthesizer } from '../../../../src/index.mjs';
import { compileWireProgram } from '../../../../src/runtime/program.mjs';

async function open(t, stageStrategies = discourseCompositeStrategies) {
  const engine = await createSynthesizer({
    stageStrategies, storage: 'memory', records: [], nluReader: { name: 'fixture' },
  });
  t.after(() => engine.close());
  return (text, syntaxSopOverride = '') =>
    engine.createSession().turn(text, { syntaxSopOverride, captureStages: true });
}

test('the opt-in grammar composes courtesy modifiers across discourse classes and reader structures', async t => {
  const compose = await open(t, discourseCompositionStrategies);
  const reference = await open(t, discoursePrimaryStrategies);
  const reader = '@c syntax.clause form=fragment complement=$n\n@n syntax.nominal dependent="Hello" head="there"';
  for (const [text, syntax, act, modifier] of [
    ['Hello there!', reader, 'greeting', 'discourse.modifier.there'],
    ['Many thanks.', '', 'gratitude', 'discourse.modifier.many'],
    ['Good night everyone!!', '', 'farewell', 'discourse.modifier.everyone_farewell'],
    ['Hi everyone!', '', 'greeting', 'discourse.modifier.everyone_greeting'],
  ]) {
    assert.equal((await reference(text, syntax)).circuit.byType('sem.discourse_act').length, 0);
    const result = await compose(text, syntax);
    const [evidence] = result.circuit.byType('sem.discourse_act');
    assert.equal(attrFirst(evidence, 'act'), act);
    assert.equal(attrFirst(evidence, 'modifier'), modifier);
    assert.equal(attrFirst(evidence, 'fragment'), undefined);
    assert.equal(result.meta.status, 'discourse_found');
  }
  const renamed = await compose('Hello there!', reader.replace('@c', '@other').replaceAll('$n', '$operand').replace('@n ', '@operand '));
  assert.equal(renamed.meta.status, 'discourse_found');
});

test('full source consumption blocks quoted acts, mixed acts and unlicensed modifiers', async t => {
  const turn = await open(t, discourseCompositionStrategies);
  for (const text of [
    '“Hello there!”', 'Hello there! What time is it?', 'No thanks.',
    'Thanks there!', 'Many thanks again.', 'Hello there and goodbye.',
    'Hello <there>!', 'Hello there:\nThe train stopped.',
  ]) {
    const result = await turn(text);
    assert.equal(result.circuit.byType('sem.discourse_act').length, 0, text);
    assert.equal(result.circuit.byType('plan.discourse_goal').length, 0, text);
  }
});

test('planning requires the exact reconstructed modifier and rejects a proof from another strategy', async t => {
  const compose = await open(t, discourseCompositionStrategies);
  const trial = await compose('Thanks again!');
  const input = parseSop(trial.stages.find(s => s.name === 'syntax_to_plan').input)
    .filter(w => w.id !== 'stage.syntax_to_plan.entry');
  function replay(wires, stageStrategies) {
    const { validator, program: [{ stage, registry, limits }] } = compileWireProgram(null, 'syntax_to_plan', { stageStrategies });
    return executeWireStage(wires, stage, registry, {
      ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
    }).outputs.filter(w => w.type === 'plan.discourse_goal');
  }
  assert.equal(replay(input, discourseCompositionStrategies).length, 1);
  assert.equal(replay(input, discoursePrimaryStrategies).length, 0);
  const crossed = input.map(w => w.type === 'sem.discourse_act'
    ? { ...w, attrs: { ...w.attrs, modifier: ['$discourse.modifier.many'] } } : w);
  assert.equal(replay(crossed, discourseCompositionStrategies).length, 0);
});

test('the composite experiment keeps the reader witness when available, and composes only as fallback', async t => {
  const turn = await open(t);
  const [reader, source] = await Promise.all([
    turn('Thanks!', '@x0 syntax.clause form=fragment discourse="Thanks"'),
    turn('Thanks again!', '@x0 syntax.clause form=fragment discourse="Thanks" modifier="again"'),
  ]);
  for (const result of [reader, source]) {
    assert.equal(result.meta.status, 'discourse_found');
    assert.equal(result.circuit.byType('sem.discourse_act').length, 1);
    assert.equal(result.circuit.byType('plan.discourse_goal').length, 1);
  }
  assert.equal(attrFirst(reader.circuit.byType('sem.discourse_act')[0], 'fragment'), 'x0');
  assert.ok(attrFirst(reader.circuit.byType('sem.discourse_act')[0], 'span'));
  assert.equal(attrFirst(source.circuit.byType('sem.discourse_act')[0], 'modifier'), 'discourse.modifier.again');
});
