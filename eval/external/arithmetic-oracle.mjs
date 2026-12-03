// Closed arithmetic requests only. This oracle does not use production
// tokens, plans, learned syntax, or tool results to derive the answer.
const formatTail = /[.!?]\s+(?:(?:(?:answer|reply|respond)\s+(?:with|in)|give)\s+)?(?:only|just)\s+(?:the\s+)?(?:result|number)[.!?]?$/iu;
const command = /^(?:please\s+)?(?:what\s+is|what['’]s|how much is|calculate|compute|evaluate|solve)\s+/iu;
const decimal = /^(?:\d{1,24}(?:\.\d{1,24})?|\.\d{1,24})/u;
const signedDecimal = /^(?<sign>[+−-]?)(?<digits>\d{1,24}(?:\.\d{1,24})?|\.\d{1,24})$/u;
const symbolic = new Map([['+', '+'], ['-', '-'], ['−', '-'], ['*', '*'], ['×', '*'],
  ['/', '/'], ['÷', '/'], ['(', '('], [')', ')']]);
const spelled = [
  [/^multiplied\s+by\b/iu, '*'],
  [/^divided\s+by\b/iu, '/'],
  [/^%\s*of\b/iu, '%of'],
  [/^plus\b/iu, '+'],
  [/^minus\b/iu, '-'],
  [/^times\b/iu, '*'],
];
const orderedCommands = [
  [/^(?:please\s+)?subtract\s+(.+?)\s+from\s+(.+)$/iu, '-', true],
  [/^(?:please\s+)?divide\s+(.+?)\s+by\s+(.+)$/iu, '/', false],
  [/^(?:please\s+)?add\s+(.+?)\s+to\s+(.+)$/iu, '+', false],
  [/^(?:please\s+)?multiply\s+(.+?)\s+by\s+(.+)$/iu, '*', false],
];
const abstainedStatuses = new Set(['unsupported', 'missing', 'unavailable', 'answer_format_unmet', 'ambiguous']);

function rational(numerator, denominator = 1n) {
  if (!denominator) return null;
  if (denominator < 0n) return rational(-numerator, -denominator);
  let divisor = numerator < 0n ? -numerator : numerator;
  let rest = denominator;
  while (rest) [divisor, rest] = [rest, divisor % rest];
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

function number(text) {
  const match = signedDecimal.exec(text);
  if (!match) return null;
  const { sign, digits } = match.groups;
  const [whole, fraction = ''] = digits.split('.');
  return rational(BigInt((sign === '-' || sign === '−' ? '-' : '') + whole + fraction), 10n ** BigInt(fraction.length));
}

function operate(op, left, right) {
  if (!left || !right) return null;
  const { numerator: a, denominator: b } = left;
  const { numerator: c, denominator: d } = right;
  if (op === '+') return rational(a * d + b * c, b * d);
  if (op === '-') return rational(a * d - b * c, b * d);
  if (op === '*') return rational(a * c, b * d);
  if (op === '/') return rational(a * d, b * c);
  return rational(a * c, b * d * 100n);
}

function tokens(text) {
  const result = [];
  while (text) {
    text = text.trimStart();
    if (!text) break;
    if (result.length === 64) return null;
    const literal = decimal.exec(text)?.[0];
    if (literal) {
      result.push({ kind: 'number', value: number(literal) });
      text = text.slice(literal.length);
      continue;
    }
    const symbol = symbolic.get(text[0]);
    if (symbol) {
      result.push({ kind: symbol });
      text = text.slice(1);
      continue;
    }
    const word = spelled.find(([pattern]) => pattern.test(text));
    if (!word) return null;
    const [pattern, kind] = word;
    result.push({ kind });
    text = text.slice(pattern.exec(text)[0].length);
  }
  return result;
}

function evaluateExpression(text) {
  const tape = tokens(text);
  if (!tape?.some(token => ['+', '-', '*', '/', '%of'].includes(token.kind))) return undefined;
  let cursor = 0;
  let binary = 0;
  let hasPercent = false;
  const precedence = new Map([['+', 1], ['-', 1], ['*', 2], ['/', 2], ['%of', 2]]);
  function expression(minimum, depth) {
    if (depth > 16) return undefined;
    const token = tape[cursor++];
    let left;
    if (token?.kind === 'number') {
      left = token.value;
    } else if (token?.kind === '+' || token?.kind === '-') {
      const value = expression(3, depth + 1);
      left = token.kind === '-' && value ? rational(-value.numerator, value.denominator) : value;
    } else if (token?.kind === '(') {
      left = expression(1, depth + 1);
      if (tape[cursor++]?.kind !== ')') return undefined;
    } else {
      return undefined;
    }
    while ((precedence.get(tape[cursor]?.kind) ?? 0) >= minimum) {
      const operator = tape[cursor++].kind;
      binary++;
      if (operator === '%of') hasPercent = true;
      const right = expression(precedence.get(operator) + 1, depth + 1);
      if (left === undefined || right === undefined) return undefined;
      left = operate(operator, left, right);
    }
    return left;
  }
  const result = expression(1, 0);
  return cursor === tape.length && binary > 0 && (!hasPercent || binary === 1) ? result : undefined;
}

function serialize(value) {
  return value ? { numerator: String(value.numerator), denominator: String(value.denominator) } : null;
}

/** Undefined syntax stays unscored. Division by zero has a separate expected outcome. */
export function recognizeExactArithmetic(user) {
  const prompt = typeof user === 'string' ? user.trim() : '';
  if (!prompt || prompt.length > 512 || /[\r\n]/u.test(prompt)) return null;
  const presentation = formatTail.test(prompt);
  const request = prompt.replace(formatTail, '').replace(/[.!?]$/u, '').trimEnd();
  let result;
  const ordered = orderedCommands.find(([pattern]) => pattern.test(request));
  if (ordered) {
    const [pattern, operator, invert] = ordered;
    const [, first, second] = pattern.exec(request);
    const left = number(first);
    const right = number(second);
    if (!left || !right) return null;
    result = invert ? operate(operator, right, left) : operate(operator, left, right);
  } else {
    const expression = request.replace(command, '');
    // Bare digit ranges, dates, and codes have no explicit request marker.
    if (expression === request && /^\d+(?:[-/]\d+)+$/u.test(expression)) return null;
    result = evaluateExpression(expression);
  }
  if (result === undefined) return null;
  return { status: result === null ? 'division_by_zero' : 'finite', value: serialize(result), presentation };
}

function answerValue(reply) {
  if (typeof reply !== 'string' || reply.length > 128) return null;
  const text = reply.trim().replace(/^(?:(?:the )?(?:answer|result) is)\s+/iu, '').replace(/[.!]$/u, '');
  const operands = text.split(/\s*\/\s*/u);
  const parse = operand => number(/^[+−-]?\d{1,3}(?:,\d{3})+(?:\.\d{1,24})?$/u.test(operand)
    ? operand.replaceAll(',', '') : operand);
  if (operands.length === 1) return parse(operands[0]);
  if (operands.length !== 2) return null;
  const [left, right] = operands.map(parse);
  return left && right ? operate('/', left, right) : null;
}

export function scoreExactArithmetic({ user, reply, outcome }) {
  const expected = recognizeExactArithmetic(user);
  if (!expected) return null;
  if (typeof reply !== 'string' || !reply.trim()) return { expected, verdict: 'missing_reply' };
  const actual = serialize(answerValue(reply));
  if (expected.status === 'division_by_zero') {
    const refusal = /^(division by zero is (?:undefined|not defined)|cannot divide by zero)[.!]?$/iu.test(reply.trim());
    if (refusal) return { expected, verdict: 'expected_domain_error' };
    if (actual) return { expected, actual, verdict: 'incorrect' };
  }
  if (!actual) {
    return { expected, actual, verdict: abstainedStatuses.has(outcome) ? 'unsupported' : 'unscorable_reply' };
  }
  const correct = actual.numerator === expected.value.numerator && actual.denominator === expected.value.denominator;
  return { expected, actual, verdict: correct ? 'correct' : 'incorrect' };
}

const buckets = {
  correct: 'correct', incorrect: 'incorrect', unsupported: 'unsupported',
  unscorable_reply: 'unscorableReply', missing_reply: 'missingReply', expected_domain_error: 'expectedDomainError',
};

export function summarizeObjectiveArithmetic(turns) {
  const summary = {
    eligible: 0, finite: 0, domainError: 0,
    correct: 0, incorrect: 0, unsupported: 0, unscorableReply: 0, missingReply: 0, expectedDomainError: 0,
  };
  for (const { objectiveArithmetic } of turns) {
    if (!objectiveArithmetic) continue;
    summary.eligible++;
    summary[objectiveArithmetic.expected.status === 'finite' ? 'finite' : 'domainError']++;
    summary[buckets[objectiveArithmetic.verdict]]++;
  }
  return summary;
}
