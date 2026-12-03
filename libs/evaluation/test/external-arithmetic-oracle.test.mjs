import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { rescoreArithmetic } from '../../../eval/external/rescore-arithmetic.mjs';
import { runExternal, tally } from '../../../eval/external/run.mjs';
import { recognizeExactArithmetic, scoreExactArithmetic } from '../../../eval/external/arithmetic-oracle.mjs';

test('closed arithmetic uses exact rational values and preserves noncommutative order', () => {
  for (const [user, numerator, denominator, presentation = false] of [
    ['What is 30.7372 times 9.12625?', '561030743', '2000000'],
    ['Subtract 2.5 from -4.', '-13', '2'],
    ['Divide 45 by 6. Reply with only the result.', '15', '2', true],
    ['What is (9 − 12) / (6 × 2)?', '-1', '4'],
    ['What is 1 + 2 × (3 + 4)?', '15', '1'],
    ['What is 12.5% of 24? Just the number.', '3', '1', true],
    ['Compute −(4 / 7) + .5.', '-1', '14'],
  ]) {
    assert.deepEqual(recognizeExactArithmetic(user), {
      status: 'finite', value: { numerator, denominator }, presentation,
    });
  }
});

test('math-like requests with unresolved or unrelated scope remain unscored', () => {
  for (const prompt of [
    'What is Title 42? What happens if it expires?',
    'Solve this x^2 + 2x + 3 find x',
    'Calculate 4 ^ 9.',
    'Calculate 2e3 + 1.',
    'What is 8 over 2 plus 5?',
    'What is 2 + 15% of 32?',
    'What is 20% of (3 + 4)?',
    'What is 5 + 2? Reply with only the result and then write a poem.',
    'Divide 7 metres by 2.',
    'Divide 7 by 2 and round to the nearest whole number.',
    '2025-12-03',
    '617-1212',
    'What is −29?',
    'Add 1 to 2 or 3.',
  ]) {
    assert.equal(recognizeExactArithmetic(prompt), null, prompt);
  }
});

test('the displayed answer must be exact independently of its requested shape', () => {
  const user = 'Divide 1 by 3. Give only the result.';
  assert.equal(scoreExactArithmetic({ user, reply: '1/3', outcome: 'found' }).verdict, 'correct');
  assert.equal(scoreExactArithmetic({ user, reply: 'The answer is 2/6.', outcome: 'found' }).verdict, 'correct');
  assert.equal(scoreExactArithmetic({ user, reply: '0.333333333333333333333333', outcome: 'found' }).verdict, 'incorrect');
  assert.equal(scoreExactArithmetic({ user, reply: 'See details below.', outcome: 'found' }).verdict, 'unscorable_reply');
  assert.equal(scoreExactArithmetic({ user, reply: 'Unsupported.', outcome: 'unsupported' }).verdict, 'unsupported');
  assert.equal(scoreExactArithmetic({ user, reply: '5', outcome: 'found' }).verdict, 'incorrect');
  assert.equal(scoreExactArithmetic({ user: 'What’s 776 multiplied by 778?', reply: '603,728' }).verdict, 'correct');
  assert.equal(scoreExactArithmetic({ user: 'What is 776 multiplied by 778?', reply: '60,37,28' }).verdict, 'unscorable_reply');
  assert.equal(scoreExactArithmetic({ user: 'In one word, name a fruit.', reply: '7' }), null);
  const invalid = scoreExactArithmetic({
    user: 'What is 1 / 0?', reply: 'Division by zero is undefined.', outcome: 'division_by_zero',
  });
  assert.equal(invalid.verdict, 'expected_domain_error');
  assert.equal(scoreExactArithmetic({ user: 'What is 1 / 0?', reply: 'Infinity' }).verdict, 'unscorable_reply');
  assert.equal(scoreExactArithmetic({ user: 'What is 1 / 0?', reply: '42' }).verdict, 'incorrect');
});


test('offline rescoring retains all earlier check denominators and all eligible arithmetic verdicts', () => {
  const cases = [
    ['What is 2 + 9?', '11', 'found'],
    ['What is 11 / 3?', '3', 'found'],
    ['What is 1 + 0?', 'I cannot form a plan.', 'unsupported'],
    ['What is 3 + 5?', 'Here is an explanation.', 'found'],
    ['What is 1 + 7?', null, 'error'],
    ['What is 9 / 0?', 'Division by zero is undefined.', 'division_by_zero'],
    ['Explain a proverb.', 'Sample reply.', 'found'],
  ];
  const transcript = cases.map(([user, assistant, outcome], index) => ({
    n: index + 1, user, assistant, outcome, nlu: { status: 'ok', candidates: 1 },
    checks: [{ name: 'existing', ok: [true, false, null][index % 3] }],
    signals: [], errorIds: [],
  }));
  const results = [{ id: 'mini', transcript }];
  const { objectiveArithmetic: empty, ...oldSummary } = tally(results);
  assert.equal(empty.eligible, 0);
  const rescored = rescoreArithmetic({ results, summary: oldSummary, manifestDigest: 'frozen' });
  const { objectiveArithmetic, ...unchanged } = rescored.summary;
  assert.deepEqual(unchanged, oldSummary);
  assert.equal(rescored.manifestDigest, 'frozen');
  assert.deepEqual(objectiveArithmetic, {
    eligible: 6, finite: 5, domainError: 1,
    correct: 1, incorrect: 1, unsupported: 1, unscorableReply: 1, missingReply: 1, expectedDomainError: 1,
  });
  assert.deepEqual(tally(rescored.results).objectiveArithmetic, objectiveArithmetic);
  assert.deepEqual(rescoreArithmetic(rescored), rescored);
  assert.equal(rescored.results[0].transcript.at(-1).objectiveArithmetic, undefined);
});

test('the external runner attaches a distinct arithmetic receipt while preserving legacy arithmetic checks', async () => {
  const result = await runExternal({
    pool: 'fixed', percent: 100, sampleSeed: 'arithmetic-oracle-test',
    createSynthesizer: async () => ({
      nluEngine: 'test',
      createSession: () => ({
        turn: async user => ({
          reply: user === 'What is 20% of 50? Just the number.' ? '10' : 'Unsupported.',
          meta: { status: user === 'What is 20% of 50? Just the number.' ? 'found' : 'unsupported' },
        }),
      }),
      close() {},
    }),
  });
  const turns = result.results.flatMap(entry => entry.transcript);
  const observed = turns.find(turn => turn.user === 'What is 20% of 50? Just the number.');
  assert.equal(observed.objectiveArithmetic.verdict, 'correct');
  assert.deepEqual(observed.checks.find(check => check.name === 'exact_integer_arithmetic'),
    { name: 'exact_integer_arithmetic', ok: true });
  assert.ok(observed.checks.every(check => check.name !== 'objectiveArithmetic'));
  assert.equal(result.summary.objectiveArithmetic.correct, 1);
  assert.ok(result.summary.objectiveArithmetic.unsupported > 0);
  assert.deepEqual(rescoreArithmetic(result), result);
});


test('the standalone input-only audit reproduces the published manifest receipt', () => {
  const script = fileURLToPath(new URL('../../../eval/external/rescore-arithmetic.mjs', import.meta.url));
  const expected = readFileSync(new URL('../../../eval/external/data/arithmetic-eligibility.json', import.meta.url), 'utf8');
  const output = execFileSync(process.execPath, [script, '--audit-pools'], { encoding: 'utf8' });
  assert.equal(output, expected);
});
