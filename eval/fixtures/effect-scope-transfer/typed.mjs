import { rows } from './panel.mjs';

const q = JSON.stringify;
const nominal = (id, head, ...words) => '@' + id + ' syntax.nominal head=' + q(head) +
  words.map(word => ' dependent=' + q(word)).join('');
const relation = (id, marker, from, to) =>
  '@' + id + ' syntax.relation marker=' + q(marker) + ' from=$' + from + ' to=$' + to;
const clause = (id, form, verb, complements, tail = '') => '@' + id + ' syntax.clause form=' + form + ' verb=' + q(verb)
  + complements.map(target => ' complement=$' + target).join('') + tail;
const group = (conjunction, ...members) =>
  '@coord syntax.coordination' + (conjunction ? ' conjunction=' + q(conjunction) : '') +
  members.map(member => ' conjunct=$' + member).join('');

const rowById = new Map(rows.map(row => [row.id, row]));
const specifications = [
  ['imperative-keep', 'Reformat', 'passage', 'this', 'as', 'two', [
    clause('preserve', 'imperative', 'keep', ['words'], ' modifier="unchanged"'),
    nominal('words', 'wording', 'its'),
    group('and', 'main', 'preserve'),
  ], { preservation: 'preserve', polarity: 'positive' }],
  ['joined-preserve', 'Turn', 'passage', 'the', 'into', 'three', [
    clause('preserve', 'imperative', 'preserve', ['words']),
    nominal('words', 'wording', 'its', 'exact'),
    group('and', 'main', 'preserve'),
  ], { preservation: 'preserve', polarity: 'positive', sourceSelector: true }],
  ['joined-negated-change', 'Convert', 'passage', 'this', 'into', 'two', [
    clause('preserve', 'imperative', 'change', ['words'], ' auxiliary="do" negation="not"'),
    nominal('words', 'words', 'any'),
    group('and', 'main', 'preserve'),
  ], { preservation: 'preserve', polarity: 'negative' }],
  ['detached-preserving', 'Turn', 'text', 'the', 'into', 'two', [
    clause('preserve', 'nonfinite', 'preserving', ['words']),
    nominal('words', 'wording', 'the'),
    group(undefined, 'main', 'preserve'),
  ], { preservation: 'preserve', polarity: 'positive', sourceSelector: true }],
  ['subordinate-without', 'Format', 'passage', 'this', 'as', 'two', [
    clause('preserve', 'nonfinite', 'changing', ['words']),
    nominal('words', 'wording', 'its'),
    relation('without', 'without', 'main', 'preserve'),
  ], { preservation: 'preserve', polarity: 'negative' }],
  ['independent-print', 'Turn', 'passage', 'this', 'into', 'two', [
    clause('extra', 'imperative', 'translate', ['it']),
    nominal('it', 'it'),
    relation('language', 'into', 'extra', 'german'),
    nominal('german', 'German'),
    group('and', 'main', 'extra'),
  ], { residual: ['extra', 'coord'] }],
  ['disjoin-format', 'Reformat', 'passage', 'this', 'as', 'two', [
    clause('preserve', 'imperative', 'keep', ['words'], ' modifier="unchanged"'),
    nominal('words', 'wording', 'its'),
    group('or', 'main', 'preserve'),
  ], { residual: ['preserve', 'coord'] }],
  ['different-source', 'Turn', 'note', 'the', 'into', 'two', [
    clause('preserve', 'imperative', 'keep', ['words'], ' modifier="unchanged"'),
    nominal('words', 'wording', 'the'),
    relation('belongs', 'of', 'words', 'other'),
    nominal('other', 'report', 'the', 'attached'),
    group('and', 'main', 'preserve'),
  ], { residual: ['preserve', 'belongs', 'other', 'coord'], sourceSelector: true }],
  ['unsupported-audience', 'Reformat', 'passage', 'this', 'as', 'two', [
    clause('preserve', 'imperative', 'keep', ['words'], ' modifier="unchanged"'),
    nominal('words', 'wording', 'the'),
    relation('for', 'for', 'preserve', 'audience'),
    nominal('audience', 'board', 'the'),
    group('and', 'main', 'preserve'),
  ], { residual: ['for', 'audience'] }],
];

export const fixtures = specifications.map(([id, verb, source, determinant, marker, cardinal, additional, expected]) => ({
  ...rowById.get(id),
  expected,
  syntax: [
    clause('main', 'imperative', verb, ['source'], expected.sourceSelector ? ' modifier="below"' : ''),
    nominal('source', source, determinant),
    relation('layout', marker, 'main', 'format'),
    nominal('format', 'points', cardinal, 'bullet'),
    ...additional,
  ].join('\n'),
}));
