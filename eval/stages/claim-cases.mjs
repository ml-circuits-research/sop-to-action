export const claimCases = [];

const q = JSON.stringify;

function assertion(id, subject, predicate, { negative = false, article = 'The', predicateArticle = 'a' } = {}) {
  return [
    '@' + id + '.subject syntax.nominal head=' + q(subject) + (article ? ' dependent=' + q(article) : ''),
    '@' + id + ' syntax.clause form=declarative verb="is" subject=$' + id + '.subject complement=$' + id
      + '.predicate' + (negative ? ' negation="not"' : ''),
    '@' + id + '.predicate syntax.nominal head=' + q(predicate) + ' dependent=' + q(predicateArticle),
  ];
}

const question = (form = 'verb') => [
  '@question syntax.clause form=interrogative subject=$question.subject '
    + (form === 'adjective' ? 'verb="Are" modifier="contradictory"' : form === 'auxiliary'
      ? 'auxiliary="Are" verb="contradictory"' : 'auxiliary="Do" verb="contradict"')
    + (form === 'reciprocal' ? ' complement=$other' : ''),
  '@question.subject syntax.nominal head="statements" dependent="these"',
  ...(form === 'reciprocal' ? ['@other syntax.nominal head="other" dependent="each"'] : []),
];

const first = assertion('a', 'device', 'sensor');
const second = assertion('b', 'device', 'sensor', { negative: true });
const firstBody = 'The device is a sensor';
const secondBody = 'The device is not a sensor';
const enquire = 'Do these statements contradict?';

function expected(rows) {
  return [
    ...rows.map(([id, body, subject, predicate, polarity], index) =>
      '@proposition.' + (index + 1) + ' plan.claim_assertion turn=$turn source=$' + id
      + ' subject=$' + id + '.subject predicate=$' + id + '.predicate ordinal=' + (index + 1)
      + ' body=' + q(body) + ' subject_key=' + q(subject) + ' predicate_key=' + q(predicate) + ' polarity=' + polarity),
    '@pair plan.claim_pair turn=$turn request=$question first=$proposition.1 second=$proposition.2 reading=shared_scope',
  ];
}

function fixture(name, text, syntax, output = []) {
  const stage = 'syntax_to_plan';
  const family = 'source-claim';
  claimCases.push({
    id: [stage, family, name].join('/'), stage, family,
    input: ['@turn turn.input text=' + q(text), ...syntax.flat(2)].join('\n'),
    expected: output.join('\n'),
  });
}

const base = [first, second, question()];
const compare = expected([
  ['a', firstBody, 'the device', 'sensor', 'positive'],
  ['b', secondBody, 'the device', 'sensor', 'negative'],
]);
const both = firstBody + '. ' + secondBody + '. ';

fixture('two-verbatim-class-assertions', both + enquire, base, compare);
fixture('raw-body-order-ignores-wire-order', both + enquire,
  [question(), second, first], compare);
fixture('reciprocal-question', both + 'Do these statements contradict each other?',
  [first, second, question('reciprocal')], compare);
for (const variant of ['adjective', 'auxiliary']) {
  fixture('copular-question-' + variant, both + 'Are these statements contradictory?',
    [first, second, question(variant)], compare);
}

const apprenticeFirst = 'The student is an apprentice';
const apprenticeSecond = 'The student is not an apprentice';
const apprenticeship = [
  assertion('a', 'student', 'apprentice', { predicateArticle: 'an' }),
  assertion('b', 'student', 'apprentice', { predicateArticle: 'an', negative: true }),
];
fixture('negative-first-with-an-article', apprenticeSecond + '. ' + apprenticeFirst + '. ' + enquire,
  [apprenticeship, question()], expected([
    ['b', apprenticeSecond, 'the student', 'apprentice', 'negative'],
    ['a', apprenticeFirst, 'the student', 'apprentice', 'positive'],
  ]));
fixture('capitalization-alone-does-not-identify-subject', 'Someone is a hiker. Someone is not a hiker. ' + enquire, [
  assertion('a', 'Someone', 'hiker', { article: '' }),
  assertion('b', 'Someone', 'hiker', { article: '', negative: true }), question(),
]);
fixture('different-predicates-remain-distinct', firstBody + '. The device is not a valve. ' + enquire,
  [first, assertion('b', 'device', 'valve', { negative: true }), question()], expected([
    ['a', firstBody, 'the device', 'sensor', 'positive'],
    ['b', 'The device is not a valve', 'the device', 'valve', 'negative'],
  ]));
fixture('different-referents-remain-distinct', firstBody + '. The switch is not a sensor. ' + enquire,
  [first, assertion('b', 'switch', 'sensor', { negative: true }), question()], expected([
    ['a', firstBody, 'the device', 'sensor', 'positive'],
    ['b', 'The switch is not a sensor', 'the switch', 'sensor', 'negative'],
  ]));

fixture('quote-cannot-become-an-assertion', '“' + firstBody + '”. ' + secondBody + '. ' + enquire, base);
fixture('negative-in-quotation-is-not-asserted', firstBody + '. "' + secondBody + '". ' + enquire, base);
fixture('reader-dropped-reporting-scope', 'The technician reported that ' + firstBody + '. ' + secondBody + '. ' + enquire, base);
fixture('reader-dropped-condition', 'If ' + firstBody + ', ' + secondBody + '. ' + enquire, base);
fixture('reader-dropped-scope-modifier', firstBody + ' in layout A. ' + secondBody + ' in layout B. ' + enquire, base);
fixture('dash-is-not-a-separate-assertion', firstBody + ' — ' + secondBody + '. ' + enquire, base);
fixture('semicolon-remains-out-of-scope', firstBody + '; ' + secondBody + '. ' + enquire, base);
fixture('source-question-must-be-attested', both + 'Are these statements actually true?', base);
fixture('different-negation-in-source-is-unverified', both.replace('not', 'never') + enquire, base);
fixture('extra-clause-cannot-be-ignored', both + enquire, [...base, '@another syntax.clause form=fragment']);
fixture('relation-scope-cannot-be-ignored', both + enquire, [
  ...base, '@condition syntax.relation from=$b to=$a marker="if"',
]);
fixture('no-extra-source-sentence', both + enquire + ' Explain your answer.', base);
fixture('indefinite-subject-could-vary', 'A device is a sensor. A device is not a sensor. ' + enquire, [
  assertion('a', 'device', 'sensor', { article: 'A' }),
  assertion('b', 'device', 'sensor', { article: 'A', negative: true }), question(),
]);
fixture('unresolved-subject-is-not-a-name', 'It is a sensor. It is not a sensor. ' + enquire, [
  assertion('a', 'It', 'sensor', { article: '' }),
  assertion('b', 'It', 'sensor', { article: '', negative: true }), question(),
]);
fixture('indistinguishable-copies-have-no-ordered-provenance', firstBody + '. ' + firstBody + '. ' + enquire, [
  first, assertion('b', 'device', 'sensor'), question(),
]);
