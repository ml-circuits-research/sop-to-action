import { rows } from './panel.mjs';

const q = JSON.stringify;
const nominal = (id, text) => `@${id} syntax.nominal head=${q(text)}`;
const clause = (verb, complement = 'quote') => `@task syntax.clause form=imperative verb=${q(verb)} complement=$${complement}`;
const pair = (verb, value) => [clause(verb), nominal('quote', value)];
const binary = (needle, source) => [
  clause('Count', 'needle'), nominal('needle', needle), nominal('body', source),
  '@in syntax.relation marker="in" from=$task to=$body',
];
const form = (verb, marker, unit, ...det) => [
  `@response syntax.clause form=imperative verb=${q(verb)}`,
  `@mark syntax.relation marker=${q(marker)} from=$response to=$shape`,
  nominal('shape', unit) + det.map(value => ' dependent=' + q(value)).join(''),
];
const word = form('Reply', 'with', 'word', 'one');
const number = form('Answer', 'with', 'number', 'only', 'the');
const sentence = form('Answer', 'in', 'sentence', 'one');
const inside = [
  '@inside syntax.clause form=imperative verb="Reply" modifier="just"',
  '@left syntax.clause form=imperative verb="turn" modifier="left"',
  '@joint syntax.coordination conjunction="then" conjunct=$inside conjunct=$left',
];
const reverse = pair('Reverse', 'drawer');

const fixtures = [
  ['word', 'empty', []],
  ['word-shape', 'empty', []],
  ['word-shape', 'aligned', [...reverse, ...word]],
  ['word-shape', 'misattached', [...reverse, '@copied syntax.nominal head="word"']],
  ['dash-number', 'empty', []],
  ['dash-number', 'aligned', [...binary('—', 'one—two—three'), ...number]],
  ['one-sentence', 'empty', []],
  ['one-sentence', 'aligned', [...pair('Repeat', 'bus'), ...sentence]],
  ['equal-content-tail', 'empty', []],
  ['quoted-format-content', 'empty', []],
  ['quoted-format-content', 'split-inside', [...pair('Repeat', 'word'), ...inside]],
  ['quoted-format-real-tail', 'empty', []],
  ['fragment-reverse-formatted', 'aligned', [
    '@spell syntax.nominal dependent="Spell" head="cedar"',
    '@fragment syntax.clause form=fragment modifier="backwards" complement=$spell',
    ...form('Answer', 'with', 'word', 'one'),
  ]],
  ['incompatible-words', 'empty', []],
  ['incompatible-words', 'aligned', [
    ...pair('Repeat', 'ferry'), ...form('Respond', 'with', 'word', 'one'),
  ]],
  ['incompatible-sentences', 'empty', []],
  ['blank-repeat-format', 'empty', []],
  ['extra-after-presentation', 'unattached-external', [...pair('Reverse', 'cab'), ...word]],
  ['conflicting-formats', 'empty', []],
  ['whole-form-quoted', 'empty', []],
];

export const typedRows = fixtures.map(([id, variant, syntax]) => ({
  ...rows.find(row => row.id === id), id: id + '/' + variant, variant, syntax: syntax.join('\n'),
}));
