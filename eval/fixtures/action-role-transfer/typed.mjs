import { rows } from './panel.mjs';

const nominal = (id, text) => `@${id} syntax.nominal head=${JSON.stringify(text)}`;
const edge = (id, from, to, marker) => `@${id} syntax.relation from=$${from} to=$${to} marker=${JSON.stringify(marker)}`;
const action = (verb, object = 'first') => `@action syntax.clause form=imperative verb=${JSON.stringify(verb)} complement=$${object}`;
const direct = (verb, first, marker, second) => [
  action(verb), nominal('first', first), edge('link', 'action', 'second', marker), nominal('second', second),
];
const description = (needle, body) => [
  action('Count'), nominal('first', 'occurrences'),
  edge('of', 'first', 'needle', 'of'), nominal('needle', needle),
  edge('in', 'action', 'body', 'in'), nominal('body', body),
];
const presentation = [
  '@present syntax.clause form=imperative verb="Answer"',
  edge('with', 'present', 'shape', 'with'),
  '@shape syntax.nominal head="number" dependent="just" dependent="the"',
];
const subtract = direct('Subtract', '27', 'from', '91');
const divide = direct('Divide', '45', 'by', '6');
const count = direct('Count', 'xyx', 'in', 'xyxyxyx');

const fixtures = [
  ['subtract', subtract],
  ['subtract-polite', [subtract[0] + ' modifier="Please"', ...subtract.slice(1)]],
  ['divide', divide],
  ['word-multiplier', direct('Multiply', 'seven', 'by', 'twelve')],
  ['count', count],
  ['count-formal', description('xyx', 'xyxyxyx')],
  ['count-format', [...count, ...presentation]],
  ['count-case', description('A', 'aAAa')],
  ['duplicate-source', [...count, edge('extra', 'action', 'other', 'in'), nominal('other', 'xyx')]],
  ['ambiguous-roles', [action('Count'), nominal('first', 'xyx'), nominal('second', 'xyxyxyx'),
    '@joint syntax.coordination conjunction="and" conjunct=$first conjunct=$second']],
  ['unrelated-task', [...count, '@translate syntax.clause form=imperative verb="translate"',
    '@joint syntax.coordination conjunction="and" conjunct=$action conjunct=$translate']],
  ['alternative-order', [...divide, '@other syntax.clause form=imperative verb="Divide" complement=$second',
    edge('otherBy', 'other', 'first', 'by'), '@joint syntax.coordination conjunction="or" conjunct=$action conjunct=$other']],
  ['quoted-command', [
    action('Explain'), nominal('first', 'phrase'), nominal('quote', 'Divide 45 by 6'),
    edge('mention', 'first', 'quote', 'as'),
  ]],
];

export const typedRows = fixtures.map(([id, syntax]) => ({
  ...rows.find(row => row.id === id), syntax: syntax.join('\n'),
}));
