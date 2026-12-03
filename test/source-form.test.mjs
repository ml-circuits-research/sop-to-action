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

test('one source suffix grammar composes number, word and result obligations without syntax', async t => {
  const turn = await fixture(t);
  for (const [text, expected, kind] of [
    ['Count “ab” in “ab ba ab”. Answer with only the number.', '2', 'answer.kind.number'],
    ['Repeat “23”; reply with only the number.', '23', 'answer.kind.number'],
    ['Reverse “clover”, respond in one word.', 'revolc', 'answer.kind.word'],
    ['Repeat “word” and reply with the word only.', 'word', 'answer.kind.word'],
    ['Repeat “Reply with one word.”. Answer with the result only.', 'Reply with one word.', 'answer.kind.result'],
  ]) {
    const result = await turn(text, '');
    assert.equal(result.reply, expected, text);
    const proof = one(result.circuit.wires, 'sem.source_answer_obligation');
    assert.equal(attrFirst(proof, 'kind'), kind);
    const goal = one(result.circuit.wires, 'plan.text_goal');
    const scope = result.circuit.get(attrFirst(goal, 'source_scope'));
    assert.equal(attrFirst(scope, 'obligation'), proof.id);
    const projection = one(result.circuit.wires, 'tool.answer_projection_result');
    assert.equal(attrFirst(projection, 'status'), 'verified');
    assert.equal(result.circuit.byType('syntax.clause').length, 0);
  }
});

test('an incompatible format or an extra operation cannot yield an unformatted success', async t => {
  const turn = await fixture(t);
  for (const [text, value] of [
    ['Repeat “two words”. Reply in one word.', 'two words'],
    ['Repeat “ruby”. Answer with only the number.', 'ruby'],
  ]) {
    const result = await turn(text, '');
    assert.equal(attrFirst(one(result.circuit.wires, 'tool.answer_projection_result'), 'status'), 'mismatch');
    assert.notEqual(result.reply, value);
    assert.equal(result.meta.status, 'answer_format_unmet');
  }
  for (const text of [
    'Repeat “ruby”. Reply with the result only and translate it.',
    'Repeat “ruby”. Do not reply with the result only.',
    'Repeat “ruby”. Reply by email.',
    'Repeat “ruby”.; Reply in one word.',
  ]) {
    const result = await turn(text, '');
    assert.equal(result.circuit.byType('plan.text_goal').length, 0, text);
    assert.equal(result.circuit.byType('tool.text_transform').length, 0, text);
  }
});

test('equal payloads cannot swap their physical roles after planning or effect execution', async t => {
  const turn = await fixture(t);
  const text = 'Count “red” in “red”. Answer with only the number.';
  const result = await turn(text, '');
  assert.equal(result.reply, '1');
  for (const [stage, forbidden] of [
    ['plan_refinement', 'plan.text_step'],
    ['effect_verification', 'tool.answer_projection_result'],
  ]) {
    const input = originalInput(result, stage);
    const application = one(input, 'sem.source_application');
    const swapped = patch(input, application, {
      first: application.attrs.second,
      second: application.attrs.first,
    });
    assert.deepEqual(replay(swapped, stage).outputs.filter(wire => wire.type === forbidden), [], stage);
  }
});

test('the selected answer partition binds the original separator through realization', async t => {
  const turn = await fixture(t);
  const result = await turn('Repeat “clover”. Answer in one word.', '');
  assert.equal(result.reply, 'clover');
  for (const [stage, forbidden] of [
    ['plan_refinement', 'plan.text_step'],
    ['effect_verification', 'tool.answer_projection_result'],
  ]) {
    const input = originalInput(result, stage);
    const obligation = one(input, 'sem.source_answer_obligation');
    const shifted = patch(input, obligation, { separator: obligation.attrs.item.slice(0, 1) });
    assert.deepEqual(replay(shifted, stage).outputs.filter(wire => wire.type === forbidden), [], stage);
  }
});

test('a source projection rechecks actual execution and exact step ports before verifying or rendering', async t => {
  const turn = await fixture(t);
  const result = await turn('Repeat “23”. Answer with only the number.', '');
  assert.equal(result.reply, '23');
  for (const stage of ['effect_verification', 'result_to_reply']) {
    const input = originalInput(result, stage);
    const step = one(input, 'plan.text_step');
    const execution = one(input, 'exec.receipt', wire =>
      attrFirst(wire, 'scope') === 'tool_execution' && attrFirst(wire, 'operation') === 'tool.text_transform');
    const variants = [
      patch(input, step, { mode: [writeVal('reverse')] }),
      patch(input, step, { text: [writeVal('99', 'string')] }),
      input.filter(wire => wire.id !== execution.id),
    ];
    for (const mutated of variants) {
      const checked = replay(mutated, stage);
      assert.deepEqual(checked.outputs.filter(wire => wire.type === 'tool.answer_projection_result'), []);
      assert.ok(!checked.outputs.some(wire => wire.type === 'cnl.render'
        && attrValues(wire, 'input').includes('answer.render_value')));
    }
  }
});

test('a verified result cannot be spliced from a different step that returned the same number', async t => {
  const turn = await fixture(t);
  const result = await turn('Repeat “23”. Answer with only the number.', '');
  const input = originalInput(result, 'result_to_reply');
  const value = one(input, 'tool.text_result');
  const step = one(input, 'plan.text_step');
  const verified = one(input, 'tool.answer_projection_result');
  const call = one(input, 'tool.verify_answer_projection');
  const receipt = one(input, 'exec.receipt', wire =>
    attrFirst(wire, 'scope') === 'tool_execution' && attrFirst(wire, 'operation') === 'tool.text_transform');
  const foreignStep = { ...step, id: 'other.step' };
  const foreignValue = { ...value, id: 'other.value', attrs: { ...value.attrs, step: [writeVal(foreignStep.id, 'ref')] } };
  const foreignCall = parseSop('@other.call tool.text_transform input=$other.step')[0];
  const foreignReceipt = {
    ...receipt,
    id: 'receipt.other.call',
    attrs: { ...receipt.attrs, activation: [writeVal(foreignCall.id)], writes: [writeVal(foreignValue.id)] },
  };
  let changed = patch(input, verified, { source: [writeVal(foreignValue.id, 'ref')] });
  changed = patch(changed, call, {
    source: [writeVal(foreignValue.id, 'ref')],
    input: call.attrs.input.map(ref => ref === writeVal(value.id, 'ref') ? writeVal(foreignValue.id, 'ref') : ref),
  });
  const planned = replay([...changed, foreignStep, foreignValue, foreignCall, foreignReceipt], 'result_to_reply');
  assert.ok(!planned.outputs.some(wire => wire.type === 'cnl.render'
    && attrValues(wire, 'input').includes('answer.render_value')));
});


test('refinement rejects a moved literal or changed raw turn after scope planning', async t => {
  const turn = await fixture(t);
  const prompt = 'Repeat “clover”. Answer in one word.';
  const result = await turn(prompt, '');
  const input = originalInput(result, 'plan_refinement');
  const region = one(input, 'source.literal_region', wire => attrFirst(wire, 'query') ===
    attrFirst(one(input, 'ground.source_tape_seal'), 'query'));
  const original = one(input, 'turn.input');
  const moved = patch(input, region, {
    container_start: [writeVal(Number(attrFirst(region, 'container_start')) - 1)],
  });
  const changed = patch(input, original, { text: [writeVal(prompt + ' Translate it.', 'string')] });
  for (const altered of [moved, changed]) {
    assert.deepEqual(replay(altered, 'plan_refinement').outputs.filter(wire => wire.type === 'plan.text_step'), []);
  }
});

test('equivalent reply grammars preserve both witnesses and authorize one goal', async t => {
  const turn = await fixture(t);
  const result = await turn('Repeat “clover”. Answer in one word.', '');
  const syntaxInput = originalInput(result, 'syntax_to_semantics');
  const grammar = one(syntaxInput, 'sem.source_answer_form', wire => wire.id === 'source.reply.exact');
  const equivalent = { ...grammar, id: 'fixture.reply.exact_alternate' };
  const semantics = replay([...syntaxInput, equivalent], 'syntax_to_semantics');
  const obligation = one(semantics.outputs, 'sem.source_answer_obligation');
  const application = one(semantics.outputs, 'sem.source_application');
  assert.equal(attrFirst(application, 'obligation'), obligation.id);

  const plannerInput = originalInput(result, 'syntax_to_plan')
    .filter(wire => !['sem.source_answer_obligation', 'sem.source_application'].includes(wire.type));
  const planned = replay([...plannerInput, equivalent, obligation, application]);
  const goal = one(planned.outputs, 'plan.text_goal');
  const scope = one(planned.wires, 'ground.source_answer_scope');
  assert.equal(attrFirst(goal, 'source_scope'), scope.id);
  assert.deepEqual(attrValues(goal, 'source_application'), [application.id]);
  assert.equal(attrFirst(scope, 'obligation'), obligation.id);

  const tape = one(syntaxInput, 'source.scan_result');
  const tapeLength = attrValues(tape, 'item').length;
  for (const stage of [semantics, planned]) {
    const cursors = stage.waves.flatMap(wave => wave.firings)
      .flatMap(firing => firing.patch.add)
      .filter(wire => wire.type === 'ground.source_answer_cursor'
        && Number(attrFirst(wire, 'next')) === tapeLength
        && attrValues(wire, 'remaining').length === 0);
    assert.deepEqual(new Set(cursors.map(wire => attrFirst(wire, 'form'))), new Set([grammar.id, equivalent.id]));
  }
});
