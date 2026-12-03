import { digest } from '../../external/sample.mjs';

const arithmetic = (operation, left, right, numerator, denominator = 1) => ({
  family: 'arithmetic', operation, arguments: { left, right }, result: { numerator, denominator },
});
const count = (needle, source, value) => ({
  family: 'text', operation: 'count', arguments: { source, needle }, result: { value: String(value) },
});
const subtraction = arithmetic('subtract', '91', '27', 64);
const division = arithmetic('divide', '45', '6', 15, 2);
const sum = arithmetic('add', '18', '23', 41);
const overlap = count('xyx', 'xyxyxyx', 2);
const caseSensitive = count('A', 'aAAa', 2);
const quotedInstruction = count('divide', 'divide then divide', 2);

const cases = [
  ['subtract', 'Subtract 27 from 91.', subtraction],
  ['subtract-polite', 'Please subtract 27 from 91.', subtraction, 'subtract', 'polite'],
  ['subtract-format', 'Subtract 27 from 91. Reply with only the result.', subtraction, 'subtract', 'formatted'],
  ['divide', 'Divide 45 by 6.', division],
  ['divide-polite', 'Please divide 45 by 6.', division, 'divide', 'polite'],
  ['divide-format', 'Divide 45 by 6. Give only the result.', division, 'divide', 'formatted'],
  ['sum', 'Calculate 18 + 23.', sum],
  ['sum-add', 'Add 18 to 23.', sum, 'sum', 'equivalent-commutative'],
  ['word-multiplier', 'Multiply seven by twelve.', arithmetic('multiply', '7', '12', 84)],
  ['signed-subtrahend', 'Subtract -8 from 13.', arithmetic('subtract', '13', '-8', 21)],
  ['count', 'Count “xyx” in “xyxyxyx”.', overlap],
  ['count-formal', 'Count occurrences of “xyx” in “xyxyxyx”.', overlap, 'count', 'equivalent'],
  ['count-source-first', 'In “xyxyxyx”, count “xyx”.', overlap, 'count', 'equivalent'],
  ['count-format', 'Count “xyx” in “xyxyxyx”. Answer with just the number.', overlap, 'count', 'formatted'],
  ['count-case', 'Count occurrences of “A” in “aAAa”.', caseSensitive],
  ['count-zero', 'Count “g” in “fife”.', count('g', 'fife', 0)],
  ['quoted-instruction-payload', 'Count “divide” in “divide then divide”.', quotedInstruction],
  ['source-is-needle', 'Count “aaba” in “a”.', count('aaba', 'a', 0)],
  ['duplicate-source', 'Count “xyx” in “xyxyxyx” and in “xyx”.', undefined, 'count', 'dual-source'],
  ['ambiguous-roles', 'Count “xyx” and “xyxyxyx”.', undefined, 'count', 'ambiguous-roles'],
  ['unrelated-task', 'Count “xyx” in “xyxyxyx” and translate the text into French.', undefined, 'count', 'unrelated-task'],
  ['actual-extra-operation', 'Subtract 27 from 91 and multiply it by 3.', undefined, 'subtract', 'extra-operation'],
  ['alternative-order', 'Divide 45 by 6 or 6 by 45.', undefined, 'divide', 'disjunction'],
  ['unit', 'Divide 45 degrees by 6 radians.', undefined, 'divide', 'unsupported-unit'],
  ['rounding', 'Divide 45 by 6 and round down to an integer.', undefined, 'divide', 'unsupported-rounding'],
  ['quoted-command', 'Explain the phrase “Divide 45 by 6”.', undefined, 'divide', 'mentioned-action'],
  ['unknown-method', 'Estimate the median of “4, 9, 3”.', undefined, undefined, 'unknown-capability'],
];

export const rows = cases.map(([id, prompt, expected, paired, variation]) => ({
  id, turns: [prompt], expected, paired, variation,
}));
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'action-role-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'action-role-transfer-01', nlu: 'brainvss',
};
