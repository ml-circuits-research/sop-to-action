import { Circuit } from '../core/circuit.mjs';
import { attrFirst } from '../core/sop.mjs';

const OPERATORS = new Map([
  ['+', { op: 'add', precedence: 1 }],
  ['-', { op: 'subtract', precedence: 1 }],
  ['*', { op: 'multiply', precedence: 2 }],
  ['/', { op: 'divide', precedence: 2 }],
  ['percent_of', { op: 'percent_of', precedence: 2 }],
]);
const SYMBOLS = new Map([['×', '*'], ['÷', '/'], ['−', '-']]);
const DECIMAL = /^(?:\d+(?:\.\d+)?|\.\d+)$/u;
const MAX_TOKENS = 40;
const MAX_DEPTH = 24;
const MAX_NODES = 60;

function tokenize(text, lexicon) {
  const raw = text.toLowerCase().match(/\d+(?:\.\d+)?|\.\d+|[a-z]+|[^\s]/gu) ?? [];
  const tokens = [];
  for (let index = 0; index < raw.length; index++) {
    const word = raw[index];
    const pair = lexicon.get([word, raw[index + 1]].join(' '));
    if (pair) {
      tokens.push(pair);
      index++;
    } else if (word !== ',') {
      tokens.push(lexicon.get(word) ?? SYMBOLS.get(word) ?? word);
    } else if (!['-', '+', '*', '/'].includes(lexicon.get(raw[index + 1]) ?? raw[index + 1])) {
      return [];
    }
  }
  return tokens;
}

function literal(value) {
  return { op: 'literal', value };
}

function binary(op, left, right) {
  return { op, left, right };
}

function readExpression(tokens) {
  let index = 0;
  function atom() {
    const token = tokens[index++];
    if (DECIMAL.test(token ?? '')) return literal(token);
    if (token === '(') {
      const nested = expression(0);
      return tokens[index++] === ')' ? nested : null;
    }
    if (token === '+' || token === '-') {
      const signed = atom();
      if (signed) return token === '+' ? signed : binary('subtract', literal('0'), signed);
    }
    return null;
  }
  function expression(minPrecedence) {
    let left = atom();
    while (left) {
      const operator = OPERATORS.get(tokens[index]);
      if (!operator || operator.precedence < minPrecedence) return left;
      index++;
      const right = expression(operator.precedence + 1);
      if (!right) return null;
      left = operator.op === 'percent_of'
        ? binary('multiply', binary('divide', left, literal('100')), right)
        : binary(operator.op, left, right);
    }
    return null;
  }
  const root = expression(0);
  return index === tokens.length && root?.op !== 'literal' ? root : null;
}

export function parseExpression([grammar], node) {
  const lexicon = new Map(Object.entries(JSON.parse(attrFirst(grammar, 'words'))));
  const tokens = tokenize(attrFirst(node, 'text'), lexicon);
  const root = tokens.length <= MAX_TOKENS && readExpression(tokens);
  if (!root) return {};

  const circuit = new Circuit();
  const nodes = [];
  function project(ast, depth = 0) {
    if (depth >= MAX_DEPTH || nodes.length >= MAX_NODES) return null;
    const left = ast.left && project(ast.left, depth + 1);
    const right = ast.right && project(ast.right, depth + 1);
    if ((ast.left && !left) || (ast.right && !right) || nodes.length >= MAX_NODES) return null;
    const id = [node.id, 'node', nodes.length].join('.');
    nodes.push(circuit.makeWire(id, 'plan.arithmetic_node', {
      op: ast.op, literal: ast.value, left, right,
    }, { literal: 'string', left: 'ref', right: 'ref' }));
    return id;
  }
  const rootId = project(root);
  if (!rootId) return {};
  const goal = circuit.makeWire(node.id + '.goal', 'plan.arithmetic_goal', {
    source: node.id, root: rootId, presentation: attrFirst(node, 'presentation'),
  }, { source: 'ref', root: 'ref' });
  return { add: [...nodes, goal] };
}
