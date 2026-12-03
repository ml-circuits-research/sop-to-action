import { rows } from './panel.mjs';

const quote = JSON.stringify;
const nominal = (id, head, ...words) => '@' + id + ' syntax.nominal head=' + quote(head)
  + words.map(word => ' dependent=' + quote(word)).join('');
const clause = (id, form, verb, attributes = '') =>
  '@' + id + ' syntax.clause form=' + form + ' verb=' + quote(verb) + attributes;
const relation = (id, marker, from, to) =>
  '@' + id + ' syntax.relation marker=' + quote(marker) + ' from=$' + from + ' to=$' + to;
const format = (unit, marker = 'in') => [
  clause('obligation', 'imperative', 'Answer'),
  nominal('shape', unit, 'one'),
  relation('formatEdge', marker, 'obligation', 'shape'),
];
const resultOnly = [
  clause('obligation', 'imperative', 'Give', ' complement=$shape'),
  nominal('shape', 'result', 'only', 'the'),
];
const cap = label => [
  clause('request', 'interrogative', 'is', ' subject=$question complement=$topic'),
  nominal('question', 'What'),
  nominal('topic', 'capital', 'the'),
  relation('of', 'of', 'topic', 'entity'),
  nominal('entity', label),
];
const definition = [
  clause('request', 'interrogative', 'is', ' subject=$question complement=$topic'),
  nominal('question', 'What'),
  nominal('topic', 'lantern', 'Marsh'),
];
const math = [clause('request', 'imperative', 'Calculate')];
const repeat = [clause('request', 'imperative', 'Repeat', ' complement=$input'), nominal('input', 'Mark rack 4.')];
const arithmetic = [
  clause('request', 'interrogative', 'is', ' subject=$question complement=$expression'),
  nominal('question', 'What'),
  nominal('expression', '72'),
];
const fixtures = [
  ['capital-plain', cap('Norvale'), { obligation: 'absent', outcome: 'content' }],
  ['capital-one-word', [...cap('Norvale'), ...format('word')], { obligation: 'one-word', outcome: 'formatted' }],
  ['capital-composite-one-word', [...cap('Sable'), ...format('word')], { obligation: 'one-word', outcome: 'unfulfilled' }],
  ['capital-missing', [...cap('Varnell'), ...format('word')], { obligation: 'one-word', outcome: 'unfulfilled' }],
  ['capital-ambiguous', [...cap('Roven'), ...format('word')], { obligation: 'one-word', outcome: 'unfulfilled' }],
  ['definition-plain', definition, { obligation: 'absent', outcome: 'content' }, 'What is Marsh lantern?'],
  ['definition-one-sentence', [...definition, ...format('sentence')], { obligation: 'one-sentence', outcome: 'formatted' },
    'What is Marsh lantern? Answer in one sentence.'],
  ['arithmetic-value-only', [...math, ...resultOnly], { obligation: 'result-only', outcome: 'formatted' }],
  ['arithmetic-inline-number', [...arithmetic, clause('obligation', 'imperative', 'Answer'),
    nominal('shape', 'number', 'just', 'the'), relation('formatEdge', 'with', 'obligation', 'shape')],
    { obligation: 'result-only', outcome: 'formatted' }],
  ['arithmetic-conflict', [...math,
    clause('obligation', 'imperative', 'Give', ' complement=$shape'), nominal('shape', 'result', 'only', 'the'),
    clause('extra', 'imperative', 'explain', ' complement=$coverage'), nominal('coverage', 'step', 'every'),
    '@joined syntax.coordination conjunction="and" conjunct=$obligation conjunct=$extra'],
    { obligation: 'unconsumed', outcome: 'unfulfilled' }],
  ['negated-format', [...math, clause('obligation', 'imperative', 'give', ' auxiliary="Do" negation="not" complement=$shape'),
    nominal('shape', 'result', 'only', 'the')],
    { obligation: 'absent', outcome: 'unfulfilled' }],
  ['repeat-plain', repeat, { obligation: 'absent', outcome: 'content' }],
  ['repeat-result-only', [...repeat, ...resultOnly], { obligation: 'result-only', outcome: 'formatted' }],
];

const byId = new Map(rows.map(row => [row.id, row]));
export const typedRows = fixtures.map(([id, syntax, contract, mappedPrompt]) => ({
  ...byId.get(id), turns: mappedPrompt ? [mappedPrompt] : byId.get(id).turns,
  syntax: syntax.join('\n'), contract,
}));
