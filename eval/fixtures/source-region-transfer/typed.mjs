import { rows } from './panel.mjs';

const quoted = JSON.stringify;
const nominal = (id, text) => `@${id} syntax.nominal head=${quoted(text)}`;
const action = (verb, extra = '') => `@act syntax.clause form=imperative verb=${quoted(verb)} complement=$arg${extra}`;
const count = (needle, source) => [
  action('Count'),
  nominal('arg', needle),
  '@place syntax.relation marker="in" from=$act to=$body',
  nominal('body', source),
];
const repeat = (head, more = []) => [action('Repeat'), nominal('arg', head), ...more];
const reverse = head => [action('Reverse'), nominal('arg', head)];
const inside = [
  '@left syntax.clause form=imperative verb="turn" modifier="left"',
  '@tally syntax.clause form=imperative verb="Count" complement=$number',
  nominal('number', '4'),
  '@join syntax.coordination conjunction="then" conjunct=$left conjunct=$tally',
];
const fixtures = [
  ['repeat-control-words', 'empty', []],
  ['repeat-control-words', 'aligned', repeat('Reply', inside)],
  ['repeat-control-words', 'misattached', repeat('Reply', [
    '@copied syntax.clause form=imperative verb="Reply" modifier="then"',
  ])],
  ['repeat-control-result', 'empty', []],
  ['reverse-accent', 'empty', []],
  ['reverse-punct-only', 'unalignable', reverse('!?')],
  ['count-punctuation', 'empty', []],
  ['count-punctuation', 'aligned', count('?', 'Who? Me? No!')],
  ['count-same-port-content', 'aligned', count('ring', 'ring')],
  ['count-punctuation-result', 'empty', []],
  ['blank-repeat', 'empty', []],
  ['blank-count-needle', 'empty', []],
  ['outer-extra-task', 'misattached', repeat('Turn', inside)],
  ['unknown-format', 'empty', []],
  ['nested', 'empty', []],
  ['envelope', 'misattached', repeat('Café 9!')],
];

export const typedRows = fixtures.map(([id, variant, syntax]) => ({
  ...rows.find(row => row.id === id), id: id + '/' + variant, variant, syntax: syntax.join('\n'),
}));
