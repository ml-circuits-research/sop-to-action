import { rows } from './panel.mjs';

const nominal = (id, head, ...dependents) => '@' + id + ' syntax.nominal head=' + JSON.stringify(head)
  + dependents.map(word => ' dependent=' + JSON.stringify(word)).join('');
const interrogative = expression => [
  '@request syntax.clause form=interrogative verb="is" subject=$question complement=$expression',
  nominal('question', 'What'), nominal('expression', expression),
];
const imperative = (verb, expression) => [
  '@request syntax.clause form=imperative verb=' + JSON.stringify(verb) + ' complement=$expression',
  nominal('expression', expression),
];
const numberOnly = [
  '@present syntax.clause form=imperative verb="Answer"',
  '@with syntax.relation marker="with" from=$present to=$shape',
  nominal('shape', 'number', 'only', 'the'),
];
const resultOnly = [
  '@present syntax.clause form=imperative verb="Reply" modifier="only"',
  '@with syntax.relation marker="with" from=$present to=$shape',
  nominal('shape', 'result', 'the'),
];
const fixtures = [
  ['division-base', interrogative('84 divided by 7')],
  ['division-format', [...interrogative('84 divided by 7'), ...numberOnly]],
  ['subtraction-base', imperative('Subtract', '17 from 52')],
  ['subtraction-format', [...imperative('Subtract', '17 from 52'), ...resultOnly]],
  ['grouping-format', [...interrogative('36 / (8 - 2)'), ...numberOnly]],
  ['unary-format', [...imperative('Calculate', '−8 + 21'), ...numberOnly]],
  ['percentage-format', [...interrogative('12.5% of 72'), ...resultOnly]],
  ['explicit-precedence', interrogative('4 + 5 × 6')],
  ['ordered-imperative-divide', imperative('Divide', '63 by 9')],
  ['foreign-operand', [...interrogative('84 divided by 7'), ...numberOnly.map(line =>
    line.startsWith('@shape ') ? nominal('shape', 'number 9', 'only', 'the') : line)]],
  ['ambiguous-over', interrogative('36 over 8 minus 2')],
  ['ordered-conflict', [
    ...imperative('Subtract', '17 from 52'),
    '@extra syntax.clause form=imperative verb="subtract" complement=$swapped',
    nominal('swapped', '52 from 17'),
    '@group syntax.coordination conjunction="or" conjunct=$request conjunct=$extra',
  ]],
  ['division-zero', interrogative('35 divided by 0')],
];

const byId = new Map(rows.map(row => [row.id, row]));
export const typedRows = fixtures.map(([id, syntax]) => ({
  ...byId.get(id), syntax: syntax.join('\n'),
}));
