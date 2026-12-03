import { rows } from './panel.mjs';

const q = JSON.stringify;
const nominal = (id, head, ...dependents) => '@' + id + ' syntax.nominal head=' + q(head) +
  dependents.map(word => ' dependent=' + q(word)).join('');
const relation = (id, marker, from, to) => '@' + id + ' syntax.relation marker=' + q(marker) + ' from=$' + from + ' to=$' + to;
const imperative = (id, verb, complement, other = '') => '@' + id + ' syntax.clause form=imperative verb=' + q(verb) +
  complement.map(target => ' complement=$' + target).join('') + other;
const coordination = (conjunction, first, second) =>
  '@coord syntax.coordination' + (conjunction ? ' conjunction=' + q(conjunction) : '') + ' conjunct=$' + first + ' conjunct=$' + second;
const below = ' modifier="below"';
const bulletPoints = nominal('format', 'points', 'two', 'bullet');
const wording = nominal('words', 'wording', 'the');
const preserve = [
  relation('without', 'without', 'main', 'preserve'),
  '@preserve syntax.clause form=nonfinite verb="changing" complement=$words',
  wording,
];
const list = (verb, words, source, rest, recipient = false) => [
  imperative('main', verb, recipient ? ['recipient', 'artifact'] : ['artifact'], source === 'note' && words.length === 2 ? below : ''),
  ...(recipient ? [nominal('recipient', 'me')] : []),
  nominal('artifact', ...words),
  nominal('source', source, source === 'note' && words.length === 2 ? 'the' : 'this'),
  relation('of', 'of', 'artifact', 'source'),
  ...rest,
];
const reshape = (verb, prep, source, determinant, rest, tail = '') => [
  imperative('main', verb, ['source'], tail),
  nominal('source', source, determinant),
  relation('layout', prep, 'main', 'format'),
  bulletPoints,
  ...rest,
];
const summary = (rest, main = imperative('main', 'Summarize', ['source'])) => [
  main, nominal('source', 'passage', 'this'), relation('budget', 'in', 'main', 'amount'),
  nominal('amount', 'sentence', ...rest),
];
const grammars = {
  'noun-count-preservation': list('Give', ['list', 'a', 'bullet'], 'note', [
    relation('with', 'with', 'artifact', 'coord'),
    nominal('amount', 'items', 'exactly', 'two'),
    nominal('words', 'changes', 'no', 'wording'),
    coordination('and', 'amount', 'words'),
  ], true).map(line => line.replace('head="note" dependent="this"', 'head="note" dependent="the"')
    .replace('verb="Give" complement=$recipient complement=$artifact', 'verb="Give" complement=$recipient complement=$artifact' + below)),
  'noun-preservation-count': list('Provide', ['list', 'a', 'bullet'], 'passage', [
    relation('with', 'with', 'artifact', 'coord'),
    nominal('words', 'wording', 'unchanged'),
    nominal('amount', 'points', 'exactly', 'three'),
    coordination('and', 'words', 'amount'),
  ]),
  'verbal-preserving-clause': reshape('Turn', 'into', 'text', 'the', [
    '@preserve syntax.clause form=nonfinite verb="preserving" complement=$words',
    nominal('words', 'wording', 'its'),
    coordination(undefined, 'main', 'preserve'),
  ], below),
  'verbal-without-clause-joined': reshape('Reformat', 'as', 'passage', 'the', [
    imperative('preserve', 'change', ['words'], ' auxiliary="do" negation="not"'),
    nominal('words', 'wording', 'its'),
    coordination('and', 'main', 'preserve'),
  ], below),
  'reshape-and-translate': reshape('Turn', 'into', 'passage', 'this', [
    imperative('extra', 'translate', ['pronoun']),
    nominal('pronoun', 'it'),
    relation('language', 'into', 'extra', 'italian'),
    nominal('italian', 'Italian'),
    coordination('and', 'main', 'extra'),
  ]),
  'summary-and-edit': [
    ...summary(['one']),
    imperative('extra', 'expand', ['contractions']),
    nominal('contractions', 'contractions', 'its'),
    coordination('and', 'main', 'extra'),
  ],
  'edit-and-summary': [
    imperative('main', 'Expand', ['contractions']),
    nominal('contractions', 'contractions', 'the'),
    imperative('extra', 'summarize', ['source']),
    nominal('source', 'passage', 'the'),
    relation('budget', 'in', 'extra', 'amount'),
    nominal('amount', 'sentence', 'one'),
    coordination('and', 'main', 'extra'),
  ],
  'summary-disjunction': [
    ...summary(['one']), imperative('extra', 'rewrite', ['pronoun']),
    nominal('pronoun', 'it'),
    relation('register', 'in', 'extra', 'formal'),
    nominal('formal', 'language', 'formal'),
    coordination('or', 'main', 'extra'),
  ],
  'root-negation': [
    imperative('main', 'summarize', ['source'], ' auxiliary="Do" negation="not"'),
    nominal('source', 'passage', 'this'), imperative('extra', 'translate', ['pronoun']),
    nominal('pronoun', 'it'), coordination('or', 'main', 'extra'),
  ],
  'closed-summary': summary(['exactly', 'one']),
  'closed-edit': [
    imperative('main', 'Expand', ['contractions']),
    nominal('contractions', 'contractions', 'the'),
    relation('in', 'in', 'main', 'source'),
    nominal('source', 'passage', 'this'),
  ],
  'closed-reshape': reshape('Turn', 'into', 'passage', 'this', preserve),
  'closed-nominal': list('Give', ['summary', 'a', 'one', 'sentence'], 'note', [], true),
  'extra-audience-no-coordinate': reshape('Turn', 'into', 'passage', 'this', [
    ...preserve, relation('for', 'for', 'main', 'audience'), nominal('audience', 'crew', 'the', 'night'),
  ]),
};

export const fixtures = rows.map(row => ({
  ...row,
  syntax: grammars[row.id].join('\n'),
  expectedAuthority: row.id === 'root-negation' ? 'absent'
    : grammars[row.id].some(line => line.startsWith('@coord ')) ? 'pending' : 'closed',
}));
