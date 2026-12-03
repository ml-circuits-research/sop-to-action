import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop, writeVal } from '../src/core/sop.mjs';
import { executeWaves } from '../src/core/wave-executor.mjs';
import { executeWireStage } from '../src/core/wire-stages.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { compileWireProgram } from '../src/runtime/program.mjs';
import { verifyAnswerProjection } from '../src/runtime/answer-projection.mjs';

const question = 'What is 13 plus 29?';
const format = 'Answer with only the number.';
const syntax = [
  '@question syntax.clause form=interrogative verb="is" subject=$what complement=$expression',
  '@what syntax.nominal head="What"',
  '@expression syntax.nominal head="13 plus 29"',
  '@present syntax.clause form=imperative verb="Answer"',
  '@marker syntax.relation from=$present to=$shape marker="with"',
  '@shape syntax.nominal head="number" dependent="only" dependent="the"',
].join('\n');

const mutate = (wire, slots, id = wire.id) => ({ ...wire, id, attrs: { ...wire.attrs, ...slots } });
const scalar = value => [writeVal(value)];
const str = value => [writeVal(value, 'string')];
const ref = value => [writeVal(value, 'ref')];
const exactOne = (wires, type) => {
  const matches = wires.filter(wire => wire.type === type);
  assert.equal(matches.length, 1, type);
  return matches[0];
};

async function capture(text, sop) {
  const app = await createSynthesizer({
    storage: 'memory',
    nluReader: { async parse() { return { status: 'ok', sop }; }, async close() {} },
  });
  try {
    return await app.createSession().turn(text, { captureStages: true });
  } finally {
    await app.close();
  }
}

function stageInput(turn, name) {
  return parseSop(turn.stages.find(stage => stage.name === name).input)
    .filter(wire => wire.id !== 'stage.' + name + '.entry');
}

function runStage(input, name) {
  const { validator, program: [{ stage, registry, limits }] } = compileWireProgram(null, name);
  const validation = validator.validate(input.filter(wire => stage.inputTypes.has(wire.type)), {
    strictUnknownTypes: true, referenceWires: input,
  });
  assert.deepEqual(validation.violations, []);
  const result = executeWireStage(input, stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  });
  assert.equal(result.status, 'quiescent');
  return result;
}

test('same-ID edits to verified region cannot authorize a scoped or plain plan', async () => {
  const turn = await capture(question + ' ' + format, syntax);
  const input = stageInput(turn, 'syntax_to_plan');
  const baseline = runStage(input, 'syntax_to_plan');
  exactOne(baseline.wires, 'ground.answer_scope');
  const region = exactOne(input, 'tool.request_region_result');
  const query = exactOne(input, 'tool.request_region');
  const text = attrFirst(region, 'text');
  const end = Number(attrFirst(region, 'end'));
  const content = exactOne(input.filter(wire => wire.type === 'syntax.clause' && attrFirst(wire, 'form') === 'interrogative'), 'syntax.clause');
  const contentVerb = exactOne(input.filter(wire => attrFirst(wire, 'source') === content.id && attrFirst(wire, 'field') === 'verb'), 'turn.lexical_span');

  const otherQuery = mutate(query, { owner: ref(content.id) }, 'fixture.foreign_query');
  for (const [label, patch, extra] of [
    ['same length', { text: str(text.replace('29', '39')) }],
    ['start', { start: scalar(1) }],
    ['end', { end: scalar(end - 1) }],
    ['owner', { owner: ref(content.id) }],
    ['boundary', { boundary: ref(contentVerb.id) }],
    ['query', { query: ref(otherQuery.id) }, otherQuery],
  ]) {
    const changed = input.map(wire => wire.id === region.id ? mutate(wire, patch) : wire);
    if (extra) changed.push(extra);
    const result = runStage(changed, 'syntax_to_plan');
    assert.ok(!result.wires.some(wire => ['ground.answer_scope', 'ground.answer_input'].includes(wire.type)), label);
    assert.ok(!result.outputs.some(wire => wire.type.startsWith('plan.') || wire.type.startsWith('tool.')), label);
  }
});

test('verified prefix does not authorize content whose lexical witness belongs elsewhere', async () => {
  const turn = await capture(question + ' ' + format, syntax);
  const input = stageInput(turn, 'syntax_to_plan');
  exactOne(runStage(input, 'syntax_to_plan').wires, 'ground.answer_scope');
  const obligation = exactOne(input, 'sem.answer_obligation');
  const content = exactOne(input.filter(wire => wire.type === 'syntax.clause' && attrFirst(wire, 'form') === 'interrogative'), 'syntax.clause');
  const verb = exactOne(input.filter(wire => attrFirst(wire, 'source') === content.id && attrFirst(wire, 'field') === 'verb'), 'turn.lexical_span');
  const foreignOwner = attrFirst(obligation, 'owner');
  const result = runStage(input.map(wire => wire.id === verb.id
    ? mutate(wire, { source: ref(foreignOwner) }) : wire), 'syntax_to_plan');
  assert.ok(!result.wires.some(wire => ['ground.answer_scope', 'ground.answer_input'].includes(wire.type)));
  assert.ok(!result.outputs.some(wire => wire.type.startsWith('plan.') || wire.type.startsWith('tool.')));
});

test('quoted suffix, independent operation and competing count deny projection authority', async () => {
  for (const [text, grammar] of [
    [question + ' “' + format + '”', syntax],
    [question + ' ' + format + ' Reply in one sentence.', syntax + '\n' + [
      '@competing syntax.clause form=imperative verb="Reply"',
      '@competing_marker syntax.relation from=$competing to=$sentence marker="in"',
      '@sentence syntax.nominal head="sentence" dependent="one"',
    ].join('\n')],
    [question + ' ' + format + ' Explain why.', syntax + '\n@explain syntax.clause form=imperative verb="Explain" modifier="why"'],
  ]) {
    const turn = await capture(text, grammar);
    const input = stageInput(turn, 'syntax_to_plan');
    const result = runStage(input, 'syntax_to_plan');
    assert.ok(!result.wires.some(wire => wire.type === 'ground.answer_scope'), text);
    assert.ok(!result.outputs.some(wire => wire.type.startsWith('plan.') || wire.type.startsWith('tool.')), text);
  }
});

test('authentic verification of a foreign profile or a non-root value cannot authorize an answer', async () => {
  const turn = await capture(question + ' ' + format, syntax);
  assert.equal(turn.reply, '42');
  const input = stageInput(turn, 'result_to_reply');
  const invocation = exactOne(input, 'tool.verify_answer_projection');
  const proof = exactOne(input, 'tool.answer_projection_result');
  assert.equal(attrFirst(proof, 'status'), 'verified');
  const source = input.find(wire => wire.id === attrFirst(invocation, 'source'));
  const profile = input.find(wire => wire.id === attrFirst(invocation, 'profile'));
  const operand = input.find(wire => wire.type === 'tool.arithmetic_value'
    && wire.id !== source.id && attrFirst(wire, 'status') === 'found');
  assert.ok(operand, 'arithmetic lowering stores computed operands');
  const foreign = mutate(profile, {}, 'fixture.other_answer_profile');

  for (const [foreignSource, foreignProfile, extra] of [
    [source, foreign, [foreign]],
    [operand, profile, []],
  ]) {
    const foreignInvocation = mutate(invocation, {
      source: ref(foreignSource.id),
      profile: ref(foreignProfile.id),
      input: [foreignSource.id, foreignProfile.id].map(id => writeVal(id, 'ref')),
    }, 'fixture.other_answer_verification');
    const replay = executeWaves(
      [foreignSource, foreignProfile, foreignInvocation],
      new Map([['tool.verify_answer_projection', { execute: verifyAnswerProjection }]]),
      { scope: 'effect_verification' },
    );
    assert.equal(replay.status, 'quiescent');
    const foreignProof = exactOne(replay.wires, 'tool.answer_projection_result');
    const foreignReceipt = exactOne(replay.wires, 'exec.receipt');
    assert.equal(attrFirst(foreignProof, 'status'), 'verified');
    assert.equal(attrFirst(foreignProof, 'value'), attrFirst(foreignSource, 'value'));
    const changed = [
      ...input.filter(wire => ![invocation.id, proof.id, 'receipt.' + invocation.id].includes(wire.id)),
      ...extra, foreignInvocation, foreignProof, foreignReceipt,
    ];
    const result = runStage(changed, 'result_to_reply');
    const render = exactOne(result.outputs, 'cnl.render');
    assert.ok(attrValues(render, 'input').includes('answer.render_unmet'));
    assert.ok(!attrValues(render, 'input').includes(foreignProof.id));
  }
});

test('literal text stays intact and a separate authorized projection preserves all transformed bytes', async () => {
  const repeated = await capture('Repeat “Answer with only the number.”', [
    '@repeat syntax.clause form=imperative verb="Repeat" complement=$literal',
    '@literal syntax.nominal head="Answer with only the number."',
  ].join('\n'));
  assert.equal(repeated.reply, 'Answer with only the number.');
  assert.ok(!stageInput(repeated, 'syntax_to_plan').some(wire => wire.type === 'sem.answer_obligation'));

  const reversed = await capture('Reverse “café 👩‍🔬”. Reply with only the result.', [
    '@reverse syntax.clause form=imperative verb="Reverse" complement=$literal',
    '@literal syntax.nominal head="café 👩‍🔬"',
    '@present syntax.clause form=imperative verb="Reply"',
    '@marker syntax.relation from=$present to=$shape marker="with"',
    '@shape syntax.nominal head="result" dependent="only" dependent="the"',
  ].join('\n'));
  assert.equal(reversed.reply, '👩‍🔬 éfac');
  assert.equal(attrFirst(exactOne(stageInput(reversed, 'result_to_reply'), 'tool.answer_projection_result'), 'value'), reversed.reply);
});

test('verified region does not prove a substituted presentation kind or nominal', async () => {
  const turn = await capture(question + ' ' + format, syntax);
  const input = stageInput(turn, 'syntax_to_plan');
  const obligation = exactOne(input, 'sem.answer_obligation');
  const contentNominal = input.find(wire => wire.type === 'syntax.nominal' && attrFirst(wire, 'head') === '13 plus 29');
  assert.ok(contentNominal);
  assert.equal(attrFirst(obligation, 'kind'), 'answer.kind.number');

  for (const [label, slots] of [
    ['kind', { kind: ref('answer.kind.result') }],
    ['nominal', { nominal: ref(contentNominal.id) }],
  ]) {
    const changed = input.map(wire => wire.id === obligation.id ? mutate(wire, slots) : wire);
    const result = runStage(changed, 'syntax_to_plan');
    assert.ok(!result.wires.some(wire => wire.type === 'ground.answer_scope'), label);
    assert.ok(!result.outputs.some(wire => wire.type.startsWith('plan.') || wire.type.startsWith('tool.')), label);
  }
});
