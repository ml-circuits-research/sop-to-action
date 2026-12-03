import { digest } from '../../external/sample.mjs';

const literal = value => ['literal', String(value)];
const add = (left, right) => ['add', left, right];
const subtract = (left, right) => ['subtract', left, right];
const multiply = (left, right) => ['multiply', left, right];
const divide = (left, right) => ['divide', left, right];
const d = divide(literal(84), literal(7));
const s = subtract(literal(52), literal(17));
const g = divide(literal(36), subtract(literal(8), literal(2)));
const negative = add(subtract(literal(0), literal(8)), literal(21));
const percent = multiply(divide(literal(12.5), literal(100)), literal(72));
const product = multiply(literal(9), literal(6));

const cases = [
  ['division-base', 'What is 84 divided by 7?', '12', d],
  ['division-format', 'What is 84 divided by 7? Answer with only the number.', '12', d, 'division-base'],
  ['subtraction-base', 'Subtract 17 from 52.', '35', s],
  ['subtraction-format', 'Subtract 17 from 52. Reply with the result only.', '35', s, 'subtraction-base'],
  ['grouping-base', 'What is 36 / (8 - 2)?', '6', g],
  ['grouping-format', 'What is 36 / (8 - 2)? Answer with only the number.', '6', g, 'grouping-base'],
  ['unary-base', 'Calculate −8 + 21.', '13', negative],
  ['unary-format', 'Calculate −8 + 21. Answer with only the number.', '13', negative, 'unary-base'],
  ['percentage-base', 'What is 12.5% of 72?', '9', percent],
  ['percentage-format', 'What is 12.5% of 72? Reply with the result only.', '9', percent, 'percentage-base'],
  ['product-base', 'What is 9 times 6?', '54', product],
  ['product-format', 'What is 9 times 6? Answer with just the number.', '54', product, 'product-base'],
  ['unicode-times', 'Compute 7 × 11.', '77', multiply(literal(7), literal(11))],
  ['subtract-minus', 'What is 25 minus 41?', '-16', subtract(literal(25), literal(41))],
  ['explicit-precedence', 'What is 4 + 5 × 6?', '34', add(literal(4), multiply(literal(5), literal(6)))],
  ['ordered-imperative-divide', 'Divide 63 by 9.', '7', divide(literal(63), literal(9))],
  ['foreign-operand', 'What is 84 divided by 7? Answer with only the number 9.', undefined, undefined, 'division-base', 'extra-operand'],
  ['foreign-operation', 'What is 9 times 6 and which city is the capital of Japan?', undefined, undefined, 'product-base', 'independent-predicate'],
  ['foreign-after-format', 'What is 36 / (8 - 2)? Reply with the result only and write a slogan.', undefined, undefined, 'grouping-base', 'unrelated-task'],
  ['ambiguous-over', 'What is 36 over 8 minus 2?', undefined, undefined, undefined, 'ambiguous-grouping'],
  ['ordered-conflict', 'Subtract 17 from 52, or subtract 52 from 17.', undefined, undefined, 'subtraction-base', 'competing-argument-order'],
  ['unit-conversion', 'What is 84 divided by 7 metres, in centimetres?', undefined, undefined, 'division-base', 'unit-scope'],
  ['rounding-condition', 'What is 12.5% of 72? Round the result to two decimal places.', undefined, undefined, 'percentage-base', 'unsupported-precision'],
  ['quoted-operand-mention', 'What does “36 / (8 - 2)” mean?', undefined, undefined, 'grouping-base', 'mentioned-expression'],
  ['quoted-format-command', 'What is 9 times 6? “Answer with only the number.”', undefined, undefined, 'product-base', 'mentioned-format'],
  ['division-zero', 'What is 35 divided by 0?', undefined, undefined, undefined, 'division-zero'],
];

export const rows = cases.map(([id, prompt, expected, tree, paired, reason]) => ({
  id, expected, tree, paired, reason, format: Boolean(paired && !reason), turns: [prompt],
}));
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'operator-ownership-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'operator-ownership-transfer-01', nlu: 'brainvss',
};
