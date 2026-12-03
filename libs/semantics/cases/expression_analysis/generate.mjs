import { fixtureCollection, q, ref, sop, rawWire, allRefs, turnText, defaults } from '../../../evaluation/circuit-fixtures.mjs';
import { parseSop, formatSop } from '../../../kernel/src/sop.mjs';

const { cases, add } = fixtureCollection();

const grammar = 'expression.english';
const grammarWires = parseSop(defaults('expression-grammar'));
const grammarDecl = grammarWires.find(({ id }) => id === grammar);
const grammarInventory = ['$turn', ref(grammar), ...grammarDecl.attrs.operator, ...grammarDecl.attrs.lexeme];
const operatorRef = name => ref('expr.operator.' + name);
const lexemeRef = name => ref('expr.lexeme.' + name);
const num = (text, gap = '') => ({ kind: 'literal', text, literal: text, gap });
const wordNumber = (text, value, gap = '') => ({
  kind: 'literal', text, literal: String(value), lexeme: lexemeRef(text.toLowerCase()), gap,
});
const op = (text, lexeme, operator, gap = '') => ({
  kind: 'operator', text, lexeme: lexemeRef(lexeme), operator: [operator].flat().map(operatorRef), gap,
});
const plus = (gap = ' ', text = '+') => op(text, 'plus', ['plus', 'positive'], gap);
const minus = (gap = ' ', text = '-') => op(text, text === '−' ? 'uminus' : 'minus', ['minus', 'negative'], gap);
const times = (gap = ' ', text = '*') => op(text, text === '×' ? 'utimes' : 'times', 'times', gap);
const divide = (gap = ' ', text = '/') => op(text, text === '÷' ? 'udivide' : 'divide', 'divide', gap);
const mark = (kind, text, gap = '') => ({ kind, text, gap });
const leaf = token => ({ kind: 'literal', token });
const infix = (token, operator, left, right, separator) => ({ kind: 'infix', token, operator, left, right, separator });
const prefix = (token, operator, child) => ({ kind: 'prefix', token, operator, child });
const group = (token, child, close) => ({ kind: 'group', token, child, close });
const a = leaf(0), b = leaf(2), c = leaf(4);

const arithmetic = [
  ['single-integer', [num('104')], a],
  ['single-small-decimal', [num('.125')], a],
  ['leading-zeros', [num('0007.050')], a],
  ['single-spelled-number', [wordNumber('Eleven', 11)], a],
  ['signed-zero', [minus(''), num('0')], prefix(0, 'negative', leaf(1))],
  ['signed-decimal', [plus(''), num('.25')], prefix(0, 'positive', leaf(1))],
  ['all-adjacent', [num('13'), plus(''), num('29')], infix(1, 'plus', a, b)],
  ['spacing-and-tabs', [num('8'), plus('\t'), num('4', '\t ')], infix(1, 'plus', a, b)],
  ['subtraction-order', [num('8'), minus(), num('15', ' ')], infix(1, 'minus', a, b)],
  ['decimal-product', [num('1.20'), times(), num('.75', ' ')], infix(1, 'times', a, b)],
  ['division-order', [num('27'), divide(), num('3', ' ')], infix(1, 'divide', a, b)],
  ['unicode-minus', [num('18'), minus(' ', '−'), num('7', ' ')], infix(1, 'minus', a, b)],
  ['unicode-times', [num('12'), times('', '×'), num('9')], infix(1, 'times', a, b)],
  ['unicode-divide', [num('21'), divide('', '÷'), num('14')], infix(1, 'divide', a, b)],
  ['word-operator-case', [num('13'), op('PLUS', 'plus_word', ['plus', 'positive'], ' '), num('29', ' ')], infix(1, 'plus', a, b)],
  ['all-lexical-operands', [wordNumber('Twelve', 12), op('minus', 'minus_word', ['minus', 'negative'], ' '),
    wordNumber('nine', 9, ' ')], infix(1, 'minus', a, b)],
  ['spaced-lexeme', [wordNumber('three', 3), op('multiplied\tby', 'multiply_by', 'times', ' '),
    wordNumber('ten', 10, ' ')], infix(1, 'times', a, b)],
  ['word-division', [num('64'), op('divided by', 'divide_by', 'divide', ' '), num('8', ' ')], infix(1, 'divide', a, b)],
  ['percent-symbol', [num('12.5'), op('% of', 'pct_of', 'pct'), num('60', ' ')], infix(1, 'pct', a, b)],
  ['percent-words', [num('12.5'), op('percent of', 'percent_of', 'pct', ' '), num('80', ' ')], infix(1, 'pct', a, b)],
  ['prefix-and-infix-uses', [minus(''), num('5'), minus(''), num('2')], infix(2, 'minus', prefix(0, 'negative', leaf(1)), leaf(3))],
  ['stacked-prefixes', [minus(''), plus(''), num('8')], prefix(0, 'negative', prefix(1, 'positive', leaf(2)))],
  ['positive-group', [plus(''), mark('open', '('), num('3'), minus(), num('2', ' '), mark('close', ')')],
    prefix(0, 'positive', group(1, infix(3, 'minus', leaf(2), leaf(4)), 5))],
  ['single-group', [mark('open', '('), num('.1', ' '), mark('close', ')', ' ')], group(0, leaf(1), 2)],
  ['nested-group', [mark('open', '('), mark('open', '('), num('4'), mark('close', ')'), mark('close', ')')],
    group(0, group(1, leaf(2), 3), 4)],
  ['parentheses-change-precedence', [mark('open', '('), num('8'), plus(), num('3', ' '), mark('close', ')'), times(), num('2', ' ')],
    infix(5, 'times', group(0, infix(2, 'plus', leaf(1), leaf(3)), 4), leaf(6))],
  ['denominator-keeps-group', [num('12'), divide(), mark('open', '(', ' '), num('3'), minus(), num('2', ' '), mark('close', ')')],
    infix(1, 'divide', a, group(2, infix(4, 'minus', leaf(3), leaf(5)), 6))],
  ['precedence-right-product', [num('5'), plus(), num('3', ' '), times(), num('2', ' ')],
    infix(1, 'plus', a, infix(3, 'times', b, c))],
  ['precedence-left-product', [num('5'), times(), num('3', ' '), plus(), num('2', ' ')],
    infix(3, 'plus', infix(1, 'times', a, b), c)],
  ['same-precedence-left-associativity', [num('48'), divide(), num('4', ' '), times(), num('3', ' ')],
    infix(3, 'times', infix(1, 'divide', a, b), c)],
  ['same-operand-different-occurrences', [num('9'), minus(''), num('9'), minus(''), num('9')],
    infix(3, 'minus', infix(1, 'minus', a, b), c)],
  ['separator-before-authorized-infix', [num('8'), mark('separator', ','), plus(), num('1', ' ')], infix(2, 'plus', a, leaf(3), 1)],
  ['undefined-arithmetic-still-syntax', [num('9'), divide(''), num('0')], infix(1, 'divide', a, b)],
  ['three-binary-precedence-levels', [num('4'), plus(), num('6', ' '), divide(), num('3', ' '), minus(), num('1', ' ')],
    infix(5, 'minus', infix(1, 'plus', a, infix(3, 'divide', b, c)), leaf(6))],
  ['wide-operator-chain', [num('2'), plus(''), num('2'), plus(''), num('2'), plus(''), num('2'), plus(''), num('2')],
    infix(7, 'plus', infix(5, 'plus', infix(3, 'plus', infix(1, 'plus', a, b), c), leaf(6)), leaf(8))],
  ['newlines-in-group', [mark('open', '('), num('20', '\n'), minus('\n'), num('4', '\n'), mark('close', ')', '\n')],
    group(0, infix(2, 'minus', leaf(1), leaf(3)), 4)],
];

const question = sop('@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject',
  '@what syntax.nominal head="What"', '@subject syntax.nominal head="expression"');
const imperative = '@q syntax.clause form=imperative verb="Compute"';
const fragment = sop('@q syntax.clause form=fragment complement=$subject', '@subject syntax.nominal head="expression"');
const expressionText = tokens => tokens.map(({ gap, text }) => gap + text).join('');

function expressionObservation(lexical, tree, start, { includeCall = true, call = 'query', reason } = {}) {
  const base = { query: includeCall ? ref(call) : undefined, turn: '$turn' };
  const tokens = [];
  let cursor = start;
  for (const [index, part] of lexical.entries()) {
    const { kind, text, gap, literal, lexeme, operator } = part;
    const start = cursor + gap.length;
    cursor = start + text.length;
    tokens.push(rawWire(call + '.token.' + index, 'expr.token', {
      ...base, index, kind, start, end: cursor, text: q(text), gap: q(gap), literal: literal === undefined ? undefined : q(literal), lexeme, operator,
    }));
  }
  const nodes = [];
  function annotate({ kind, token, operator, left, right, child, close, separator }) {
    const leftNode = left && annotate(left);
    const rightNode = right && annotate(right);
    const childNode = child && annotate(child);
    const primary = tokens[token];
    const closeToken = tokens[close];
    const node = rawWire(call + '.node.' + nodes.length, 'expr.node', {
      ...base, kind, token: ref(primary.id),
      start: (leftNode ?? primary).attrs.start[0],
      end: (rightNode ?? closeToken ?? childNode ?? primary).attrs.end[0],
      operator: operator && operatorRef(operator), literal: kind === 'literal' ? primary.attrs.literal : undefined,
      left: leftNode && ref(leftNode.id), right: rightNode && ref(rightNode.id), child: childNode && ref(childNode.id),
      close: closeToken && ref(closeToken.id), separator: separator === undefined ? undefined : ref(tokens[separator].id),
    });
    nodes.push(node);
    return node;
  }
  const root = tree && annotate(tree);
  const result = rawWire(call + '.result', 'expr.parse_result', {
    ...base, grammar: ref(grammar), status: tree ? 'parsed' : reason === 'budget' ? 'limit' : 'invalid', reason,
    root: root ? ref(root.id) : undefined, token: allRefs(tokens), node: allRefs(nodes),
  });
  return { root, tokens, nodes, result, outputs: [result, ...tokens, ...nodes] };
}

function analysisExpression(name, family, lexical, tree, header, tail, syntax, context, withoutDefaults) {
  const text = expressionText(lexical);
  add('expression_analysis', family, name, {
    input: sop(turnText(header + text + tail), syntax), context, withoutDefaults,
    expected: formatSop(expressionObservation(lexical, tree, header.length, { includeCall: false }).outputs),
  });
}

for (const [name, lexical, tree] of arithmetic) {
  analysisExpression(name + '-question', 'arithmetic-question-source', lexical, tree, 'What is ', '?', question);
  analysisExpression(name + '-imperative', 'arithmetic-imperative-source', lexical, tree, 'Compute ', '.', imperative);
  if (/^[0-9. +−*×/÷()%\t\-]+$/u.test(expressionText(lexical))) {
    analysisExpression(name + '-fragment', 'reader-fragment-source', lexical, tree, '  ', '  ', fragment);
  }
}

function expressionFailure(family, name, text, syntax, reason, context, withoutDefaults) {
  add('expression_analysis', family, name, {
    input: sop(turnText(text), syntax), context, withoutDefaults,
    expected: reason ? formatSop(expressionObservation([], null, 0, { includeCall: false, reason }).outputs) : '',
    exact: !reason,
    absent: reason ? { 'query.result': ['root', 'node', 'token'] } : undefined,
  });
}

for (const [name, expression, reason] of [
  ['unknown-multiplication-symbol', '3 · 5', 'token'],
  ['unicode-digits-are-not-decimal-grammar', '٣ + 4', 'token'],
  ['scientific-notation-is-unlicensed', '2e3 + 5', 'token'],
  ['identifier-does-not-denote-a-number', 'amount plus 3', 'token'],
  ['no-trailing-variable-drop', '1 + 2 x', 'token'],
  ['standalone-percent-symbol', '12%', 'token'],
  ['unlicensed-modulus-word', '9 modulo 4', 'token'],
  ['unlicensed-exponent-symbol', '2 ^ 8', 'token'],
  ['not-a-phone-number-group', '1 (234)', 'syntax'],
  ['missing-right-operand', '13 +', 'syntax'],
  ['infix-symbol-at-start', '/ 14', 'syntax'],
  ['two-decimal-forms-adjacent', '1.2.3', 'syntax'],
  ['missing-close', '(14 - 3', 'syntax'],
  ['missing-open', '14 - 3)', 'syntax'],
  ['empty-group', '()', 'syntax'],
  ['separator-without-infix', '3, 4', 'syntax'],
  ['separator-not-licensed-for-percent', '5, percent of 20', 'syntax'],
  ['unrecognized-consecutive-operators', '2 / * 6', 'syntax'],
  ['token-budget', '1+'.repeat(21) + '1', 'budget'],
  ['prefix-depth-budget', '-'.repeat(24) + '1', 'budget'],
]) expressionFailure('neutral-parser-rejections', name, 'Compute ' + expression + '.', imperative, reason);

for (const [name, text, syntax] of [
  ['no-reader-witness', 'Compute 3 + 4.', ''],
  ['command-embedded-in-a-quote', '"Compute 3 + 4."', imperative],
  ['declarative-is-not-a-request', 'Compute 3 + 4.', '@q syntax.clause form=declarative verb="Compute"'],
  ['negated-calculation', 'Compute 3 + 4.', imperative + ' negation="not"'],
  ['negated-question', 'What is 3 + 4?', question.replace('verb="is"', 'verb="is" negation="not"')],
  ['wrong-reader-verb', 'Compute 3 + 4.', '@q syntax.clause form=imperative verb="Explain"'],
  ['unlicensed-imperative', 'Explain 3 + 4.', imperative],
  ['extra-question-clause', 'What is 3 + 4? Leave it.', question],
  ['fragment-without-complement', '3 + 4', '@q syntax.clause form=fragment'],
  ['fragment-with-two-complements', '3 + 4', fragment.replace('complement=$subject', 'complement=$subject complement=$second')
    + '\n@second syntax.nominal head="other"'],
  ['question-without-what', 'What is 3 + 4?', question.replace('head="What"', 'head="Where"')],
  ['format-predicate-blocks-unsegmented-question', 'What is 3 + 4?', question + '\n@other syntax.clause form=imperative verb="round"'],
  ['unsegmented-auxiliary-obligation', 'What is 3 + 4?', question + '\n@other syntax.clause form=declarative auxiliary="must"'],
  ['overlong-candidate', 'Compute ' + '1'.repeat(257) + '.', imperative],
]) expressionFailure('expression-admission-controls', name, text, syntax);

function grammarExtension(lexemes) {
  return formatSop([{ ...grammarDecl, attrs: {
    ...grammarDecl.attrs, lexeme: grammarDecl.attrs.lexeme.concat(lexemes.map(wire => ref(wire.id))),
  } }, ...lexemes]);
}

const joinLex = rawWire('fixture.join', 'expr.lexeme', { surface: q('join'), operator: operatorRef('plus') });
const symbolJoinLex = rawWire('fixture.symbol_join', 'expr.lexeme', { surface: q('@ join2'), operator: operatorRef('plus') });
const joinTokens = [num('13'), { kind: 'operator', text: 'join', gap: ' ', lexeme: '$fixture.join',
  operator: [operatorRef('plus')] }, num('29', ' ')];
const symbolJoinTokens = [num('13'), { kind: 'operator', text: '@join2', gap: '', lexeme: '$fixture.symbol_join',
  operator: [operatorRef('plus')] }, num('29', ' ')];
analysisExpression('custom-identifier', 'expression-declared-grammar', joinTokens, infix(1, 'plus', a, b),
  'Compute ', '.', imperative, grammarExtension([joinLex]), [grammar]);
analysisExpression('symbol-and-identifier', 'expression-declared-grammar', symbolJoinTokens, infix(1, 'plus', a, b),
  'What is ', '?', question, grammarExtension([symbolJoinLex]), [grammar]);
expressionFailure('expression-declared-grammar', 'duplicate-alias-declaration', 'Compute 3 + 4.', imperative, 'policy',
  grammarExtension([rawWire('fixture.extra', 'expr.lexeme', { surface: q('+'), operator: operatorRef('plus') })]), [grammar]);
expressionFailure('expression-declared-grammar', 'missing-grammar', 'Compute 3 + 4.', imperative, undefined, undefined, [grammar]);

export { cases, grammar, grammarInventory, operatorRef, num, plus, minus, times, leaf, infix, prefix, a, b, c, arithmetic, question, expressionText, expressionObservation };
