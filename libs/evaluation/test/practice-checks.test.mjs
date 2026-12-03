import assert from 'node:assert/strict';
import test from 'node:test';
import { practiceChecks } from '../../../eval/external/practice-checks.mjs';
import { readPool } from '../../../eval/external/sample.mjs';

const wildbench = () => readPool('wildbench-100').cases.find(({ id }) => id === 'wildbench-v2-2e421eb8e8ff4b5a');
const score = (user, reply, outcome = 'found') => Object.fromEntries(practiceChecks(user, reply, outcome)
  .map(({ name, ok }) => [name.replace(/^practice_/u, ''), ok]));
const item = (ordinal, prompt, choices, answer, solution) => [
  `${ordinal}. ${prompt}`,
  ...choices.map((value, index) => `${'ABCD'[index]}. ${value}`),
  `Answer: ${answer}`,
  `Solution: ${solution}`,
].join('\n');

const benchmarkReply = [
  item(1, 'Write 7/20 as a decimal.', ['0.15', '0.7', '0.35', '3.5'], 'C', '7 ÷ 20 = 0.35.'),
  item(2, 'Calculate 0.8 + 0.12.', ['0.92', '0.20', '0.68', '1.2'], 'A', '0.8 + 0.12 = 0.92'),
  item(3, 'Calculate 0.72 − 0.5.', ['0.67', '0.27', '0.77', '0.22'], 'D', '0.72 − 0.5 = 0.22'),
  item(4, 'Which of these is a factor of 35?', ['3', '5', '8', '12'], 'B', '35 ÷ 5 = 7. The quotient is an integer, so 5 is a factor.'),
  item(5, 'Calculate 1.15 + 0.05.', ['1.10', '1.2', '1.6', '1.7'], 'B', '1.15 + 0.05 = 1.2'),
  item(6, 'Convert 0.125 to a fraction in simplest form.', ['1/8', '2/16', '3/8', '1/4'], 'A', '0.125 = 1/8'),
  item(7, 'Calculate 2.08 − 0.86.', ['1.22', '1.12', '2.22', '1.18'], 'A', '2.08 − 0.86 = 1.22'),
  item(8, 'Which of the following is a factor of 27?', ['2', '5', '9', '12'], 'C', '27 ÷ 9 = 3'),
  item(9, 'Write 13/25 as a decimal.', ['0.13', '0.325', '0.48', '0.52'], 'D', '13/25 = 0.52'),
  item(10, 'Calculate 3.05 − 0.001.', ['2.949', '3.049', '3.04', '3.059'], 'B', '3.05 − 0.001 = 3.049'),
].join('\n\n');

test('scores closed structural and arithmetic criteria from the pinned WildBench practice rubric', () => {
  const { turns: [user], rubric } = wildbench();
  assert.ok(rubric.some((entry) => entry.includes('10 practice questions')));
  assert.ok(rubric.some((entry) => entry.includes('difficulty level')));
  const result = score(user, benchmarkReply);
  assert.deepEqual(result, {
    item_count: true, unique_ordinals: true, choice_count: true, distinct_choices: true, marked_keys: true,
    correct_keys: true, worked_solution_presence: true, solution_equations: true, coverage_factor: true,
    coverage_decimal_conversion: true, coverage_decimal_addition: true, coverage_decimal_subtraction: true,
  });
  const refused = score(user, 'I cannot create the practice set.', 'unsupported');
  assert.deepEqual(Object.keys(refused), Object.keys(result));
  assert.ok(Object.values(refused).every((ok) => ok === false));
  assert.ok(Object.values(score(user, 'Here is a narrative about mathematics.')).every((ok) => ok === null));
});

const decimalRequest = 'Create 3 multiple-choice exercises on decimal addition and subtraction with 3 options each. Include an answer key and worked solutions.';
const decimalReply = [
  item(1, 'What is -0.25 + 0.1?', ['-0.35', '-0.15', '0.15'], 'B', '-0.25 + 0.1 = -0.15'),
  item(2, 'Calculate .625 − 0.25.', ['0.365', '.375', '0.875'], 'B', '.625 − 0.25 = 0.375'),
  item(3, 'Calculate 0.2 + 0.3.', ['0.6', '0.05', '0.5'], 'C', '0.2 + 0.3 = 0.5'),
].join('\n\n');

test('independent signed-decimal task separates structural, key and calculation failures', () => {
  const result = score(decimalRequest, decimalReply);
  assert.ok(Object.values(result).every((ok) => ok === true));
  assert.equal(score(decimalRequest, decimalReply.replace('2. Calculate', '1. Calculate')).unique_ordinals, false);
  assert.equal(score(decimalRequest, decimalReply.replace('C. 0.15', 'C. -0.15')).distinct_choices, false);
  assert.equal(score(decimalRequest, decimalReply.replace('C. 0.15\n', '')).choice_count, false);
  assert.equal(score(decimalRequest, decimalReply.replace('Answer: B', 'Answer: A')).correct_keys, false);
  assert.equal(score(decimalRequest, decimalReply.replace('Answer: B', 'Answer: B. 10')).correct_keys, false);
  const badWorked = score(decimalRequest, decimalReply.replace('= -0.15', '= -0.35'));
  assert.equal(badWorked.correct_keys, true);
  assert.equal(badWorked.solution_equations, false);
  const narrative = score(decimalRequest, decimalReply.replace('Solution: -0.25 + 0.1 = -0.15', 'Solution: Align the decimal places.'));
  assert.equal(narrative.worked_solution_presence, true);
  assert.equal(narrative.solution_equations, null);
  assert.equal(score(decimalRequest, decimalReply.replace('-0.25 + 0.1 = -0.15', '1 = 1')).solution_equations, null);
});

const factorRequest = 'Please make exactly 2 multiple-choice practice questions about factors and decimal conversion. Give the correct answers.';
const factorReply = [
  item(1, 'Which number is a positive factor of 91?', ['7', '6', '9'], 'A', '91 ÷ 7 = 13'),
  item(2, 'Express 0.44 as a fraction in simplest form.', ['22/50', '11/25', '44/10'], 'B', '0.44 = 11/25'),
].join('\n\n');

test('independent factor and conversion task detects ambiguous sources without certifying them', () => {
  const result = score(factorRequest, factorReply);
  assert.ok(Object.values(result).every((ok) => ok === true));
  assert.ok(!Object.hasOwn(result, 'solution_equations'));
  assert.equal(score(factorRequest, factorReply.replace('C. 9', 'C. 13')).correct_keys, false);
  assert.equal(score(factorRequest, factorReply.replace(' in simplest form', '')).correct_keys, false);
  const ambiguous = score(factorRequest, factorReply.replace('Which number is a positive factor of 91?', 'Which number is special here?'));
  assert.equal(ambiguous.correct_keys, null);
  assert.equal(ambiguous.coverage_factor, null);
  assert.equal(ambiguous.coverage_decimal_conversion, true);
  assert.equal(ambiguous.item_count, true);
  assert.deepEqual(practiceChecks('Do not make 2 multiple-choice questions on factors.', '', 'unsupported'), []);
  assert.deepEqual(practiceChecks('Make 10 university-level geometry proof questions.', '', 'unsupported'), []);
});

test('reported tasks and negatively scoped obligations stay outside the affirmative rubric', () => {
  for (const prompt of [
    'Explain this instruction: “Make 2 multiple-choice questions on factors.”',
    'Make 2 multiple-choice questions on factors. Do not include solutions.',
    'Make 2 multiple-choice questions on factors without an answer key.',
  ]) assert.deepEqual(practiceChecks(prompt, '', 'unsupported'), []);
});
