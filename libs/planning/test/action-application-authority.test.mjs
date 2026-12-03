import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const subtraction = [
  '@clause syntax.clause form=imperative verb="Subtract" complement=$direct',
  '@direct syntax.nominal head="17"',
  '@marker syntax.relation attachment=ambiguous marker="from" from=$clause to=$marked',
  '@marked syntax.nominal head="52"',
].join('\n');
const division = [
  '@clause syntax.clause form=imperative verb="Divide" complement=$direct',
  '@direct syntax.nominal head="63"',
  '@marker syntax.relation marker="by" from=$direct to=$marked',
  '@marked syntax.nominal head="9"',
].join('\n');
const counting = [
  '@clause syntax.clause form=imperative verb="Count" complement=$wrapper',
  '@wrapper syntax.nominal head="occurrences"',
  '@object_marker syntax.relation marker="of" from=$wrapper to=$needle',
  '@needle syntax.nominal head="Reply"',
  '@marker syntax.relation marker="in" from=$clause to=$haystack',
  '@haystack syntax.nominal head="Reply Reply"',
].join('\n');

const ref = value => [writeVal(value, 'ref')];
const str = value => [writeVal(value, 'string')];
const atom = value => [writeVal(value)];
const patch = (wire, attrs, id = wire.id) => ({ ...wire, id, attrs: { ...wire.attrs, ...attrs } });
const one = (wires, type, predicate = () => true) => {
  const matches = wires.filter(wire => wire.type === type && predicate(wire));
  assert.equal(matches.length, 1, type);
  return matches[0];
};
const lookup = (wires, id) => wires.find(wire => wire.id === id);

async function capture(text, grammar) {
  const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: { name: 'action-application-audit' } });
  try {
    return await app.createSession().turn(text, { syntaxSopOverride: grammar, captureStages: true });
  } finally {
    await app.close();
  }
}

// These isolated mutations audit the original syntax-backed application
// method. The independent quote-tape method has its own mutation tests.
function sourceMethod(wire) {
  return ['tool.scan_source', 'sem.source_application'].includes(wire.type)
    || wire.type.startsWith('source.') || wire.type.startsWith('ground.source_')
    || (wire.type === 'exec.receipt' && attrFirst(wire, 'operation') === 'tool.scan_source');
}

function inputAt(turn, stageName) {
  const stage = turn.stages.find(trace => trace.name === stageName);
  return parseSop(stage.input).filter(wire => wire.id !== 'stage.' + stageName + '.entry' && !sourceMethod(wire));
}

function stageResult(stageName, inputs) {
  const { validator, program: [{ stage, registry, limits }] } = compileWireProgram(null, stageName);
  assert.deepEqual(validator.validate(inputs.filter(wire => stage.inputTypes.has(wire.type)), {
    strictUnknownTypes: true, referenceWires: inputs,
  }).violations, []);
  const result = executeWireStage(inputs, stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  });
  assert.equal(result.status, 'quiescent');
  return result;
}

function nativeLayout(wires, scope) {
  const receipt = one(wires, 'exec.receipt', wire => attrFirst(wire, 'scope') === scope
    && attrFirst(wire, 'operation') === 'tool.verify_action_layout');
  const written = new Set(attrValues(receipt, 'writes'));
  return one(wires, 'tool.action_layout_result', wire => written.has(wire.id));
}

function sourceAt(wires, layout, text) {
  return one(wires, 'tool.action_source_value', wire => attrFirst(wire, 'layout') === layout.id
    && attrFirst(wire, 'text') === text);
}

function assertDenied(result, label) {
  assert.ok(!result.wires.some(wire => wire.type === 'ground.application_authority'), label);
  assert.ok(!result.outputs.some(wire =>
    ['plan.arithmetic_goal', 'plan.text_goal', 'plan.goal'].includes(wire.type)), label);
}

test('arithmetic action frames lower their actual semantic operand order', async () => {
  for (const [prompt, grammar, op, expected, operands, roleOwners] of [
    ['Subtract 17 from 52.', subtraction, 'subtract', '35', ['52', '17'], ['marked', 'direct']],
    ['Subtract -17 from 52.', subtraction.replace('head="17"', 'head="-17"'),
      'subtract', '69', ['52', '-17'], ['marked', 'direct']],
    ['Divide 63 by 9.', division, 'divide', '7', ['63', '9'], ['direct', 'marked']],
  ]) {
    const turn = await capture(prompt, grammar);
    assert.equal(turn.reply, expected);
    const { circuit } = turn;
    const authority = one(circuit.wires, 'ground.application_authority');
    const values = ['first', 'second'].map(key => circuit.get(attrFirst(authority, key)));
    assert.deepEqual(values.map(wire => attrFirst(wire, 'owner')), roleOwners);
    assert.deepEqual(values.map(wire => attrFirst(wire, 'text')), operands);
    for (const value of values) {
      assert.equal(prompt.slice(Number(attrFirst(value, 'start')), Number(attrFirst(value, 'end'))), attrFirst(value, 'text'));
    }
    const root = one(circuit.wires, 'tool.arithmetic', wire => attrFirst(wire, 'root') === 'true');
    assert.equal(attrFirst(root, 'op'), op);
    assert.deepEqual(attrValues(root, 'input').map(id => attrFirst(circuit.get(id), 'value')), operands);
    assert.equal(attrFirst(one(circuit.wires, 'plan.arithmetic_goal'), 'source'), authority.id);
    const sourceFields = circuit.byType('ground.expression').filter(wire => attrFirst(wire, 'application_value'));
    assert.equal(sourceFields.length, 2);
    assert.deepEqual(sourceFields.map(wire => attrFirst(wire, 'text')).sort(), [...operands].sort());
  }
});

test('typed field result mutations and crossed original routes cannot authorize a plan', async () => {
  const turn = await capture('Subtract 17 from 52.', subtraction);
  assert.equal(turn.reply, '35');
  const input = inputAt(turn, 'syntax_to_plan');
  const layout = nativeLayout(input, 'syntax_to_semantics');
  const marked = sourceAt(input, layout, '52');
  const direct = sourceAt(input, layout, '17');
  const edge = one(input, 'syntax.relation');
  one(input, 'ground.application_verified');
  const shortEnd = Number(attrFirst(marked, 'start')) + 1;
  const mutations = [
    ['crossed value role', marked, { role: direct.attrs.role }],
    ['crossed nominal owner', marked, { owner: direct.attrs.owner }],
    ['wrong value bytes at exact range', marked, { text: str('51') }],
    ['shorter actual slice', marked, { end: atom(shortEnd), text: str('5'), container_end: atom(shortEnd) }],
    ['wrong layout value order', layout, { value: [...layout.attrs.value].reverse() }],
    ['crossed marker target', edge, { to: ref('direct') }],
    ['crossed marker governor', edge, { from: ref('marked') }],
  ];
  for (const [label, original, attrs] of mutations) {
    const changed = input.map(wire => wire.id === original.id ? patch(wire, attrs) : wire);
    assertDenied(stageResult('syntax_to_plan', changed), label);
  }
  for (const source of [
    '@extra syntax.clause form=imperative verb="Divide" complement=$marked',
    '@other_nominal syntax.nominal head="metres"',
    '@competing syntax.relation from=$clause to=$marked marker="from"',
  ]) assertDenied(stageResult('syntax_to_plan', [...input, ...parseSop(source)]), source);
});

test('a single forged native layout occurrence cannot be sealed before planning', async () => {
  const turn = await capture('Subtract 17 from 52.', subtraction);
  assert.equal(turn.reply, '35');
  const inputs = inputAt(turn, 'expression_validation');
  one(stageResult('expression_validation', inputs).outputs, 'ground.application_verified');
  const original = nativeLayout(inputs, 'syntax_to_semantics');
  const rechecked = nativeLayout(inputs, 'expression_analysis');
  assert.notEqual(original.id, rechecked.id);
  for (const layout of [original, rechecked]) {
    const value = sourceAt(inputs, layout, '52');
    const end = Number(attrFirst(value, 'start')) + 1;
    const changed = inputs.map(wire => wire.id === value.id
      ? patch(wire, { end: atom(end), text: str('5'), container_end: atom(end) }) : wire);
    const verified = stageResult('expression_validation', changed);
    assert.ok(!verified.outputs.some(wire => wire.type === 'ground.application_verified'), layout.id);
  }
});

test('binary text preserves the exact quoted data and read/write role assignment', async () => {
  const input = 'Count occurrences of “Reply” in "Reply Reply".';
  const turn = await capture(input, counting);
  assert.equal(turn.reply, '2');
  const { circuit } = turn;
  const authority = one(circuit.wires, 'ground.application_authority');
  const [source, argument] = ['first', 'second'].map(key => circuit.get(attrFirst(authority, key)));
  assert.deepEqual([attrFirst(source, 'text'), attrFirst(argument, 'text')], ['Reply Reply', 'Reply']);
  assert.deepEqual([attrFirst(source, 'owner'), attrFirst(argument, 'owner')], ['haystack', 'needle']);
  const step = one(circuit.wires, 'plan.text_step');
  assert.deepEqual(['text', 'argument'].map(key => attrFirst(step, key)), ['Reply Reply', 'Reply']);

  const original = inputAt(turn, 'syntax_to_plan');
  const opted = lookup(original, source.id);
  const end = Number(attrFirst(opted, 'start')) + 'Reply'.length;
  const shortened = original.map(wire => wire.id === opted.id
    ? patch(wire, { end: atom(end), text: str('Reply') }) : wire);
  assertDenied(stageResult('syntax_to_plan', shortened), 'in-container inexact payload');
  const marked = parseSop('@inside syntax.clause form=imperative verb="Reply"')[0];
  assertDenied(stageResult('syntax_to_plan', [...original, marked]), 'a second clause is not optional');

  const mentioned = await capture('“Count occurrences of "Reply" in "Reply Reply".”', counting);
  assert.deepEqual(mentioned.circuit.byType('ground.application_authority'), []);
  assert.deepEqual(mentioned.circuit.byType('tool.text_transform'), []);
});

test('sealed action roles still require the exact occurrence and lexical owner tuple at planning', async () => {
  const turn = await capture('Subtract 17 from 17.', subtraction.replace('head="52"', 'head="17"'));
  assert.equal(turn.reply, '0');
  const input = inputAt(turn, 'syntax_to_plan');
  const direct = one(input, 'turn.lexical_span', wire => attrFirst(wire, 'source') === 'direct');
  const marked = one(input, 'turn.lexical_span', wire => attrFirst(wire, 'source') === 'marked');
  const header = one(input, 'turn.lexical_span', wire => attrFirst(wire, 'source') === 'marker');
  const move = Object.fromEntries(['first', 'last', 'start', 'last_start', 'end']
    .map(key => [key, marked.attrs[key]]));
  const owner = one(input, 'syntax.nominal', wire => wire.id === 'direct');
  one(input, 'ground.application_verified');
  one(stageResult('syntax_to_plan', input).outputs, 'plan.arithmetic_goal');
  const accepted = [];
  for (const [label, wire, fields] of [
    ['equal-spelling occurrence moved', direct, move],
    ['lexical owner substituted', direct, { source: ref('marked') }],
    ['lexical field substituted', direct, { field: atom('dependent') }],
    ['lexical occurrence index changed', direct, { occurrence: atom(2) }],
    ['owning syntax literal changed', owner, { head: str('19') }],
    ['header marker interval changed', header, { start: atom(Number(attrFirst(header, 'start')) + 1) }],
    ['optional token offset changed', direct, { last_start: atom(Number(attrFirst(direct, 'last_start')) + 1) }],
  ]) {
    const changed = input.map(candidate => candidate.id === wire.id ? patch(wire, fields) : candidate);
    const result = stageResult('syntax_to_plan', changed);
    if (result.wires.some(candidate => candidate.type === 'ground.application_authority')
      || result.outputs.some(candidate => candidate.type === 'plan.arithmetic_goal')) accepted.push(label);
  }
  assert.deepEqual(accepted, []);

  const proof = one(input, 'ground.application_anchor_proof', wire => attrFirst(wire, 'origin') === direct.id);
  const missing = input.filter(wire => wire.id !== proof.id);
  assertDenied(stageResult('syntax_to_plan', missing), 'missing anchor proof');
  const duplicate = patch(proof, { occurrence: atom(2) }, 'fixture.duplicate_anchor_proof');
  assertDenied(stageResult('syntax_to_plan', [...input, duplicate]), 'competing anchor proof');
});

test('a sealed application requires the complete unchanged turn at planning', async () => {
  const text = 'Subtract 17 from 52.';
  const turn = await capture(text, subtraction);
  assert.equal(turn.reply, '35');
  const input = inputAt(turn, 'syntax_to_plan');
  const raw = one(input, 'turn.input');
  const changed = input.map(wire => wire.id === raw.id
    ? patch(raw, { text: str(text + ' Round to the nearest ten.') })
    : wire);
  const planned = stageResult('syntax_to_plan', changed);
  assertDenied(planned, 'unchecked instruction appended to the same turn ID');
  assert.ok(!planned.outputs.some(wire => wire.type === 'plan.arithmetic_node'));
});
