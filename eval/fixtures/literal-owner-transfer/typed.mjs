import { rows } from './panel.mjs';

const quote = JSON.stringify;
const nominal = (id, head) => `@${id} syntax.nominal head=${quote(head)}`;
const clause = (verb, extra = '') => `@action syntax.clause form=imperative verb=${quote(verb)} complement=$payload${extra}`;
const edge = (id, from, to, marker) => `@${id} syntax.relation from=$${from} to=$${to}${marker ? ' marker=' + quote(marker) : ''}`;
const count = (needle, head, extra = '') => [
  clause('Count', extra), nominal('payload', needle), edge('in', 'action', 'source', 'in'), nominal('source', head),
];
const repeat = (head, extra = '') => [clause('Repeat', extra), nominal('payload', head)];
const formal = [
  '@present syntax.clause form=imperative verb="Reply"',
  edge('with', 'present', 'shape', 'with'),
  '@shape syntax.nominal head="result" dependent="only" dependent="the"',
];
const time = [
  ...count('after', 'lunch', ' modifier="after"'),
  edge('linked', 'source', 'other'), nominal('other', 'dinner'),
  '@together syntax.coordination conjunction="and" conjunct=$source conjunct=$other',
];
const command = [
  ...repeat('window'), '@internal syntax.clause form=imperative verb="Close" complement=$payload',
  '@ring syntax.clause form=imperative verb="ring" modifier="twice" discourse="then"',
  '@series syntax.coordination conjunction="then" conjunct=$internal conjunct=$ring',
];
const examples = [
  ['count-time', time],
  ['count-time-format', [...time, ...formal]],
  ['count-coordination', [...count('OR', 'OR'), edge('linked', 'source', 'another'), nominal('another', 'OR')]],
  ['count-task-data', [
    ...count('repeat', 'that'),
    '@reverse syntax.clause form=imperative verb="reverse" modifier="then"',
    '@series syntax.coordination conjunction="and" conjunct=$source conjunct=$reverse',
  ]],
  ['repeat-command', command],
  ['repeat-negation', [...repeat('glass', ' negation="not"'), '@tap syntax.clause form=imperative verb="tap" complement=$payload']],
  ['repeat-format-data', [...repeat('word'), '@inside syntax.clause form=imperative verb="Answer" modifier="exactly" complement=$payload']],
  ['reverse-room', [clause('Reverse'), '@payload syntax.nominal head="room" dependent="2"']],
  ['outside-translation', [
    ...time, '@translate syntax.clause form=imperative verb="translate"',
    '@joint syntax.coordination conjunction="and" conjunct=$action conjunct=$translate',
  ]],
  ['outside-word-limit', [
    ...command, '@limit syntax.clause form=imperative verb="Use" complement=$shape',
    '@shape syntax.nominal head="word" dependent="only" dependent="one"',
  ]],
  ['outside-negation', repeat('glass', ' negation="not"')],
  ['whole-command-quoted', [clause('Reverse'), '@payload syntax.nominal head="room" dependent="2"']],
  ['mismatched-quotes', repeat('Gate A')],
  ['double-count-source', [...count('in', 'in and in'), edge('extra', 'action', 'additional', 'in'), nominal('additional', 'not now')]],
];

export const typedRows = examples.map(([id, syntax]) => ({
  ...rows.find(row => row.id === id), syntax: syntax.join('\n'),
}));
