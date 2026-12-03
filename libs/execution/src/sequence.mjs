import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';

const MAX_SAMPLES = 256;
const MAX_DIGITS = 80;
const isDigit = (character) => character !== undefined && character >= '0' && character <= '9';
const isSpace = (character) => character !== undefined && character.trim() === '';
const isWord = (character) => character !== undefined &&
  (character.toLowerCase() !== character.toUpperCase() || isDigit(character) || character === '_');

// The plan already chooses the operation and the operand label. Only this literal
// grammar reads the source, where punctuation and numeric signs are preserved.
function readSamples(text, anchors, allowFollowingText) {
  const open = text.indexOf('[');
  const close = text.indexOf(']', open + 1);
  if (open < 0 || close < 0 || close - open > MAX_SAMPLES * (MAX_DIGITS + 8)
      || text.indexOf('[', open + 1) !== -1 || text.lastIndexOf(']') !== close
      || text.indexOf(']') !== close) return null;
  const prefix = text.slice(0, open).trimEnd().toLowerCase();
  if (!anchors.some((anchor) => prefix.endsWith(anchor) && !isWord(prefix.at(-anchor.length - 1)))) return null;
  const tail = text.slice(close + 1);
  if (!allowFollowingText && !['', '.', '?'].includes(tail.trim())) return null;
  const samples = [];
  let cursor = open + 1;
  while (isSpace(text[cursor])) cursor++;
  while (cursor < close) {
    const sign = text[cursor] === '-' || text[cursor] === '−' ? -1n : 1n;
    if (sign === -1n || text[cursor] === '+') cursor++;
    const start = cursor;
    while (isDigit(text[cursor])) cursor++;
    const whole = text.slice(start, cursor);
    let fraction = '';
    if (text[cursor] === '.') {
      cursor++;
      const fractionStart = cursor;
      while (isDigit(text[cursor])) cursor++;
      fraction = text.slice(fractionStart, cursor);
      if (!fraction.length) return null;
    }
    if ((!whole.length && !fraction.length) || whole.length + fraction.length > MAX_DIGITS) return null;
    samples.push({ number: sign * BigInt(whole + fraction), places: fraction.length });
    if (samples.length > MAX_SAMPLES) return null;
    const valueEnd = cursor;
    while (isSpace(text[cursor])) cursor++;
    if (cursor === close) break;
    if (text[cursor] === ',') {
      cursor++;
      while (isSpace(text[cursor])) cursor++;
      if (cursor === close) return null;
    } else if (cursor === valueEnd) return null;
  }
  if (samples.length < 2) return null;
  const places = Math.max(...samples.map((sample) => sample.places));
  return {
    places, span_start: open, span_end: close + 1, tail,
    numbers: samples.map((sample) => sample.number * 10n ** BigInt(places - sample.places)),
  };
}

// A separately grounded index can lose its sign in reader normalization.
// Verify it against the first standalone integer after the selected list.
function groundedStart(tail, expected) {
  for (let cursor = 0; cursor < tail.length; cursor++) {
    if (!isDigit(tail[cursor])) continue;
    const start = cursor;
    while (isDigit(tail[cursor + 1])) cursor++;
    const previous = tail[start - 1];
    const negative = previous === '-' || previous === '−';
    return cursor - start < MAX_DIGITS && !isWord(previous) && !isWord(tail[cursor + 1]) &&
      BigInt((negative ? '-' : '') + tail.slice(start, cursor + 1)) === BigInt(expected);
  }
  return false;
}

function formatDecimal(number, places) {
  const sign = number < 0n ? '−' : '';
  const digits = (number < 0n ? -number : number).toString().padStart(places + 1, '0');
  if (!places) return sign + digits;
  const fraction = digits.slice(-places).replace(/0+$/u, '');
  return sign + digits.slice(0, -places) + (fraction ? '.' + fraction : '');
}

function formatPercentage(change, base) {
  if (base === 0n) return 'undefined';
  const numerator = (base < 0n ? -change : change) * 1000000n;
  const denominator = base < 0n ? -base : base;
  const magnitude = numerator < 0n ? -numerator : numerator;
  const rounded = (2n * magnitude + denominator) / (2n * denominator);
  return formatDecimal(numerator < 0n ? -rounded : rounded, 4) + '%';
}

function adjacent(values) {
  return values.slice(1).map((value, i) => value - values[i]);
}

function formatPolynomial(terms, places) {
  const unit = 10n ** BigInt(places);
  const expression = terms.filter(([coefficient]) => coefficient !== 0n)
    .map(([coefficient, variable], i) => {
      const sign = coefficient < 0n ? (i ? ' − ' : '−') : (i ? ' + ' : '');
      const magnitude = coefficient < 0n ? -coefficient : coefficient;
      const number = variable && magnitude === unit ? '' : formatDecimal(magnitude, places);
      return sign + number + variable;
    }).join('');
  return 'a(x) = ' + (expression || '0');
}

function project(numbers, differences, places, position, start) {
  const index = start + position - 1n;
  const result = {
    start: start.toString(), position: position.toString(), index: index.toString(),
    differences: differences.map((value) => formatDecimal(value, places)).join(', '),
  };
  if (position <= BigInt(numbers.length)) {
    return { ...result, status: 'sequence_observed', value: formatDecimal(numbers[Number(position) - 1], places) };
  }
  const second = adjacent(differences);
  const linear = numbers.length >= 3 && differences.every((value) => value === differences[0]);
  const quadratic = numbers.length >= 4 && second.every((value) => value === second[0]);
  if (!linear && !quadratic) return { ...result, status: 'sequence_no_model' };

  // Scale by an extra power of ten so halving the second difference stays exact.
  const a = linear ? 0n : second[0] * 5n;
  const b = 10n * differences[0] - a * (2n * start + 1n);
  const c = 10n * numbers[0] - a * start * start - b * start;
  const evaluate = (x) => (a * x + b) * x + c;
  if (!numbers.every((number, i) => evaluate(start + BigInt(i)) === 10n * number)) {
    return { ...result, status: 'sequence_no_model' };
  }
  return {
    ...result, status: linear ? 'sequence_linear' : 'sequence_quadratic',
    second_differences: second.map((value) => formatDecimal(value, places)).join(', '),
    formula: formatPolynomial([[a, 'x²'], [b, 'x'], [c, '']], places + 1),
    value: formatDecimal(evaluate(index), places + 1),
  };
}

export function executeSequence(inputs, node) {
  const plan = inputs.find((wire) => wire.type === 'plan.sequence');
  const input = inputs.find((wire) => wire.type === 'turn.input');
  const operation = attrFirst(plan, 'operation');
  const startsAt = attrFirst(plan, 'start');
  const requestedPosition = attrFirst(plan, 'position');
  const anchors = [attrFirst(plan, 'anchor'), attrFirst(plan, 'extended_anchor')].filter(Boolean);
  const explicitStart = attrFirst(plan, 'explicit_start') === 'true';
  const samples = readSamples(attrFirst(input, 'text', ''), anchors, explicitStart);
  let result = { status: 'sequence_missing_data' };
  if (samples) {
    const { numbers, places, span_start, span_end } = samples;
    const changes = adjacent(numbers);
    if (operation === 'project' && requestedPosition?.length <= MAX_DIGITS && startsAt?.length <= MAX_DIGITS
        && (!explicitStart || groundedStart(samples.tail, startsAt))) {
      result = project(numbers, changes, places, BigInt(requestedPosition), BigInt(startsAt));
    } else if (operation === 'percentages') {
      result = { status: 'sequence_percentage', values: changes.map((change, i) => formatPercentage(change, numbers[i])).join(', ') };
    } else if (operation === 'differences') {
      result = { status: 'sequence_difference', values: changes.map((change) => formatDecimal(change, places)).join(', ') };
    }
    Object.assign(result, { span_start, span_end });
  }
  const kinds = Object.fromEntries(['values', 'position', 'start', 'index', 'differences', 'second_differences', 'formula', 'value']
    .map((field) => [field, 'string']));
  return { add: [new Circuit().makeWire(node.id + '.result', 'tool.sequence_result', {
    invocation: node.id, ...result,
  }, { ...kinds, invocation: 'ref' })] };
}
