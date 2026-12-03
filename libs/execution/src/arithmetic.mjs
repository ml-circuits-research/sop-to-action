import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrValues, readVal } from '../../kernel/src/sop.mjs';

const MAX_LITERAL_DIGITS = 256;
const MAX_COMPONENT_DIGITS = 512;
const COMPONENT_LIMIT = 10n ** BigInt(MAX_COMPONENT_DIGITS);
const operations = new Map([
  ['add', ([a, b], [c, d]) => [a * d + c * b, b * d]],
  ['subtract', ([a, b], [c, d]) => [a * d - c * b, b * d]],
  ['multiply', ([a, b], [c, d]) => [a * c, b * d]],
  ['divide', ([a, b], [c, d]) => [a * d, b * c]],
]);
const failures = new Set(['invalid', 'division_by_zero', 'limit']);

function magnitude(value) {
  return value < 0n ? -value : value;
}

function reduce(numerator, denominator) {
  let divisor = magnitude(numerator);
  let remainder = magnitude(denominator);
  while (remainder) [divisor, remainder] = [remainder, divisor % remainder];
  if (denominator < 0n) divisor = -divisor;
  return [numerator / divisor, denominator / divisor];
}

function formatExact(numerator, denominator) {
  let factor = denominator;
  for (const prime of [2n, 5n]) {
    while (factor % prime === 0n) factor /= prime;
  }
  if (factor !== 1n) return `${numerator}/${denominator}`;

  const sign = numerator < 0n ? '-' : '';
  const absolute = magnitude(numerator);
  const whole = absolute / denominator;
  let remainder = absolute % denominator;
  if (!remainder) return `${sign}${whole}`;
  let fraction = '';
  while (remainder) {
    remainder *= 10n;
    fraction += remainder / denominator;
    remainder %= denominator;
  }
  return `${sign}${whole}.${fraction}`;
}

function literalValue(text) {
  if (text.length > MAX_LITERAL_DIGITS + 2) return 'limit';
  const parts = /^(?<sign>[+-]?)(?:(?<whole>\d+)(?:\.(?<fraction>\d*))?|\.(?<onlyFraction>\d+))$/u.exec(text);
  if (!parts || parts[0] !== text) return 'invalid';
  const { sign, whole = '', fraction = parts.groups.onlyFraction ?? '' } = parts.groups;
  const digits = whole + fraction;
  if (digits.length > MAX_LITERAL_DIGITS) return 'limit';
  return [BigInt(sign + digits), 10n ** BigInt(fraction.length)];
}

function operandValue(input) {
  if (input.type !== 'tool.arithmetic_value') return 'invalid';
  const [status, extraStatus] = attrValues(input, 'status');
  if (extraStatus !== undefined) return 'invalid';
  if (failures.has(status)) return status;
  if (status !== 'found') return 'invalid';
  const [numerator, extraNumerator] = attrValues(input, 'numerator');
  const [denominator, extraDenominator] = attrValues(input, 'denominator');
  if (numerator === undefined || denominator === undefined
    || extraNumerator !== undefined || extraDenominator !== undefined) return 'invalid';
  const numeratorDigits = numerator.startsWith('-') ? numerator.length - 1 : numerator.length;
  if (numeratorDigits > MAX_COMPONENT_DIGITS || denominator.length > MAX_COMPONENT_DIGITS) return 'limit';
  if (!/^-?[0-9]+$/u.test(numerator) || !/^[1-9][0-9]*$/u.test(denominator)) return 'invalid';
  return [BigInt(numerator), BigInt(denominator)];
}

function evaluate(inputs, node) {
  const [operation, extraOperation] = attrValues(node, 'op');
  const literals = node.attrs.literal ?? [];
  if (extraOperation !== undefined) return 'invalid';
  if (operation === 'literal') {
    if (inputs.length || literals.length !== 1) return 'invalid';
    const literal = readVal(literals[0]);
    return literal.kind === 'string' ? literalValue(literal.v) : 'invalid';
  }
  const calculate = operations.get(operation);
  if (!calculate || literals.length || inputs.length !== 2) return 'invalid';
  const [left, right] = inputs.map(operandValue);
  if (typeof left === 'string') return left;
  if (typeof right === 'string') return right;
  if (operation === 'divide' && right[0] === 0n) return 'division_by_zero';
  return calculate(left, right);
}

export function executeArithmetic(inputs, node) {
  const outputs = node.attrs.output ?? [];
  const output = outputs.length === 1 ? readVal(outputs[0]) : null;
  if (output?.kind !== 'ref') {
    throw new Error(`Arithmetic activation ${node.id} requires one output reference`);
  }
  const result = evaluate(inputs, node);
  const fields = { source: node.id, root: attrValues(node, 'root')[0] };
  if (typeof result === 'string') {
    fields.status = result;
  } else {
    const [numerator, denominator] = reduce(...result);
    if (magnitude(numerator) >= COMPONENT_LIMIT || denominator >= COMPONENT_LIMIT) {
      fields.status = 'limit';
    } else {
      fields.status = 'found';
      fields.numerator = String(numerator);
      fields.denominator = String(denominator);
      fields.value = formatExact(numerator, denominator);
    }
  }
  return { rewrite: [new Circuit().makeWire(output.v, 'tool.arithmetic_value', fields, { source: 'ref', value: 'string' })] };
}
