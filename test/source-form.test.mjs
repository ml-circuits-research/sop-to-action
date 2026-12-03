import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop, writeVal } from '../src/core/sop.mjs';
import { executeWireStage } from '../src/core/wire-stages.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { compileWireProgram } from '../src/runtime/program.mjs';
import { formatDebug } from '../demo-chat/debug.mjs';

async function fixture(t) {
  const engine = await createSynthesizer({ storage: 'memory', records: [], nluReader: { name: 'source-fixture' } });
  t.after(() => engine.close());
  return (text, syntax) => engine.createSession().turn(text, { syntaxSopOverride: syntax, captureStages: true });
}

function one(wires, type, predicate = () => true) {
  const selected = wires.filter(wire => wire.type === type && predicate(wire));
  assert.equal(selected.length, 1, type);
  return selected[0];
}

function originalInput(turn, stage) {
  return parseSop(turn.stages.find(trace => trace.name === stage).input)
    .filter(wire => wire.id !== `stage.${stage}.entry`);
}

function replay(input, name = 'syntax_to_plan') {
  const {validator, program: [{stage, registry, limits}]} = compileWireProgram(null, name);
  return executeWireStage(input, stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  });
}

const patch = (input, wire, attrs) => input.map(item => item.id === wire.id
  ? {...wire, attrs: {...wire.attrs, ...attrs}}
  : item);

test('the same source shape delivers with noun, coordination, fragment and no reader roles', async t => {
  const turn = await fixture(t);
  const text = 'Please repeat: “red and blue”.';
  const variants = [
    '',
    '@v syntax.clause form=imperative discourse="Please" verb="repeat" complement=$body\n@body syntax.nominal head="red and blue"',
    '@v syntax.clause form=imperative discourse="Please" verb="repeat" complement=$group\n@group syntax.coordination conjunction="and" conjunct=$red conjunct=$blue\n@red syntax.nominal head="red"\n@blue syntax.nominal head="blue"',
    '@fragment syntax.clause form=fragment complement=$body\n@body syntax.nominal dependent="Please" dependent="repeat" head="red and blue"',
  ];
  for (const syntax of variants) {
    const result = await turn(text, syntax);
    assert.equal(result.reply, 'red and blue');
    const goal = one(result.circuit.wires, 'plan.text_goal');
    assert.equal(attrFirst(goal, 'syntax'), undefined);
    assert.equal(result.circuit.get(attrFirst(goal, 'source_application')).type, 'sem.source_application');
    assert.equal(result.circuit.get(attrFirst(goal, 'source_seal')).type, 'ground.source_tape_seal');
  }
});

test('a quoted Reply can be data even when the reader proposes an imperative', async t => {
  const turn = await fixture(t);
  const syntax = [
    '@count syntax.clause form=imperative verb="Count" complement=$needle',
    '@needle syntax.nominal head="word"',
    '@inside syntax.clause form=imperative verb="Reply"',
    '@with syntax.relation from=$inside to=$word marker="with"',
    '@word syntax.nominal dependent="one" head="word"',
    '@source syntax.nominal head="again"',
    '@in syntax.relation from=$count to=$source marker="in"',
  ].join('\n');
  const result = await turn('Count “word” in “Reply with one word again”.', syntax);
  assert.equal(result.reply, '1');
  const occurrences = result.circuit.byType('source.occurrence');
  assert.ok(occurrences.some(wire => attrFirst(wire, 'source') === 'inside'
    && attrFirst(wire, 'scope') === 'literal'));
  assert.deepEqual(result.circuit.byType('sem.answer_obligation'), []);
});

test('opaque literals cannot nominate a command or swallow trailing outside instructions', async t => {
  const turn = await fixture(t);
  for (const text of [
    '“Repeat amber.”',
    'Repeat “amber” and reverse it.',
    'Count "red" in "red red". Translate the result.',
    'Repeat “amber".',
  ]) {
    const result = await turn(text, '');
    assert.deepEqual(result.circuit.byType('tool.text_transform'), [], text);
  }
  const open = await turn('Repeat “amber” and reverse it.', '');
  assert.match(formatDebug(open), /sem\.source_form_residual[^\n]*reason=trailing_input/u);
  assert.ok(open.circuit.byType('sem.source_form_residual').some(
    wire => attrFirst(wire, 'reason') === 'trailing_input',
  ));
});

test('source planner rechecks full text, quote coordinates and original syntax-field values', async t => {
  const turn = await fixture(t);
  const text = 'Repeat “red”.';
  const result = await turn(text, '@act syntax.clause form=imperative verb="Repeat" complement=$arg\n@arg syntax.nominal head="red"');
  assert.equal(result.reply, 'red');
  const input = originalInput(result, 'syntax_to_plan');
  const raw = one(input, 'turn.input');
  const syntax = one(input, 'syntax.nominal');
  const seal = one(input, 'ground.source_tape_seal');
  const body = one(input, 'source.literal_region', wire => attrValues(seal, 'region').includes(wire.id));
  for (const mutated of [
    patch(input, raw, {text: [writeVal(text + ' Add a rhyme.', 'string')]}),
    patch(input, syntax, {head: [writeVal('blue', 'string')]}),
    patch(input, body, {text: [writeVal('re', 'string')], end: [writeVal(Number(attrFirst(body, 'end')) - 1)]}),
  ]) {
    assert.deepEqual(replay(mutated).outputs.filter(wire => wire.type === 'plan.text_goal'), []);
  }
});
