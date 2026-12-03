import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrValues, readVal } from '../../kernel/src/sop.mjs';

const decimal = /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/u;
const symbol = /^[^\p{L}\p{M}\p{N}_\s]$/u;
const identifier = /^[\p{L}\p{M}_][\p{L}\p{M}\p{N}_]*$/u;
const scanPattern = /[0-9]+(?:\.[0-9]+)?|\.[0-9]+|[\p{L}\p{M}_][\p{L}\p{M}\p{N}_]*|[^\s]/gu;
const maxTokens = 40;
const maxDepth = 24;
const maxText = 4096;
const maxTurn = 16000;
const maxPolicyEntries = 256;

function slots(wire, key, kind) {
  const values = (wire?.attrs[key] ?? []).map(readVal);
  return values.every(value => value.kind === kind) ? values.map(value => value.v) : null;
}

function one(wire, key, kind) {
  const values = slots(wire, key, kind);
  return values?.length === 1 ? values[0] : undefined;
}

function integer(wire, key) {
  const value = one(wire, key, 'atom');
  const result = /^\d+$/u.test(value ?? '') ? Number(value) : NaN;
  return Number.isSafeInteger(result) ? result : NaN;
}

function splitsSurrogate(text, position) {
  const left = text.charCodeAt(position - 1);
  const right = text.charCodeAt(position);
  return left >= 0xd800 && left <= 0xdbff && right >= 0xdc00 && right <= 0xdfff;
}

function scan(text, offset = 0) {
  return Array.from(text.matchAll(scanPattern), match => ({
    text: match[0], key: match[0].toLowerCase(),
    start: offset + match.index, end: offset + match.index + match[0].length,
  }));
}

function operatorPolicy(wire) {
  const fixity = one(wire, 'fixity', 'atom');
  const left = integer(wire, 'left_bp');
  const right = integer(wire, 'right_bp');
  const allow = one(wire, 'allow_separator', 'atom');
  if (wire?.type !== 'expr.operator' || !['prefix', 'infix'].includes(fixity)
      || !(right >= 0 && right <= 1000)) return null;
  if (wire.attrs.allow_separator?.length && !['true', 'false'].includes(allow)) return null;
  if (fixity === 'prefix' && (wire.attrs.left_bp?.length || allow === 'true')) return null;
  if (fixity === 'infix' && !(left >= 0 && left <= 1000)) return null;
  return { id: wire.id, fixity, left, right, allowSeparator: allow === 'true' };
}

function lexemePolicy(wire, operators) {
  const surface = one(wire, 'surface', 'string');
  const literal = one(wire, 'literal', 'string');
  const refs = slots(wire, 'operator', 'ref');
  const boundary = one(wire, 'decimal_right_boundary', 'atom');
  if (wire?.type !== 'expr.lexeme' || !surface || surface.length > 128 || !refs
      || (wire.attrs.literal?.length && !decimal.test(literal ?? ''))) return null;
  const parts = scan(surface).map(part => part.key);
  if (!parts.length || parts.length > 8 || (parts.length === 1 && decimal.test(parts[0]))) return null;
  const uses = refs.map(id => operators.get(id));
  if (uses.some(op => !op) || new Set(uses.map(op => op.fixity)).size !== uses.length
      || (literal === undefined) === (uses.length === 0)) return null;
  if (wire.attrs.decimal_right_boundary?.length && !['true', 'false'].includes(boundary)) return null;
  const decimalRightBoundary = boundary === 'true';
  if (decimalRightBoundary && (!uses.length || parts.length !== 2 || !symbol.test(parts[0]) || !identifier.test(parts[1]))) {
    return null;
  }
  return { id: wire.id, parts, literal, uses, decimalRightBoundary };
}

function grammarPolicy(grammar, refs, inputs) {
  const ops = refs.operator.map(id => operatorPolicy(inputs.get(id)));
  if (ops.some(op => !op)) return null;
  const operators = new Map(ops.map(op => [op.id, op]));
  const lexemes = refs.lexeme.map(id => lexemePolicy(inputs.get(id), operators));
  if (lexemes.some(lexeme => !lexeme)) return null;
  const keys = lexemes.map(lexeme => JSON.stringify(lexeme.parts));
  if (new Set(keys).size !== keys.length) return null;

  const open = slots(grammar, 'open', 'string');
  const close = slots(grammar, 'close', 'string');
  const separator = slots(grammar, 'separator', 'string');
  if (!open || !close || !separator || open.length !== close.length) return null;
  const marks = [...open, ...close, ...separator];
  if (marks.length > 32 || marks.some(mark => !mark || scan(mark).length !== 1 || mark !== mark.trim()
      || decimal.test(mark) || mark !== mark.toLowerCase()) || new Set(marks).size !== marks.length
      || lexemes.some(lexeme => lexeme.parts.some(part => marks.includes(part)))) return null;

  const byFirst = new Map();
  for (const lexeme of lexemes) {
    const first = lexeme.parts[0];
    if (!byFirst.has(first)) byFirst.set(first, []);
    byFirst.get(first).push(lexeme);
  }
  for (const uses of byFirst.values()) uses.sort((a, b) => b.parts.length - a.parts.length);
  const punctuation = new Map([
    ...open.map((mark, index) => [mark, { kind: 'open', close: close[index] }]),
    ...close.map(mark => [mark, { kind: 'close' }]),
    ...separator.map(mark => [mark, { kind: 'separator' }]),
  ]);
  return { byFirst, punctuation };
}

// General scanner atoms keep identifiers intact. A flagged symbolic operator
// may separate a trailing decimal from its own declared identifier part.
function compactOperand(lexeme, scanned, index) {
  if (!lexeme.decimalRightBoundary) return null;
  const part = scanned[index + 1];
  const word = lexeme.parts[1];
  if (!part || part.text.slice(0, word.length).toLowerCase() !== word) return null;
  const value = part.text.slice(word.length);
  if (!/^[0-9]+$/u.test(value)) return null;
  const next = scanned[index + 2];
  const fraction = next?.start === part.end && /^\.[0-9]+$/u.test(next.text);
  const split = part.start + word.length;
  const operator = { ...part, text: part.text.slice(0, word.length), key: word, end: split };
  const number = { text: value + (fraction ? next.text : ''), start: split, end: fraction ? next.end : part.end };
  return { lexeme, operator, number: { ...number, key: number.text }, consumed: fraction ? 2 : 1 };
}

function tokenize(raw, offset, policy) {
  const scanned = scan(raw, offset);
  if (scanned.length > maxTokens * 8) return { reason: 'budget' };
  const tokens = [];
  for (let index = 0; index < scanned.length;) {
    if (tokens.length === maxTokens) return { reason: 'budget' };
    const first = scanned[index];
    const candidates = policy.byFirst.get(first.key) ?? [];
    let lexeme = candidates.find(candidate =>
      candidate.parts.every((part, shift) => scanned[index + shift]?.key === part));
    const compact = candidates.filter(candidate => candidate.parts.length > (lexeme?.parts.length ?? 0))
      .map(candidate => compactOperand(candidate, scanned, index)).filter(Boolean);
    if (compact.length > 1) return { reason: 'token' };
    if (compact.length) {
      const [match] = compact;
      scanned.splice(index + 1, match.consumed, match.operator, match.number);
      lexeme = match.lexeme;
    }
    if (lexeme) {
      const end = scanned[index + lexeme.parts.length - 1].end;
      tokens.push({
        kind: lexeme.literal === undefined ? 'operator' : 'literal',
        lexeme: lexeme.id, literal: lexeme.literal, uses: lexeme.uses,
        start: first.start, end, text: raw.slice(first.start - offset, end - offset),
      });
      index += lexeme.parts.length;
      continue;
    }
    const punctuation = policy.punctuation.get(first.key);
    if (punctuation) tokens.push({ ...first, ...punctuation });
    else if (decimal.test(first.text)) tokens.push({ ...first, kind: 'literal', literal: first.text });
    else return { reason: 'token' };
    index++;
  }
  return { tokens };
}

function readTree(tokens) {
  let index = 0;
  let bounded = true;
  const op = (token, fixity) => tokens[token]?.uses?.find(candidate => candidate.fixity === fixity);
  function read(minimum, depth) {
    if (depth >= maxDepth) {
      bounded = false;
      return null;
    }
    const at = index++;
    const token = tokens[at];
    let left;
    const prefix = op(at, 'prefix');
    if (token?.kind === 'literal') left = { kind: 'literal', token: at, height: 1, start: token.start, end: token.end };
    else if (token?.kind === 'open') {
      const child = read(0, depth + 1);
      const close = index++;
      if (!child || tokens[close]?.kind !== 'close' || tokens[close].key !== token.close) return null;
      left = { kind: 'group', token: at, child, close, height: child.height + 1, start: token.start, end: tokens[close].end };
    } else if (prefix) {
      const child = read(prefix.right, depth + 1);
      if (!child) return null;
      left = { kind: 'prefix', token: at, operator: prefix.id, child, height: child.height + 1, start: token.start, end: child.end };
    } else return null;
    if (left.height > maxDepth) {
      bounded = false;
      return null;
    }
    while (index < tokens.length) {
      const separator = tokens[index]?.kind === 'separator' ? index : undefined;
      const at = separator === undefined ? index : index + 1;
      const infix = op(at, 'infix');
      if (!infix || infix.left < minimum || (separator !== undefined && !infix.allowSeparator)) break;
      index = at + 1;
      const right = read(infix.right, depth + 1);
      if (!right) return null;
      const height = 1 + Math.max(left.height, right.height);
      if (height > maxDepth) {
        bounded = false;
        return null;
      }
      left = { kind: 'infix', token: at, operator: infix.id, separator, left, right, height, start: left.start, end: right.end };
    }
    return left;
  }
  const root = read(0, 0);
  if (!bounded) return { reason: 'budget' };
  return root && index === tokens.length ? { root } : { reason: 'syntax' };
}

function parse(inputs, query) {
  const byId = new Map(inputs.map(wire => [wire.id, wire]));
  const turn = byId.get(one(query, 'turn', 'ref'));
  const grammar = byId.get(one(query, 'grammar', 'ref'));
  const text = one(query, 'text', 'string');
  const source = one(turn, 'text', 'string');
  const start = integer(query, 'start');
  const end = integer(query, 'end');
  if (turn?.type !== 'turn.input' || source === undefined || !text
      || !(start >= 0 && end > start && end <= source.length) || splitsSurrogate(source, start)
      || splitsSurrogate(source, end) || source.slice(start, end) !== text) return { reason: 'source' };
  if (text.length > maxText || source.length > maxTurn || inputs.length > maxPolicyEntries + 2) return { reason: 'budget' };
  if (grammar?.type !== 'expr.grammar') return { reason: 'policy' };
  const operator = slots(grammar, 'operator', 'ref');
  const lexeme = slots(grammar, 'lexeme', 'ref');
  const inventory = slots(query, 'input', 'ref');
  if (!operator || !lexeme || !inventory) return { reason: 'policy' };
  const expected = new Set([turn.id, grammar.id, ...operator, ...lexeme]);
  if (expected.size !== 2 + operator.length + lexeme.length
      || expected.size !== inputs.length || expected.size !== byId.size || expected.size !== inventory.length
      || new Set(inventory).size !== expected.size || inventory.some(id => !expected.has(id) || !byId.has(id))) {
    return { reason: 'policy' };
  }
  const policy = grammarPolicy(grammar, { operator, lexeme }, byId);
  if (!policy) return { reason: 'policy' };
  const { tokens, reason } = tokenize(text, start, policy);
  if (!tokens) return { reason };
  return { tokens, ...readTree(tokens) };
}

export function parseExpressionIr(inputs, query) {
  const circuit = new Circuit();
  const turn = one(query, 'turn', 'ref');
  const grammar = one(query, 'grammar', 'ref');
  const owner = { turn, query: query.id };
  const ref = { turn: 'ref', query: 'ref' };
  const parsed = parse(inputs, query);
  const start = integer(query, 'start');
  const text = one(query, 'text', 'string');
  const nodes = [];
  const tokens = !parsed.root ? [] : parsed.tokens.map((token, index) => circuit.makeWire(
    query.id + '.token.' + index, 'expr.token', {
      ...owner, index, start: token.start, end: token.end, text: token.text, kind: token.kind,
      gap: text.slice((parsed.tokens[index - 1]?.end ?? start) - start, token.start - start),
      lexeme: token.lexeme, literal: token.literal, operator: token.uses?.map(op => op.id),
    }, { ...ref, text: 'string', gap: 'string', literal: 'string', lexeme: 'ref', operator: 'ref' },
  ));
  function emitNode(ast) {
    const left = ast.left && emitNode(ast.left);
    const right = ast.right && emitNode(ast.right);
    const child = ast.child && emitNode(ast.child);
    const token = tokens[ast.token];
    const next = circuit.makeWire(query.id + '.node.' + nodes.length, 'expr.node', {
      ...owner, kind: ast.kind, token: token.id, start: ast.start, end: ast.end, operator: ast.operator,
      literal: ast.kind === 'literal' ? attrValues(token, 'literal')[0] : undefined,
      left, right, child, close: tokens[ast.close]?.id, separator: tokens[ast.separator]?.id,
    }, { ...ref, token: 'ref', operator: 'ref', literal: 'string', left: 'ref', right: 'ref',
      child: 'ref', close: 'ref', separator: 'ref' });
    nodes.push(next);
    return next.id;
  }
  const root = parsed.root && emitNode(parsed.root);
  const result = circuit.makeWire(query.id + '.result', 'expr.parse_result', {
    ...owner, grammar, status: root ? 'parsed' : parsed.reason === 'budget' ? 'limit' : 'invalid',
    reason: parsed.reason, root, token: tokens.map(token => token.id), node: nodes.map(node => node.id),
  }, { ...ref, grammar: 'ref', root: 'ref', token: 'ref', node: 'ref' });
  return { add: [...tokens, ...nodes, result] };
}
