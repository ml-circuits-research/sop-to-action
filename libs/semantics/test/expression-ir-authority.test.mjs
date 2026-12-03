import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { executeWaves } from '../../kernel/src/wave-executor.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { parseExpressionIr } from '../src/expression-ir.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

function question(expression) {
  return [
    '@question syntax.nominal head="What"',
    '@ask syntax.clause form=interrogative verb="is" complement=$question subject=$expression',
    '@expression syntax.nominal head=' + JSON.stringify(expression),
  ].join('\n');
}
const divide = [
  '@question syntax.nominal head="What"',
  '@ask syntax.clause form=interrogative verb="is" complement=$question subject=$left',
  '@left syntax.nominal head="72"',
  '@verb syntax.clause form=nonfinite verb="divided"',
  '@by syntax.relation marker="by" from=$verb to=$right',
  '@right syntax.nominal dependent="8" head="Answer"',
  '@presentation syntax.relation marker="with" from=$left to=$shape',
  '@shape syntax.nominal dependent="just" dependent="the" head="number"',
  '@operator syntax.relation from=$left to=$verb',
].join('\n');

const ref = value => [writeVal(value, 'ref')];
const str = value => [writeVal(value, 'string')];
const patch = (wire, slots) => ({ ...wire, attrs: { ...wire.attrs, ...slots } });
const one = (wires, type, predicate = () => true) => {
  const matching = wires.filter(wire => wire.type === type && predicate(wire));
  assert.equal(matching.length, 1, type);
  return matching[0];
};

async function run(text, syntax) {
  const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: { name: 'exact-expression-fixture' } });
  try {
    return await app.createSession().turn(text, { captureStages: true, syntaxSopOverride: syntax });
  } finally {
    await app.close();
  }
}

function stageInput(turn, stageName) {
  const stage = turn.stages.find(stage => stage.name === stageName);
  return parseSop(stage.input).filter(wire => wire.id !== 'stage.' + stageName + '.entry');
}

function runStage(stageName, input) {
  const { validator, program: [{ stage, registry, defaults, limits }] } = compileWireProgram(null, stageName);
  const present = new Set(input.map(wire => wire.id));
  const inputs = mergeWireDefaults(input, defaults.filter(wire => !present.has(wire.id)));
  assert.deepEqual(validator.validate(inputs.filter(wire => stage.inputTypes.has(wire.type)), {
    strictUnknownTypes: true, referenceWires: inputs,
  }).violations, []);
  const result = executeWireStage(inputs, stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  });
  assert.equal(result.status, 'quiescent', stageName);
  return result;
}

function plan(input) {
  const verification = runStage('expression_validation', input);
  return { ...runStage('syntax_to_plan', verification.wires), verification };
}

function assertDenied(result, label) {
  assert.ok(!result.wires.some(wire => wire.type === 'ground.expression_authority'), label);
  assert.ok(!result.outputs.some(wire => ['plan.arithmetic_goal', 'plan.goal'].includes(wire.type)), label);
}

function assertUnsealed(result, label) {
  assert.ok(!result.verification.outputs.some(wire => wire.type === 'ground.expression_verified'), label);
  assertDenied(result, label);
}

test('neutral groups and opaque unary/percentage operations survive independent arithmetic lowering', async () => {
  const expression = '-18% of (7 minus 2)';
  const turn = await run('Calculate ' + expression + '.', [
    '@command syntax.clause form=imperative verb="Calculate" complement=$operand',
    '@operand syntax.nominal head=' + JSON.stringify(expression),
  ].join('\n'));
  assert.equal(turn.reply, '-0.9');
  const { circuit } = turn;
  const lookup = id => circuit.get(id);
  const get = (wire, key) => lookup(attrFirst(wire, key));
  const parseResult = one(circuit.wires, 'expr.parse_result');
  const root = get(parseResult, 'root');
  assert.equal(attrFirst(root, 'kind'), 'infix');
  assert.equal(attrFirst(get(root, 'token'), 'text'), '% of');
  assert.equal(attrFirst(get(root, 'left'), 'kind'), 'prefix');
  assert.equal(attrFirst(get(root, 'right'), 'kind'), 'group');
  const collect = wire => {
    const op = attrFirst(wire, 'op');
    return op === 'literal' ? attrFirst(wire, 'literal') : [op, collect(get(wire, 'left')), collect(get(wire, 'right'))];
  };
  const accumulated = one(circuit.wires, 'plan.arithmetic_goal');
  assert.deepEqual(collect(get(accumulated, 'root')), [
    'multiply', ['divide', ['subtract', '0', '18'], '100'], ['subtract', '7', '2'],
  ]);
});

test('a receipt with unchanged IDs cannot authorize crossed operand order or a substituted token', async () => {
  const text = 'What is 13 - 4?';
  const turn = await run(text, question('13 - 4'));
  assert.equal(turn.reply, '9');
  const input = stageInput(turn, 'expression_validation');
  const parseResult = one(input, 'expr.parse_result');
  const root = one(input, 'expr.node', wire => wire.id === attrFirst(parseResult, 'root'));
  const left = one(input, 'expr.node', wire => wire.id === attrFirst(root, 'left'));
  const right = one(input, 'expr.node', wire => wire.id === attrFirst(root, 'right'));
  const token = one(input, 'expr.token', wire => wire.id === attrFirst(root, 'token'));
  one(plan(input).wires, 'ground.expression_authority');
  for (const [label, wire, changes] of [
    ['swapped operands', root, { left: ref(right.id), right: ref(left.id) }],
    ['literal cannot stand in for infix token', root, { token: ref(attrFirst(left, 'token')) }],
    ['substituted literal payload', left, { literal: str('18') }],
    ['lookalike operator text', token, { text: str('+') }],
  ]) {
    assertUnsealed(plan(input.map(candidate => candidate.id === wire.id ? patch(wire, changes) : candidate)), label);
  }
});

test('the nonfinite operator requires original verb, marker, ordered operand owners and complete scope', async () => {
  const text = 'What is 72 divided by 8? Answer with just the number.';
  const turn = await run(text, divide);
  assert.equal(turn.reply, '9');
  const input = stageInput(turn, 'expression_validation');
  const baseline = plan(input);
  const proof = one(baseline.wires, 'ground.expression_operator_clause');
  const verb = one(input, 'syntax.clause', wire => attrFirst(wire, 'form') === 'nonfinite');
  const marker = one(input, 'syntax.relation', wire => attrFirst(wire, 'marker') === 'by');
  const outside = one(input, 'syntax.relation', wire => attrFirst(wire, 'to') === verb.id);
  const right = one(input, 'syntax.nominal', wire => attrFirst(wire, 'head') === 'Answer');
  const left = one(input, 'syntax.nominal', wire => attrFirst(wire, 'head') === '72');
  const rightSpan = one(input, 'turn.lexical_span', wire => attrFirst(wire, 'source') === right.id
    && attrFirst(wire, 'text') === '8');
  const operator = one(input, 'expr.node', wire => wire.id === attrFirst(proof, 'operator'));
  assert.deepEqual(['clause', 'attachment', 'argument', 'left', 'right'].map(slot => attrFirst(proof, slot)),
    [verb.id, outside.id, marker.id, left.id, right.id]);
  assert.deepEqual(attrValues(operator, 'left').length, 1);
  for (const [wire, changes] of [
    [marker, { to: ref(left.id) }],
    [outside, { from: ref(right.id) }],
    [rightSpan, { source: ref(left.id) }],
    [operator, { left: ref(attrFirst(operator, 'right')), right: ref(attrFirst(operator, 'left')) }],
  ]) assertDenied(plan(input.map(candidate => candidate.id === wire.id ? patch(wire, changes) : candidate)), wire.id);
  assertDenied(plan([...input, ...parseSop('@outside_action syntax.clause form=nonfinite verb="divide"')]), 'extra operation');
});

test('ordered interval forgeries still cannot change association, precedence, or the selected alias', async () => {
  for (const [expression, expected, join] of [
    ['13 - 5 - 2', '6', 'right'],
    ['2 + 3 * 4', '14', 'left'],
  ]) {
    const turn = await run('What is ' + expression + '?', question(expression));
    assert.equal(turn.reply, expected);
    const input = stageInput(turn, 'expression_validation');
    const parsed = one(input, 'expr.parse_result');
    const find = id => input.find(wire => wire.id === id);
    const get = (wire, slot) => find(attrFirst(wire, slot));
    const root = get(parsed, 'root');
    const inner = get(root, join === 'right' ? 'left' : 'right');
    const [first, middle, last] = join === 'right'
      ? [get(inner, 'left'), get(inner, 'right'), get(root, 'right')]
      : [get(root, 'left'), get(inner, 'left'), get(inner, 'right')];
    const connect = (left, right, tokenOwner) => ({
      left: ref(left.id), right: ref(right.id),
      token: tokenOwner.attrs.token, operator: tokenOwner.attrs.operator,
      start: left.attrs.start, end: right.attrs.end,
    });
    const innerChanges = join === 'right' ? connect(middle, last, root) : connect(first, middle, root);
    const newInner = patch(inner, innerChanges);
    const rootChanges = join === 'right' ? connect(first, newInner, inner) : connect(newInner, last, inner);
    assertUnsealed(plan(input.map(wire => {
      if (wire.id === root.id) return patch(wire, rootChanges);
      if (wire.id === inner.id) return newInner;
      return wire;
    })), expression + ' regrouping');
  }

  const turn = await run('What is 13 - 4?', question('13 - 4'));
  const input = stageInput(turn, 'expression_validation');
  const parsed = one(input, 'expr.parse_result');
  const root = one(input, 'expr.node', wire => wire.id === attrFirst(parsed, 'root'));
  const token = one(input, 'expr.token', wire => wire.id === attrFirst(root, 'token'));
  const plus = one(input, 'expr.lexeme', wire => attrFirst(wire, 'surface') === '+');
  const impostor = attrValues(plus, 'operator').find(id => input.some(wire =>
    wire.id === id && attrFirst(wire, 'fixity') === 'infix'));
  assert.ok(impostor);
  for (const alias of [token.attrs.lexeme, ref(plus.id)]) {
    assertUnsealed(plan(input.map(wire => {
      if (wire.id === root.id) return patch(wire, { operator: ref(impostor) });
      if (wire.id === token.id) return patch(wire, { operator: plus.attrs.operator, lexeme: alias });
      return wire;
    })), 'minus bytes cannot acquire an addition operation');
  }
});

test('a fake whitespace gap cannot erase an original operator and operand', async () => {
  const turn = await run('What is 13 - 4 times 2?', question('13 - 4 times 2'));
  assert.equal(turn.reply, '5');
  const input = stageInput(turn, 'expression_validation');
  const parsed = one(input, 'expr.parse_result');
  const find = id => input.find(wire => wire.id === id);
  const get = (wire, slot) => find(attrFirst(wire, slot));
  const root = get(parsed, 'root');
  const inner = get(root, 'right');
  const removed = get(inner, 'left');
  const keep = get(inner, 'right');
  const lastToken = get(keep, 'token');
  const removedTokens = [attrFirst(removed, 'token'), attrFirst(inner, 'token')];
  const removedNodes = [removed.id, inner.id];
  const keepRefs = (refs, forbidden) => refs.filter(reference => !forbidden.some(id => reference === ref(id)[0]));
  const altered = input.map(wire => {
    if (wire.id === root.id) return patch(wire, { right: ref(keep.id) });
    if (wire.id === lastToken.id) return patch(wire, { index: [writeVal(2)], gap: str(' ') });
    if (wire.id === parsed.id) return patch(wire, {
      node: keepRefs(wire.attrs.node, removedNodes), token: keepRefs(wire.attrs.token, removedTokens),
    });
    return wire;
  });
  assertUnsealed(plan(altered), 'a raw interval containing 4 times is not whitespace');
});

test('general Pratt profiles retain the inherited minimum across the left spine of a right argument', async () => {
  const expression = '1 - 2 + 3 * 4';
  const turn = await run('What is ' + expression + '?', question(expression));
  assert.equal(turn.reply, '11');
  const input = stageInput(turn, 'expression_validation');
  const query = one(input, 'tool.parse_expression_ir');
  const bp = new Map([
    ['expr.operator.minus', { left_bp: ['5'], right_bp: ['10'] }],
    ['expr.operator.plus', { left_bp: ['3'], right_bp: ['25'] }],
    ['expr.operator.times', { left_bp: ['20'], right_bp: ['21'] }],
  ]);
  const policy = input.map(wire => bp.has(wire.id) ? patch(wire, bp.get(wire.id)) : wire);
  const operands = new Set(attrValues(query, 'input'));
  const native = executeWaves(
    policy.filter(wire => operands.has(wire.id) || wire.id === query.id),
    new Map([['tool.parse_expression_ir', { execute: parseExpressionIr }]]),
    { scope: 'expression_analysis' },
  );
  assert.equal(native.status, 'quiescent');
  const parsed = one(native.wires, 'expr.parse_result');
  const node = spelling => one(native.wires, 'expr.node', wire => native.wires.some(token =>
    token.id === attrFirst(wire, 'token') && attrFirst(token, 'text') === spelling));
  const minus = node('-');
  const plus = node('+');
  const times = node('*');
  const first = node('1');
  const second = node('2');
  const third = node('3');
  const fourth = node('4');
  assert.equal(attrFirst(parsed, 'root'), times.id);
  assert.equal(attrFirst(times, 'left'), plus.id);
  assert.equal(attrFirst(plus, 'left'), minus.id);

  const generated = wire => ['expr.parse_result', 'expr.token', 'expr.node'].includes(wire.type)
    || (wire.type === 'exec.receipt' && attrFirst(wire, 'activation') === query.id);
  const full = [...policy.filter(wire => !generated(wire)), ...native.wires.filter(generated)];
  one(plan(full).wires, 'ground.expression_authority');

  const attach = (left, right) => ({ left: ref(left.id), right: ref(right.id), start: left.attrs.start, end: right.attrs.end });
  const forgedPlus = patch(plus, attach(second, third));
  const forgedTimes = patch(times, attach(forgedPlus, fourth));
  const forgedMinus = patch(minus, attach(first, forgedTimes));
  const forgeries = new Map([forgedMinus, forgedPlus, forgedTimes].map(wire => [wire.id, wire]));
  const altered = full.map(wire => wire.id === parsed.id
    ? patch(wire, { root: ref(minus.id) }) : forgeries.get(wire.id) ?? wire);
  assertUnsealed(plan(altered), 'the plus node inherits a minimum of 10 but declares left power 3');
});

test('planning rechecks current raw nodes against earlier completed expression validation', async () => {
  const turn = await run('What is 13 - 4?', question('13 - 4'));
  assert.equal(turn.reply, '9');
  const input = stageInput(turn, 'syntax_to_plan');
  const parsed = one(input, 'expr.parse_result');
  const root = one(input, 'expr.node', wire => wire.id === attrFirst(parsed, 'root'));
  const right = one(input, 'expr.node', wire => wire.id === attrFirst(root, 'right'));
  const token = one(input, 'expr.token', wire => wire.id === attrFirst(root, 'token'));
  const turnInput = one(input, 'turn.input');
  one(runStage('syntax_to_plan', input).wires, 'ground.expression_authority');
  for (const [wire, changes] of [
    [root, { left: root.attrs.right, right: root.attrs.left }],
    [root, { operator: ref('expr.operator.plus') }],
    [right, { literal: str('8') }],
    [parsed, { root: ref(right.id) }],
    [token, { text: str('+') }],
    [turnInput, { text: str('What is 13 + 4?') }],
  ]) {
    const crossed = input.map(candidate => candidate.id === wire.id ? patch(wire, changes) : candidate);
    assertDenied(runStage('syntax_to_plan', crossed), wire.type + ' changed after validation');
  }
});

test('compact declared percentage aliases preserve the operand through verification and execution', async () => {
  for (const [expression, expected] of [['18%of250', '45'], ['20%OF12.5', '2.5'], ['30% of250', '75']]) {
    const turn = await run('Compute ' + expression + '.', [
      '@command syntax.clause form=imperative verb="Compute" complement=$operand',
      '@operand syntax.nominal head=' + JSON.stringify(expression),
    ].join('\n'));
    assert.equal(turn.reply, expected, expression);
    const compact = one(turn.circuit.wires, 'expr.token', wire => attrFirst(wire, 'lexeme') === 'expr.lexeme.pct_of');
    const operator = attrFirst(compact, 'text');
    assert.equal(operator.replace(/\s+/gu, '').toLowerCase(), '%of');
    assert.equal(Number(attrFirst(compact, 'end')) - Number(attrFirst(compact, 'start')), operator.length);
  }
});
