import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { parseExpressionIr } from '../src/expression-ir.mjs';

const circuit = new Circuit();
const profile = parseSop(`
@g expr.grammar operator=$shape.unary operator=$shape.loose operator=$shape.tight operator=$shape.right lexeme=$square lexeme=$diamond lexeme=$arrow lexeme=$arrow_direct lexeme=$number open="[" close="]" separator=";"
@shape.unary expr.operator fixity=prefix right_bp=90
@shape.loose expr.operator fixity=infix left_bp=10 right_bp=11 allow_separator=true
@shape.tight expr.operator fixity=infix left_bp=30 right_bp=31
@shape.right expr.operator fixity=infix left_bp=5 right_bp=5
@square expr.lexeme surface="▫" operator=$shape.unary operator=$shape.loose
@diamond expr.lexeme surface="◇" operator=$shape.tight
@arrow expr.lexeme surface="🧮" operator=$shape.right
@arrow_direct expr.lexeme surface="🧮 par" operator=$shape.loose
@number expr.lexeme surface="neuf" literal="9"
`);

const change = (wire, slots) => ({ ...wire, attrs: { ...wire.attrs, ...slots } });
const literal = value => [writeVal(value, 'string')];
const slots = (wire, fields) => fields.map(field => attrFirst(wire, field));
function fixture(payload, wires = profile, prefix = '🪶 Content: ', suffix = '? Later.') {
  const turn = circuit.makeWire('turn', 'turn.input', { text: prefix + payload + suffix }, { text: 'string' });
  const inputs = [turn, ...wires];
  const query = circuit.makeWire('parse', 'tool.parse_expression_ir', {
    turn: 'turn', grammar: 'g', start: prefix.length, end: prefix.length + payload.length,
    text: payload, input: inputs.map(wire => wire.id),
  }, { turn: 'ref', grammar: 'ref', text: 'string', input: 'ref' });
  return { inputs, query };
}

function evaluate({ inputs, query }) {
  const output = parseExpressionIr(inputs, query).add;
  const result = output.find(wire => wire.type === 'expr.parse_result');
  const byId = new Map(output.map(wire => [wire.id, wire]));
  return { output, result, byId };
}

function tree(result, byId) {
  const read = id => {
    const node = byId.get(id);
    assert.deepEqual(slots(node, ['query', 'turn']), ['parse', 'turn']);
    const [kind, operator, literal, tokenId, start, end] = slots(node, ['kind', 'operator', 'literal', 'token', 'start', 'end']);
    const token = byId.get(tokenId);
    const label = [kind, operator ?? literal ?? attrFirst(token, 'text'), Number(start), Number(end)];
    if (kind === 'infix') return [...label, read(attrFirst(node, 'left')), read(attrFirst(node, 'right'))];
    if (kind !== 'literal') return [...label, read(attrFirst(node, 'child'))];
    return label;
  };
  return read(attrFirst(result, 'root'));
}

test('a neutral tree retains grouping, fixities, order, precedence, and absolute UTF-16 token extents', () => {
  const payload = '[▫ 8 ◇ 2] 🧮 3 🧮 4';
  const { inputs, query } = fixture(payload);
  const { result, byId, output } = evaluate({ inputs, query });
  assert.equal(attrFirst(result, 'status'), 'parsed');
  assert.ok(output.every(wire => wire.type.startsWith('expr.')));
  assert.deepEqual(tree(result, byId), ['infix', 'shape.right', 12, 31,
    ['group', '[', 12, 21, ['infix', 'shape.tight', 13, 20,
      ['prefix', 'shape.unary', 13, 16, ['literal', '8', 15, 16]], ['literal', '2', 19, 20]]],
    ['infix', 'shape.right', 25, 31, ['literal', '3', 25, 26], ['literal', '4', 30, 31]]]);
  const tokens = attrValues(result, 'token').map(id => byId.get(id));
  assert.deepEqual(tokens.map(wire => slots(wire, ['index', 'text', 'start', 'end'])), [
    ['0', '[', '12', '13'], ['1', '▫', '13', '14'], ['2', '8', '15', '16'],
    ['3', '◇', '17', '18'], ['4', '2', '19', '20'], ['5', ']', '20', '21'],
    ['6', '🧮', '22', '24'], ['7', '3', '25', '26'], ['8', '🧮', '27', '29'], ['9', '4', '30', '31'],
  ]);
  assert.deepEqual(tokens.map(wire => attrFirst(wire, 'gap')), ['', '', ' ', ' ', ' ', '', ' ', ' ', ' ', ' ']);
  const groups = output.filter(wire => attrFirst(wire, 'kind') === 'group');
  assert.equal(attrFirst(byId.get(attrFirst(groups[0], 'close')), 'text'), ']');
  assert.equal(attrValues(result, 'node').length, 9);
});

test('one surface supports separate fixities, longest aliases retain exact raw bytes, and binding power is data', () => {
  const payload = '8 ; 🧮  PAR Neuf ▫ 2 ◇ 3';
  const { result, byId } = evaluate(fixture(payload, profile, '', ''));
  assert.equal(attrFirst(result, 'status'), 'parsed');
  const tokens = attrValues(result, 'token').map(id => byId.get(id));
  assert.deepEqual(tokens.map(wire => attrFirst(wire, 'text')), ['8', ';', '🧮  PAR', 'Neuf', '▫', '2', '◇', '3']);
  assert.equal(attrFirst(tokens[2], 'lexeme'), 'arrow_direct');
  assert.equal(attrFirst(tokens[3], 'literal'), '9');
  assert.deepEqual(attrValues(tokens[4], 'operator'), ['shape.unary', 'shape.loose']);
  assert.deepEqual(tree(result, byId), ['infix', 'shape.loose', 0, 24,
    ['infix', 'shape.loose', 0, 16, ['literal', '8', 0, 1], ['literal', '9', 12, 16]],
    ['infix', 'shape.tight', 19, 24, ['literal', '2', 19, 20], ['literal', '3', 23, 24]]]);
  const left = byId.get(attrFirst(byId.get(attrFirst(result, 'root')), 'left'));
  assert.equal(attrFirst(byId.get(attrFirst(left, 'separator')), 'text'), ';');

  const before = evaluate(fixture('8 ▫ 2 ◇ 3', profile, '', ''));
  const changed = profile.map(wire => wire.id === 'shape.loose'
    ? change(wire, { left_bp: ['45'], right_bp: ['46'] }) : wire);
  const after = evaluate(fixture('8 ▫ 2 ◇ 3', changed, '', ''));
  assert.equal(attrFirst(before.byId.get(attrFirst(before.result, 'root')), 'operator'), 'shape.loose');
  assert.equal(attrFirst(after.byId.get(attrFirst(after.result, 'root')), 'operator'), 'shape.tight');
});

test('invalid syntax, undeclared separators, quote tokens, and malformed policies emit no partial IR', () => {
  for (const [payload, reason] of [
    ['8 ◇ 2 explain', 'token'], ['8 2', 'syntax'], ['[8 ◇ 2', 'syntax'],
    ['8 ; ◇ 2', 'syntax'], ['8 ;', 'syntax'], ['“8 ◇ 2”', 'token'],
  ]) {
    const { result, output } = evaluate(fixture(payload));
    assert.deepEqual(slots(result, ['status', 'reason']), ['invalid', reason], payload);
    assert.equal(output.length, 1);
  }
  const conflict = profile.map(wire => wire.id === 'arrow_direct'
    ? change(wire, { surface: literal('🧮') }) : wire);
  const duplicateFixity = profile.map(wire => wire.id === 'square'
    ? change(wire, { operator: ['$shape.tight', '$shape.loose'] }) : wire);
  const badMatch = profile.map(wire => wire.id === 'g'
    ? change(wire, { close: [writeVal(']', 'string'), writeVal(')', 'string')] }) : wire);
  for (const policy of [conflict, duplicateFixity, badMatch]) {
    const { result, output } = evaluate(fixture('8 ◇ 2', policy));
    assert.deepEqual(slots(result, ['status', 'reason']), ['invalid', 'policy']);
    assert.equal(output.length, 1);
  }
});

test('source substitution, surrogate splitting, wrong turn or operands, and budgets fail closed', () => {
  const { query, inputs } = fixture('8 ◇ 2');
  for (const patch of [
    { text: literal('8 ◇ 3') }, { start: ['1'] }, { end: ['9999'] }, { turn: ['$other'] },
    { start: ['1'], end: ['2'], text: literal(attrFirst(inputs[0], 'text').slice(1, 2)) },
  ]) {
    const { result } = evaluate({ query: change(query, patch), inputs });
    assert.deepEqual(slots(result, ['status', 'reason']), ['invalid', 'source']);
  }
  const wrongInventory = change(query, { input: [...query.attrs.input.slice(1), '$g'] });
  assert.equal(attrFirst(evaluate({ query: wrongInventory, inputs }).result, 'reason'), 'policy');
  for (const payload of ['▫ '.repeat(25) + '1', Array(42).fill('8').join(' ◇ ')]) {
    const { result, output } = evaluate(fixture(payload));
    assert.deepEqual(slots(result, ['status', 'reason']), ['limit', 'budget']);
    assert.equal(output.length, 1);
  }
});

test('declared symbolic aliases can end immediately before a decimal without splitting other identifiers', () => {
  const configured = profile.map(wire => wire.id === 'arrow_direct'
    ? change(wire, { decimal_right_boundary: ['true'] }) : wire);
  const payload = '8🧮PAR25.5';
  const { result, byId } = evaluate(fixture(payload, configured, '🗺 ', ''));
  assert.equal(attrFirst(result, 'status'), 'parsed', attrFirst(result, 'reason'));
  assert.deepEqual(attrValues(result, 'token').map(id => slots(byId.get(id), ['text', 'start', 'end', 'gap'])), [
    ['8', '3', '4', ''], ['🧮PAR', '4', '9', ''], ['25.5', '9', '13', ''],
  ]);
  const root = byId.get(attrFirst(result, 'root'));
  assert.equal(attrFirst(root, 'operator'), 'shape.loose');
  assert.equal(attrFirst(byId.get(attrFirst(root, 'right')), 'literal'), '25.5');

  for (const [raw, policy] of [[payload, profile], ['8🧮PARK25', configured], ['8🧮PAR25x', configured]]) {
    const invalid = evaluate(fixture(raw, policy, '', '')).result;
    assert.deepEqual(slots(invalid, ['status', 'reason']), ['invalid', 'token']);
  }
});

test('exact lexemes outrank compact splits and competing compact partitions are refused', () => {
  const original = profile.map(wire => wire.id === 'arrow_direct'
    ? change(wire, { decimal_right_boundary: ['true'] }) : wire);
  function extend(lexeme) {
    return [...original.map(wire => wire.id === 'g'
      ? change(wire, { lexeme: [...wire.attrs.lexeme, '$more'] }) : wire), parseSop(lexeme)[0]];
  }
  const exact = extend('@more expr.lexeme surface="🧮 par2" operator=$shape.tight');
  const { result, byId } = evaluate(fixture('8🧮par2 3', exact, '', ''));
  assert.equal(attrFirst(byId.get(attrFirst(result, 'root')), 'operator'), 'shape.tight');
  const ambiguous = extend('@more expr.lexeme surface="🧮 par2" operator=$shape.tight decimal_right_boundary=true');
  assert.deepEqual(slots(evaluate(fixture('8🧮par23', ambiguous, '', '')).result, ['status', 'reason']), ['invalid', 'token']);
});
