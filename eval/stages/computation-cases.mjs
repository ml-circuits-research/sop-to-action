// Shared fixture data describes a completed semantic handoff.
import { readFileSync } from 'node:fs';
import { attrValues, attrFirst, parseSop, formatSop } from '../../src/core/sop.mjs';
import { parseExpressionIr } from '../../src/runtime/expression-ir.mjs';
import { verifiedPrefixInput } from './answer-obligation-cases.mjs';
import { verifiedRepeatApplication } from './action-application-cases.mjs';

// The expected arithmetic order, sample results, and strings are specified
// independently of the stage interpreter. IDs in expected outputs are aliases.
const quote = JSON.stringify;
const wires = (...items) => items.join('\n');
const cases = [];

function example(stage, family, name, input, expected, absent) {
  cases.push({ id: `${stage}/${family}/${name}`, stage, family, input, expected, ...(absent && { absent }) });
}

const turn = (text) => `@turn.input turn.input text=${quote(text)}`;
const question = wires(
  '@q syntax.clause form=interrogative verb="is" subject=$what complement=$expression',
  '@what syntax.nominal head="What"',
  '@expression syntax.nominal head="expression"',
);
const fullBareFormat = wires(
  '@format syntax.clause form=imperative verb="Answer"',
  '@with syntax.relation marker="with" from=$format to=$number',
  '@number syntax.nominal head="number" dependent="only" dependent="the"',
);
const fragmentBareFormat = wires(
  '@format syntax.clause form=fragment complement=$number',
  '@number syntax.nominal head="number" dependent="Just" dependent="the"',
);
const expressionPolicy = parseSop(readFileSync(new URL('../../knowledge/preferences/defaults/expression-grammar.sop', import.meta.url), 'utf8'));

export function expressionHandoff(base, expression, sealed = true, policy = expressionPolicy) {
  const [turn] = parseSop(base).filter(wire => wire.type === 'turn.input');
  const original = attrFirst(turn, 'text');
  const start = original.indexOf(expression);
  if (start < 0) throw new Error('Missing authored expression in fixture');
  const end = start + expression.length;
  const fields = ' turn=$turn.input start=' + start + ' end=' + end + ' text=' + quote(expression);
  const request = '@expr ground.expression source=$q input=$expression.english presentation=plain' + fields;
  const operands = [turn, ...policy];
  const [query] = parseSop('@query tool.parse_expression_ir grammar=$expression.english' + fields
    + operands.map(wire => ' input=$' + wire.id).join(''));
  const output = parseExpressionIr(operands, query).add;
  const result = output.find(wire => wire.type === 'expr.parse_result');
  if (attrFirst(result, 'status') !== 'parsed') throw new Error('Invalid authored expression in fixture');
  const receipt = '@receipt.query exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=query'
    + output.map(wire => ' writes=' + wire.id).join('');
  if (!sealed) return wires(base, request, formatSop([query, ...output]), receipt);
  const verified = '@verified ground.expression_verified request=$expr result=$' + result.id + ' query=$query root=$'
    + attrFirst(result, 'root') + ' source=$q grammar=$expression.english' + fields
    + ['node', 'token'].flatMap(slot => attrValues(result, slot).map(id => ' ' + slot + '=$' + id)).join('');
  const proofs = output.filter(wire => ['expr.node', 'expr.token'].includes(wire.type)).map(wire => ({
    id: 'proof.' + wire.id,
    type: 'ground.expression_' + wire.type.slice(5) + '_proof',
    attrs: { ...wire.attrs, result: ['$' + result.id], origin: ['$' + wire.id] },
  }));
  return wires(base, request, formatSop([query, ...output, ...proofs]), receipt, verified);
}

const verifiedMath = (text, expression, head, format, owner = 'format', relation = 'with', extra = '') =>
  expressionHandoff(verifiedPrefixInput({
    text, turn: 'turn.input', syntax: [question.replace('head="expression"', 'head=' + quote(head)), format, extra].filter(Boolean),
    owner, nominal: 'number', relation, kind: 'number', fragment: !relation,
  }), expression);
const arithmeticGoal = (root, presentation) => `@goal plan.arithmetic_goal root=$${root} presentation=${presentation}`;
const literal = (id, text) => `@${id} plan.arithmetic_node op=literal literal=${quote(text)}`;
const operation = (id, op, left, right) => `@${id} plan.arithmetic_node op=${op} left=$${left} right=$${right}`;
const arithmeticOrder = wires(literal('a', '12'), literal('b', '3'), literal('c', '2'),
  operation('denom', 'subtract', 'b', 'c'), operation('root', 'divide', 'a', 'denom'));

example('syntax_to_plan', 'arithmetic-structure', 'grouped-ordered-division',
  verifiedMath('What is 12 / (3 - 2)? Answer with only the number.', '12 / (3 - 2)', '12 / (3 - 2)', fullBareFormat),
  wires(arithmeticGoal('root', 'plain'), arithmeticOrder));

example('syntax_to_plan', 'arithmetic-structure', 'percent-composes',
  expressionHandoff(wires(question, turn('What is 12.5% of 60?')), '12.5% of 60'),
  wires(arithmeticGoal('root', 'plain'), literal('rate', '12.5'), literal('hundred', '100'), literal('base', '60'),
    operation('ratio', 'divide', 'rate', 'hundred'), operation('root', 'multiply', 'ratio', 'base')));

example('syntax_to_plan', 'arithmetic-admission', 'unbound-precision',
  wires(question, '@format syntax.clause form=imperative verb="Answer"',
    turn('What is 12 / (3 - 2)? Answer to two decimal places.')), '');


example('syntax_to_plan', 'arithmetic-structure', 'verified-number-only-fragment',
  verifiedMath('What is 34 + 15? Just the number.', '34 + 15', '34 + 15', fragmentBareFormat, 'format', null),
  wires(arithmeticGoal('root', 'plain'), literal('left', '34'), literal('right', '15'),
    operation('root', 'add', 'left', 'right')));


const fusedFormat = wires(
  '@with syntax.relation marker="with" from=$expression to=$number attachment=ambiguous',
  '@number syntax.nominal head="number" dependent="only" dependent="the"',
);

example('syntax_to_plan', 'arithmetic-structure', 'explicit-format-fused-with-signed-expression',
  verifiedMath('What is 34 + −15? Answer with only the number.', '34 + −15', '34 + −15? Answer', fusedFormat, 'expression'),
  wires(arithmeticGoal('root', 'plain'), literal('left', '34'), literal('zero', '0'), literal('magnitude', '15'),
    operation('negative', 'subtract', 'zero', 'magnitude'), operation('root', 'add', 'left', 'negative')));

example('syntax_to_plan', 'arithmetic-structure', 'explicit-fused-format-with-math-fragment',
  verifiedMath('What is (34 + 15) / 7? Answer with only the number.', '(34 + 15) / 7', '34 + 15) / 7? Answer', fusedFormat, 'expression', 'with',
    '@other syntax.clause form=fragment complement=$what'),
  wires(arithmeticGoal('root', 'plain'), literal('left', '34'), literal('right', '15'),
    literal('divisor', '7'), operation('sum', 'add', 'left', 'right'),
    operation('root', 'divide', 'sum', 'divisor')));

example('syntax_to_plan', 'arithmetic-admission', 'missing-format-evidence',
  wires(question, turn('What is 34 + 15? Just the number.')), '');

example('syntax_to_plan', 'arithmetic-admission', 'quoted-format-is-mentioned',
  wires(question, fragmentBareFormat, turn('What is 34 + 15? “Just the number.”')), '');

example('syntax_to_plan', 'arithmetic-admission', 'number-only-and-second-obligation',
  wires(question, fragmentBareFormat, '@extra syntax.clause form=imperative verb="Explain"',
    turn('What is 34 + 15? Just the number. Explain.')), '');

example('syntax_to_plan', 'arithmetic-admission', 'number-format-with-negation',
  wires(question, fragmentBareFormat.replace('complement=$number', 'complement=$number negation="not"'),
    turn('What is 34 + 15? Not just the number.')), '');

example('syntax_to_plan', 'arithmetic-admission', 'format-nominal-attached-elsewhere',
  wires(question, fragmentBareFormat, '@relation syntax.relation marker="about" from=$q to=$number',
    turn('What is 34 + 15? Just the number.')), '');

example('syntax_to_plan', 'arithmetic-admission', 'extra-reader-clause-does-not-bind',
  wires(question, fragmentBareFormat, '@extra syntax.clause form=imperative verb="Show"',
    turn('What is 34 + 15? Just the number.')), '');

const expressionContext = wires(
  question,
  '@expr ground.expression source=$q input=$grammar text="12 / (3 - 2)" presentation=bare',
  '@grammar expr.grammar',
  arithmeticGoal('root', 'bare') + ' source=$expr',
  arithmeticOrder,
);
const arithmeticStep = '@step plan.arithmetic_step goal=$goal root=$root presentation=bare';
example('plan_refinement', 'arithmetic-root-binding', 'preserve-root-and-presentation',
  expressionContext, arithmeticStep);

const arithmeticActivation = (id, op, output, args = '') => `@${id} tool.arithmetic op=${op} output=$${output}${args}`;
const pending = (id, root = false) => `@${id} tool.arithmetic_value status=pending${root ? ' root=true' : ''}`;
example('plan_to_tool', 'arithmetic-dependency-lowering', 'ordered-producers-and-single-root',
  wires(expressionContext, arithmeticStep), wires(
    pending('va'), pending('vb'), pending('vc'), pending('vd'), pending('vr', true),
    arithmeticActivation('oa', 'literal', 'va', ' literal="12"'),
    arithmeticActivation('ob', 'literal', 'vb', ' literal="3"'),
    arithmeticActivation('oc', 'literal', 'vc', ' literal="2"'),
    arithmeticActivation('od', 'subtract', 'vd', ' input=$vb input=$vc'),
    arithmeticActivation('or', 'divide', 'vr', ' input=$va input=$vd root=true'),
  ));

function arithmeticValue(id, source, answer, { numerator, denominator = '1', root = false, status = 'found' } = {}) {
  const value = status === 'found' ? ` value=${quote(answer)} numerator=${numerator ?? answer} denominator=${denominator}` : '';
  return `@${id} tool.arithmetic_value source=$${source} status=${status}${root ? ' root=true' : ''}${value}`;
}

for (const [name, left, right, fraction, exact] of [
  ['reduced-fraction', '14', '-12', '-7/6', { numerator: '-7', denominator: '6' }],
  ['zero-divisor', '12', '0', undefined, { status: 'division_by_zero' }],
]) {
  example('tool_execution', 'arithmetic-native-division', name, wires(
    arithmeticActivation('divide', 'divide', 'root', ' input=$lhs input=$rhs root=true'),
    arithmeticActivation('read.l', 'literal', 'lhs', ` literal=${quote(left)}`),
    arithmeticActivation('read.r', 'literal', 'rhs', ` literal=${quote(right)}`),
    pending('root', true), pending('lhs'), pending('rhs'),
  ), wires(
    arithmeticValue('lhs', 'read.l', left),
    arithmeticValue('rhs', 'read.r', right),
    arithmeticValue('root', 'divide', fraction, { ...exact, root: true }),
  ), fraction === undefined ? { root: ['value', 'numerator', 'denominator'] } : undefined);
}

const sequenceFragment = wires(
  '@q syntax.clause form=fragment complement=$rate',
  '@rate syntax.nominal head="rate"',
  '@of syntax.relation from=$rate to=$change marker="of"',
  '@change syntax.nominal head="change"',
);
const sequenceChange = 'source=$q operation=differences anchor="change" extended_anchor="change of"';
const sequenceGoal = `@goal plan.sequence_goal ${sequenceChange}`;
const sequencePlan = `@plan plan.sequence goal=$goal ${sequenceChange}`;
const sequenceCall = '@call tool.sequence input=$plan input=$turn.input';
example('syntax_to_plan', 'sequence-shape', 'fragment-rate-with-negative-sample',
  wires(sequenceFragment, turn('Rate of change [-3, 1, 2.5]')), sequenceGoal);

example('syntax_to_plan', 'sequence-shape', 'distinct-percentage-imperative',
  wires(
    '@q syntax.clause form=imperative verb="Compute" complement=$change',
    '@change syntax.nominal dependent="the" dependent="percentage" head="change"',
    turn('Compute the percentage change [10, 15, 0]'),
  ), '@goal plan.sequence_goal source=$q operation=percentages anchor="change" extended_anchor="change of"');

example('syntax_to_plan', 'sequence-shape', 'spacing-qualifier',
  wires(sequenceFragment, '@units syntax.nominal head="hour"',
    '@per syntax.relation from=$change to=$units marker="per"',
    turn('Rate of change per hour [-3, 1, 2.5]')), '');

const sequenceContext = wires(sequenceFragment, turn('Rate of change [-3, 1, 2.5]'), sequenceGoal);
example('plan_refinement', 'sequence-preserves-anchor', 'difference',
  sequenceContext, sequencePlan, { plan: ['start', 'position'] });
example('plan_to_tool', 'sequence-binds-original-data', 'references',
  wires(sequenceContext, sequencePlan), sequenceCall);
example('tool_execution', 'sequence-native-observations', 'signed-decimal-differences',
  wires(sequenceContext, sequencePlan, sequenceCall),
  '@result tool.sequence_result invocation=$call status=sequence_difference span_start=15 span_end=27 values="4, 1.5"');

function sampleProjection(text, position, start, explicit) {
  const fields = `source=$q operation=project anchor="sequence" position=${position} start=${start} explicit_start=${explicit}`;
  return wires('@q syntax.clause form=imperative verb="Find"', turn(text),
    `@goal plan.sequence_goal ${fields}`, `@plan plan.sequence goal=$goal ${fields}`, sequenceCall);
}

example('tool_execution', 'sequence-native-projection', 'constant-second-difference-with-offset',
  sampleProjection('Sequence [4, 1, 0, 1] starts at index -2. Find the fifth value.', 5, -2, true),
  '@result tool.sequence_result invocation=$call status=sequence_quadratic start="-2" position="5" index="2" differences="−3, −1, 1" second_differences="2, 2" formula="a(x) = x²" value="4"');

example('tool_execution', 'sequence-native-projection', 'irregular-samples-do-not-project',
  sampleProjection('Find the 7th value of the sequence [3, 5, 12, 17].', 7, 1, false),
  '@result tool.sequence_result invocation=$call status=sequence_no_model start="1" position="7" index="7" differences="2, 7, 5"',
  { result: ['value', 'formula'] });

example('tool_execution', 'sequence-native-observations', 'competing-bracketed-lists',
  sampleProjection('Find the 3rd value of the sequence [3, 5, 12] [8, 10].', 3, 1, false),
  '@result tool.sequence_result invocation=$call status=sequence_missing_data', { result: ['span_start', 'span_end', 'value'] });

const repeatSyntax = wires('@say syntax.clause form=imperative verb="Repeat" complement=$body', '@body syntax.nominal head="literal"');
const repeatContext = wires(repeatSyntax, turn('Repeat: “Quiet, please!”'));
const textGoal = '@goal plan.text_goal source=$turn.input syntax=$say mode=repeat text="Quiet, please!"';
const textStep = '@step plan.text_step goal=$goal mode=repeat text="Quiet, please!"';
const textCall = '@call tool.text_transform input=$step';

example('syntax_to_plan', 'text-source-boundaries', 'retain-quoted-case-and-punctuation',
  verifiedRepeatApplication('Quiet, please!', ':'), textGoal.replace('syntax=$say', 'syntax=$act'));
example('syntax_to_plan', 'text-source-boundaries', 'unquoted-coordinated-command',
  wires(repeatSyntax, turn('Repeat: quiet and write a poem.'),
    '@other syntax.clause form=imperative verb="Write"',
    '@joint syntax.coordination conjunction="and" conjunct=$say conjunct=$other'), '');
example('syntax_to_plan', 'text-source-boundaries', 'quoted-source-without-syntax',
  turn('Repeat "quiet".'), '');

example('plan_refinement', 'text-transform-refinement', 'unary-with-exact-source',
  wires(repeatContext, textGoal), textStep, { step: ['argument'] });

const binaryGoal = '@goal plan.text_goal source=$turn.input syntax=$say mode=count text="aaaaa" argument="aa"';
const binaryStep = '@step plan.text_step goal=$goal mode=count text="aaaaa" argument="aa"';
const textCountContext = wires('@say syntax.clause form=imperative verb="Count"',
  turn('Count occurrences of "aa" in "aaaaa".'), binaryGoal);
example('plan_refinement', 'text-transform-refinement', 'binary-distinguishes-source-and-search-term',
  textCountContext, binaryStep);
example('plan_to_tool', 'text-transform-lowering', 'bind-the-selected-step',
  wires(textCountContext, binaryStep), textCall);
example('tool_execution', 'text-transform-native', 'count-nonoverlapping',
  wires(textCountContext, binaryStep, textCall),
  '@result tool.text_result step=$step status=found value="2"');

const repeatResult = '@result tool.text_result step=$step status=found value="Quiet, please!"';
const repeatResultContext = wires(repeatContext, textGoal, textStep, textCall, repeatResult);
const render = (source, template) => `@render cnl.render input=$${source} input=$${template}`;
const template = (id, status, pattern) => `@${id} cnl.template status=${status} pattern=${quote(pattern)}`;
const reply = (source, templateId, status, text) =>
  `@reply chat.reply source=$${source} template=$${templateId} result=${status} text=${quote(text)}`;

example('result_to_reply', 'text-template-selection', 'found-and-no-fallback',
  repeatResultContext, render('result', 'cnl.text_transform.found'));
example('realization', 'text-template-rendering', 'literal-braces-are-not-reinterpreted',
  wires(repeatContext, textGoal, textStep,
    '@result tool.text_result step=$step status=found value="{value} says \\"hello\\"."',
    template('chosen', 'found', '{value}'), render('result', 'chosen')),
  reply('result', 'chosen', 'found', '{value} says "hello".'));

const zeroContext = wires(
  pending('a'), pending('b'),
  arithmeticActivation('operation', 'divide', 'answer', ' input=$a input=$b root=true'),
  arithmeticValue('answer', 'operation', undefined, { root: true, status: 'division_by_zero' }),
);
example('result_to_reply', 'arithmetic-template-selection', 'division-by-zero-without-value',
  wires(turn('What is 1 / 0?'), zeroContext), render('answer', 'arithmetic.zero'));
example('realization', 'arithmetic-template-rendering', 'status-uses-no-value-field',
  wires(zeroContext, template('chosen', 'division_by_zero', 'The operation divides by zero.'), render('answer', 'chosen')),
  reply('answer', 'chosen', 'division_by_zero', 'The operation divides by zero.'));

const noModel = '@result tool.sequence_result invocation=$call status=sequence_no_model start="1" position="7" index="7" differences="2, 7, 5"';
const noModelContext = wires(sampleProjection('Find the 7th value of the sequence [3, 5, 12, 17].', 7, 1, false), noModel);
example('result_to_reply', 'sequence-template-selection', 'ask-for-continuation-rule',
  noModelContext, render('result', 'sequence.no_model'));
example('realization', 'sequence-template-rendering', 'retain-differences-and-position',
  wires(noModelContext, template('chosen', 'sequence_no_model', 'Differences: {differences}. What rule gives position {position}?'),
    render('result', 'chosen')),
  reply('result', 'chosen', 'sequence_no_model', 'Differences: 2, 7, 5. What rule gives position 7?'));

export { cases as computationCases };

const inspectionText = 'What is 13 plus 29?';
const inspection = wires(question, turn(inspectionText));
const parsed = expressionHandoff(inspection, '13 plus 29', false);
const neutralExpected = formatSop(parseSop(parsed).filter(wire => wire.type.startsWith('expr.')).map(wire => {
  const { query, ...attrs } = wire.attrs;
  return { ...wire, attrs };
}));
example('expression_analysis', 'arithmetic-neutral-ir', 'isolated-parser-publishes-only-the-original-neutral-tree',
  inspection, neutralExpected);

const handoff = expressionHandoff(inspection, '13 plus 29');
const sealedExpected = formatSop(parseSop(handoff).filter(wire =>
  ['ground.expression_verified', 'ground.expression_token_proof', 'ground.expression_node_proof'].includes(wire.type)));
example('expression_validation', 'arithmetic-neutral-ir', 'seals-exact-ordered-operator-and-operands',
  parsed, sealedExpected);

example('expression_validation', 'arithmetic-neutral-ir', 'matching-ids-do-not-license-a-different-operand',
  formatSop(parseSop(parsed).map(wire => ['query.token.2', 'query.node.1'].includes(wire.id)
    ? { ...wire, attrs: { ...wire.attrs, literal: ['"22"'] } } : wire)), '');

const customLexeme = parseSop('@fixture.join expr.lexeme surface="join" operator=$expr.operator.plus')[0];
const customGrammar = expressionPolicy.find(wire => wire.type === 'expr.grammar');
const customDefault = { ...customGrammar, attrs: { ...customGrammar.attrs,
  lexeme: [...customGrammar.attrs.lexeme, '$fixture.join'] } };
const customPolicy = expressionPolicy.map(wire => wire.id === customGrammar.id ? customDefault : wire).concat(customLexeme);
const customRequest = wires(question, turn('What is 13 join 29?'));
const customNeutral = expressionHandoff(customRequest, '13 join 29', false, customPolicy);
const customSetup = formatSop([customDefault, customLexeme]);
const customOutput = formatSop(parseSop(customNeutral).filter(wire => wire.type.startsWith('expr.')).map(wire => {
  const { query, ...attrs } = wire.attrs;
  return { ...wire, attrs };
}));
example('expression_analysis', 'arithmetic-neutral-ir', 'an-unfamiliar-operator-alias-only-needs-a-grammar-declaration',
  wires(customRequest, customSetup), customOutput);
cases.at(-1).withoutDefaults = [customGrammar.id];

example('expression_validation', 'arithmetic-neutral-ir', 'without-an-operator-map-the-neutral-tree-cannot-authorize-a-plan',
  wires(customNeutral, customSetup), '');
cases.at(-1).withoutDefaults = [customGrammar.id, 'expression.map.plus'];

const symbolLexeme = parseSop('@fixture.symbol_join expr.lexeme surface="@ join2" operator=$expr.operator.plus')[0];
const symbolGrammar = { ...customGrammar, attrs: { ...customGrammar.attrs,
  lexeme: [...customGrammar.attrs.lexeme, '$fixture.symbol_join'] } };
const symbolPolicy = expressionPolicy.map(wire => wire.id === customGrammar.id ? symbolGrammar : wire).concat(symbolLexeme);
const symbolRequest = wires(question, turn('What is 13@join2 29?'));
const symbolNeutral = expressionHandoff(symbolRequest, '13@join2 29', false, symbolPolicy);
const symbolSealed = expressionHandoff(symbolRequest, '13@join2 29', true, symbolPolicy);
const symbolExpected = formatSop(parseSop(symbolSealed).filter(wire =>
  ['ground.expression_verified', 'ground.expression_token_proof', 'ground.expression_node_proof'].includes(wire.type)));
example('expression_validation', 'arithmetic-neutral-ir', 'a-declared-symbol-and-identifier-alias-can-be-adjacent',
  wires(symbolNeutral, formatSop([symbolGrammar, symbolLexeme])), symbolExpected);
cases.at(-1).withoutDefaults = [customGrammar.id];
