import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const countPrompt = 'Count “divide” in “divide then divide”.';
const repeatPrompt = 'Repeat “Leave then return.”';
const count = [
  '@action syntax.clause form=imperative verb="Count" modifier="then" complement=$needle',
  '@needle syntax.nominal head="divide"',
  '@marker syntax.relation marker="in" from=$action to=$source',
  '@source syntax.nominal head="divide"',
  '@inside_link syntax.relation from=$source to=$inner',
  '@inner syntax.nominal head="divide"',
].join('\n');
const repeat = [
  '@action syntax.clause form=imperative verb="Repeat" modifier="then" complement=$source',
  '@source syntax.nominal head="Leave"',
  '@inside_link syntax.relation from=$source to=$inner',
  '@inner syntax.nominal head="return"',
].join('\n');

const refs = (...ids) => ids.map(id => writeVal(id, 'ref'));
const str = value => [writeVal(value, 'string')];
const atom = value => [writeVal(value)];
const patch = (wire, attrs) => ({ ...wire, attrs: { ...wire.attrs, ...attrs } });

function one(wires, type, check = () => true) {
  const selected = wires.filter(wire => wire.type === type && check(wire));
  assert.equal(selected.length, 1, type);
  return selected[0];
}

async function capture(text, syntax) {
  const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: { name: 'literal-authority-audit' } });
  try {
    return await app.createSession().turn(text, { syntaxSopOverride: syntax, captureStages: true });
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

function inputAt(turn, name) {
  return parseSop(turn.stages.find(stage => stage.name === name).input)
    .filter(wire => wire.id !== 'stage.' + name + '.entry' && !sourceMethod(wire));
}

function stageResult(name, wires) {
  const { validator, program: [{ stage, registry, defaults, limits }] } = compileWireProgram(null, name);
  const inputs = mergeWireDefaults(wires, defaults);
  const selected = inputs.filter(wire => stage.inputTypes.has(wire.type));
  assert.deepEqual(validator.validate(selected, { strictUnknownTypes: true, referenceWires: inputs }).violations, []);
  const result = executeWireStage(inputs, stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  });
  assert.equal(result.status, 'quiescent', name);
  return result;
}

function originalLayout(wires) {
  const receipt = one(wires, 'exec.receipt', wire => attrFirst(wire, 'scope') === 'syntax_to_semantics'
    && attrFirst(wire, 'operation') === 'tool.verify_action_layout');
  return one(wires, 'tool.action_layout_result', wire => attrValues(receipt, 'writes').includes(wire.id));
}

function actionSpan(wires, field) {
  return one(wires, 'turn.lexical_span', wire => attrFirst(wire, 'source') === 'action' && attrFirst(wire, 'field') === field);
}

function mutate(wires, original, attrs) {
  return wires.map(wire => wire.id === original.id ? patch(wire, attrs) : wire);
}

function assertNoTextGoal(plan, message) {
  assert.ok(!plan.wires.some(wire => wire.type === 'ground.application_authority'), message);
  assert.ok(!plan.outputs.some(wire => wire.type === 'plan.text_goal'), message);
}

test('count and unary repeat preserve payload bytes while accounting for the same interior roles', async () => {
  for (const [prompt, syntax, operation, expected, payload] of [
    [countPrompt, count, 'count', '2', 'divide then divide'],
    [repeatPrompt, repeat, 'repeat', 'Leave then return.', 'Leave then return.'],
  ]) {
    const turn = await capture(prompt, syntax);
    assert.equal(turn.reply, expected);
    const { circuit } = turn;
    const authority = one(circuit.wires, 'ground.application_authority');
    const value = circuit.get(attrFirst(authority, 'first'));
    assert.equal(attrFirst(value, 'text'), payload);
    assert.deepEqual(attrValues(value, 'support').map(id => {
      const span = circuit.get(id);
      return [attrFirst(span, 'source'), attrFirst(span, 'field'), attrFirst(span, 'text')];
    }), [['action', 'modifier', 'then'], ['inner', 'head', operation === 'count' ? 'divide' : 'return']]);
    const ownership = one(circuit.wires, 'ground.literal_edge', wire => attrFirst(wire, 'edge') === 'inside_link');
    assert.equal(attrFirst(ownership, 'value'), value.id);
    const goal = one(circuit.wires, 'plan.text_goal');
    assert.equal(attrFirst(goal, 'mode'), operation);
    assert.ok(attrValues(goal, 'legacy_application').includes(authority.id));
    assert.equal(attrFirst(goal, 'text'), payload);
    assert.equal(attrFirst(goal, 'argument'), operation === 'count' ? 'divide' : undefined);
    assert.equal(circuit.get('inside_link').type, 'syntax.relation');
    assert.deepEqual(circuit.byType('sem.literal_residual'), []);
  }
});

test('the same words outside the quote and edges crossing distinct literal values do not gain authority', async () => {
  const outer = await capture('Count “divide” then in “divide divide”.', count);
  assert.deepEqual(outer.circuit.byType('ground.application_authority'), []);
  assert.deepEqual(outer.circuit.byType('tool.text_transform'), []);
  assert.equal(attrFirst(originalLayout(outer.circuit.wires), 'status'), 'invalid');

  const utterance = await capture(countPrompt, count);
  const inputs = inputAt(utterance, 'syntax_to_plan');
  const edge = one(inputs, 'syntax.relation', wire => wire.id === 'inside_link');
  for (const endpoint of [{ from: refs('needle') }, { to: refs('needle') }, { to: refs('action') }]) {
    const plan = stageResult('syntax_to_plan', mutate(inputs, edge, endpoint));
    assertNoTextGoal(plan, JSON.stringify(endpoint));
    const residual = one(plan.wires, 'sem.literal_residual', wire => attrFirst(wire, 'owner') === edge.id);
    assert.equal(attrFirst(residual, 'reason'), 'unowned_edge');
  }
});

test('native rechecking refuses changed inspected bytes or source fields before sealing', async () => {
  const turn = await capture(countPrompt, count);
  const inputs = inputAt(turn, 'expression_analysis');
  const span = actionSpan(inputs, 'modifier');
  const owner = one(inputs, 'syntax.clause', wire => wire.id === 'action');
  const baseline = stageResult('expression_analysis', inputs);
  one(stageResult('expression_validation', baseline.wires).outputs, 'ground.application_verified');
  for (const [wire, attrs] of [
    [span, { start: atom(Number(attrFirst(span, 'start')) + 1) }],
    [span, { source: refs('source') }],
    [owner, { modifier: str('well') }],
  ]) {
    const analysis = stageResult('expression_analysis', mutate(inputs, wire, attrs));
    const validation = stageResult('expression_validation', analysis.wires);
    assert.ok(!validation.outputs.some(wire => wire.type === 'ground.application_verified'), wire.id);
  }
});

test('a single stale support or inspect list cannot acquire a validation proof', async () => {
  const turn = await capture(countPrompt, count);
  const inputs = inputAt(turn, 'expression_validation');
  const layout = originalLayout(inputs);
  const query = one(inputs, 'tool.verify_action_layout', wire => wire.id === attrFirst(layout, 'query'));
  const modifier = actionSpan(inputs, 'modifier');
  const source = one(inputs, 'tool.action_source_value', wire => attrFirst(wire, 'layout') === layout.id
    && attrFirst(wire, 'owner') === 'source');
  const checks = [
    [source, { support: source.attrs.support.filter(value => value !== refs(modifier.id)[0]) }],
    [query, { inspect: query.attrs.inspect.filter(value => value !== refs(modifier.id)[0]) }],
  ];
  for (const [wire, attrs] of checks) {
    const validation = stageResult('expression_validation', mutate(inputs, wire, attrs));
    assert.ok(!validation.outputs.some(candidate => candidate.type === 'ground.application_verified'), wire.id);
  }
});

test('validation uses source snapshots captured by the native calls, rather than later carried bytes', async () => {
  const turn = await capture(countPrompt, count);
  const inputs = inputAt(turn, 'expression_validation');
  const span = actionSpan(inputs, 'modifier');
  const owner = one(inputs, 'syntax.clause', wire => wire.id === 'action');
  const originalTurn = one(inputs, 'turn.input');
  for (const [wire, attrs] of [
    [span, { start: atom(Number(attrFirst(span, 'start')) + 1) }],
    [owner, { modifier: str('well') }],
    [originalTurn, { text: str(countPrompt + ' Use uppercase.') }],
  ]) {
    const validation = stageResult('expression_validation', mutate(inputs, wire, attrs));
    if (wire === originalTurn) {
      assert.ok(!validation.outputs.some(candidate => candidate.type === 'ground.application_verified'));
    } else {
      assert.ok(!validation.outputs.some(candidate => candidate.type === 'ground.application_anchor_proof'
        && attrFirst(candidate, 'origin') === span.id));
    }
    assertNoTextGoal(stageResult('syntax_to_plan', validation.wires), wire.id);
  }
});

test('planning rejects changed inspected spans, original owner fields and support after sealing', async () => {
  const turn = await capture(countPrompt, count);
  const inputs = inputAt(turn, 'syntax_to_plan');
  const layout = originalLayout(inputs);
  const query = one(inputs, 'tool.verify_action_layout', wire => wire.id === attrFirst(layout, 'query'));
  const modifier = actionSpan(inputs, 'modifier');
  const owner = one(inputs, 'syntax.clause', wire => wire.id === 'action');
  const source = one(inputs, 'tool.action_source_value', wire => attrFirst(wire, 'layout') === layout.id
    && attrFirst(wire, 'owner') === 'source');
  const verified = one(inputs, 'ground.application_verified');
  assert.equal(attrFirst(verified, 'query'), query.id);

  for (const [wire, attrs] of [
    [modifier, { occurrence: atom(2) }],
    [modifier, { start: atom(Number(attrFirst(modifier, 'start')) + 1) }],
    [owner, { modifier: str('well') }],
    [source, { support: source.attrs.support.filter(value => value !== refs(modifier.id)[0]) }],
    [query, { inspect: query.attrs.inspect.filter(value => value !== refs(modifier.id)[0]) }],
  ]) {
    assertNoTextGoal(stageResult('syntax_to_plan', mutate(inputs, wire, attrs)), wire.id);
  }
});

test('over-budget original node and child inventories leave a typed residual and no plan', async () => {
  const turn = await capture(countPrompt, count);
  const inputs = inputAt(turn, 'syntax_to_plan');
  const tooManyNodes = Array.from({ length: 257 }, (_, index) =>
    `@unsupported.${index} syntax.clause form=fragment`).join('\n');
  const tooManyChildren = '@oversized syntax.coordination' + ' conjunct=$source'.repeat(513);
  for (const extra of [tooManyNodes, tooManyChildren]) {
    const planned = stageResult('syntax_to_plan', [...inputs, ...parseSop(extra)]);
    assertNoTextGoal(planned, 'over-budget syntax inventory');
    assert.ok(planned.wires.some(wire => wire.type === 'sem.literal_residual'
      && attrFirst(wire, 'reason') === 'scope_limit'));
  }
});
