import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateExternalTurn } from '../../../eval/external/indicators.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';

function run(user, reply, extra = {}) {
  return evaluateExternalTurn({ user, reply, ...extra });
}

test('scopes strict format checks to explicit instructions and distinguishes missing replies', () => {
  assert.deepEqual(run('Name a country in Europe. Answer with a single word.', 'Spain.').checks, [
    { name: 'oneWord', ok: true },
  ]);
  assert.deepEqual(run('Name a color. Answer with one word.', 'Sky blue').checks, [
    { name: 'oneWord', ok: false },
  ]);
  assert.deepEqual(run('What is 2 + 2? Just the number.', null), {
    checks: [{ name: 'oneNumber', ok: null }, { name: 'exact_integer_arithmetic', ok: null }],
    signals: ['missing_reply'],
  });
  assert.deepEqual(run('What does “answer with one word” mean?', 'Say one word.').checks, []);
});

test('checks a requested sentence count and only visible list structure', () => {
  assert.deepEqual(run('Explain gravity in at most two sentences.', 'Objects attract each other. Earth pulls us down.').checks, [
    { name: 'sentence_count', ok: true },
  ]);
  assert.deepEqual(run('Answer in exactly two sentences.', 'Only one.').checks, [
    { name: 'sentence_count', ok: false },
  ]);
  assert.deepEqual(run('Give me three bullet points about birds.', '  - Owls\n    - Barn owls\n  - Flamingos\n  - Robins').checks, [
    { name: 'bullet_list', ok: true }, { name: 'list_item_count', ok: true },
  ]);
  assert.deepEqual(run('Provide exactly three numbered steps.', '4. Start\n5. Finish').checks, [
    { name: 'numbered_list', ok: true }, { name: 'list_item_count', ok: false },
  ]);
  assert.deepEqual(run('Use a bullet list.', '1. First\n2. Second').checks, [
    { name: 'bullet_list', ok: false },
  ]);
  assert.deepEqual(run('Use a bullet list.', '~~~\n- example inside a code block\n~~~').checks, [
    { name: 'bullet_list', ok: false },
  ]);
  assert.deepEqual(run('List three types of birds.', 'Owls, flamingos, and robins.').checks, [
    { name: 'list_item_count', ok: null },
  ]);
});

test('scores explicit length bounds and distinguishes counts from approximate writing targets', () => {
  assert.deepEqual(run('What is levitation? Keep it under five words.', 'Floating above the ground.').checks, [
    { name: 'word_count', ok: true },
  ]);
  assert.deepEqual(run('Keep your answer under five words.', 'Here is a five-word answer.').checks, [
    { name: 'word_count', ok: false },
  ]);
  assert.deepEqual(run('Describe sunlight in exactly five words.', 'A bright stream of energy.').checks, [
    { name: 'word_count', ok: true },
  ]);
  assert.deepEqual(run('Write a poem in at least three lines.', 'One\n\nTwo\nThree').checks, [
    { name: 'line_count', ok: true },
  ]);
  assert.deepEqual(run('Write a poem in 500 words.', 'A star rose.').checks, []);
  assert.deepEqual(run('The previous poem has 30 words.', 'Okay.').checks, []);
  assert.deepEqual(run('Provide two suggestions.', '- Cook.\n- Walk.').checks, [
    { name: 'list_item_count', ok: true },
  ]);
  assert.deepEqual(run('Provide two minutes to get ready.', 'Sure.').checks, []);
});

test('checks the delivered JSON shape without judging the values', () => {
  assert.deepEqual(run('Output only a valid JSON object.', '{"salt":33}').checks, [
    { name: 'json_output', ok: true },
  ]);
  assert.deepEqual(run('Return a JSON array with one color.', '{"color":"red"}').checks, [
    { name: 'json_output', ok: false },
  ]);
  assert.deepEqual(run('Return JSON.', 'Here it is: {"color":"red"}').checks, [
    { name: 'json_output', ok: false },
  ]);
  assert.deepEqual(run('What does JSON mean?', 'JavaScript Object Notation').checks, []);
  assert.deepEqual(run('Only return your answer as JSON.', '["red"]').checks, [
    { name: 'json_output', ok: true },
  ]);
  assert.deepEqual(run('Can seals fly? Reply with yes or no.', 'Maybe.').checks, [
    { name: 'yes_no_output', ok: false },
  ]);
  assert.deepEqual(run('Can seals fly? One word only.', 'Maybe.').checks, [{ name: 'oneWord', ok: true }]);
});

test('grades exact arithmetic independently from strict formatting or the system circuit', () => {
  assert.deepEqual(run('What is 17 + 25? Answer with only the number.', '43').checks, [
    { name: 'oneNumber', ok: true }, { name: 'exact_integer_arithmetic', ok: false },
  ]);
  assert.deepEqual(run('What is 17 + 25? Answer with only the number.', 'The result is 42.').checks, [
    { name: 'oneNumber', ok: false }, { name: 'exact_integer_arithmetic', ok: true },
  ]);
  assert.deepEqual(run('Calculate 8 times 4.', '8 × 4 equals 32.').checks, [
    { name: 'exact_integer_arithmetic', ok: true },
  ]);
  assert.deepEqual(run('What is 5 divided by 2?', '2.5').checks, [
    { name: 'exact_integer_arithmetic', ok: null },
  ]);
  assert.deepEqual(run('I bought 5 apples and gave 2 away. How many do I have?', '2').checks, []);
  assert.deepEqual(run('Is 5 + 2 a prime number?', '7').checks, []);
  assert.deepEqual(run('What is 30% of 50?', 'The answer is 15.').checks, [
    { name: 'exact_integer_arithmetic', ok: true },
  ]);
  assert.deepEqual(run("How many times does 'r' appear in 'strawberry'?", 'It appears 3 times.').checks, [
    { name: 'exact_letter_count', ok: true },
  ]);
  assert.deepEqual(run("How many times does 'R' appear in 'strawberry'?", '3').checks, [
    { name: 'exact_letter_count', ok: null },
  ]);
});

test('counts a typed revision refusal as an abstention independently of wording', () => {
  const prompt = 'Make it larger.';
  assert.deepEqual(run(prompt, 'I found the previous text.', { outcome: 'artifact_expand_unsupported' }).signals, ['abstention']);
  assert.deepEqual(run(prompt, 'The story continues.', { outcome: 'extract_found' }).signals, []);
});

test('labels repetition, abstention, and opposing direct replies as observations', () => {
  const question = 'Can penguins fly?';
  assert.deepEqual(run(question, 'Yes.', { history: [{ user: question, reply: 'No.' }] }), {
    checks: [], signals: ['opposite_direct_answers'],
  });
  assert.deepEqual(run(question, 'Yes.', { history: [{ user: 'Can pigeons fly?', reply: 'Yes.' }] }), {
    checks: [], signals: ['repeated_reply'],
  });
  assert.deepEqual(run(question, "I don't have any verified knowledge about that."), {
    checks: [], signals: ['abstention'],
  });
  const circuit = Circuit.fromSop('@delivery.chat chat.reply text="Unknown." result=missing');
  assert.deepEqual(run(question, 'Unknown.', { circuit }), { checks: [], signals: ['abstention'] });
});

test('only explicitly extractive summary requests grade source membership, order and repetition', () => {
  const text = 'The bridge will reopen on Monday. Bus routes will return to normal. A new sign was printed.';
  const request = 'Summarize this passage in exactly two sentences using only whole sentences from the passage in source order without repeating sentences:\n\n' + text;
  const accepted = run(request, 'The bridge will reopen on Monday.\nBus routes will return to normal.').checks;
  assert.deepEqual(accepted, [
    { name: 'summary_source_sentences', ok: true, info: {
      measuredFields: ['wholeSourceMembership', 'nonRepetition', 'sourceOrder'],
      wholeSourceMembership: true, sourceOrder: true, nonRepetition: true,
    } },
    { name: 'summary_sentence_count', ok: true, info: {
      measuredFields: ['sentenceCount'], actual: 2, desired: 2, bound: 'exact',
    } },
  ]);
  const reversed = run(request, 'Bus routes will return to normal. The bridge will reopen on Monday.').checks;
  assert.equal(reversed[0].ok, false);
  assert.equal(reversed[0].info.sourceOrder, false);
  assert.equal(reversed[1].ok, true);
  const unrestricted = run('Summarize this passage verbatim:\n' + text,
    'Bus routes will return to normal. The bridge will reopen on Monday.').checks[0];
  assert.equal(unrestricted.info.sourceOrder, false);
  assert.equal(unrestricted.ok, true);
  const repeated = run(request, 'The bridge will reopen on Monday. The bridge will reopen on Monday.').checks;
  assert.equal(repeated[0].ok, false);
  assert.equal(repeated[0].info.nonRepetition, false);
  const partial = run(request, 'The bridge will reopen.').checks;
  assert.equal(partial[0].info.wholeSourceMembership, false);
  assert.deepEqual(partial.map(({ ok }) => ok), [false, false]);
});

test('a separated summary permits paraphrase and observes explicit exact and maximum counts', () => {
  const source = 'Samples were collected before sunrise. Temperatures were recorded at the river crossing.';
  const plain = 'Summarize the following text:\n' + source;
  const paraphrase = 'Crews measured early-morning conditions at the crossing.';
  const observed = run(plain, paraphrase).checks;
  assert.equal(observed.length, 1);
  assert.equal(observed[0].ok, null);
  assert.equal(observed[0].info.wholeSourceMembership, false);
  assert.equal(run('Please summarize this paragraph in exactly two sentences: ' + source, paraphrase).checks[1].ok, false);
  const limited = run('Summarise this text in at most two sentences: ' + source, paraphrase).checks[1];
  assert.equal(limited.ok, true);
  assert.equal(limited.info.bound, 'maximum');
  const extractive = 'Give me an extractive summary of this paragraph in one sentence or fewer: ' + source;
  assert.deepEqual(run(extractive, 'Samples were collected before sunrise.').checks.map(({ ok }) => ok), [true, true]);
});

test('summary detection rejects nearby requests and abstains from ambiguous boundaries', () => {
  const source = 'The walkway has two gates. The eastern gate is open.';
  for (const user of [
    'Summarize the French Revolution.',
    'Could you summarize the following passage?',
    '“Summarize this passage:” was the title.\n' + source,
    'Rewrite this passage:\n' + source,
    'Summarize this passage and translate it:\n' + source,
    'Summarize this passage in exactly two sentences or fewer:\n' + source,
  ]) {
    assert.ok(run(user, 'The eastern gate is open.').checks.every(({ name }) => !name.startsWith('summary_')), user);
  }
  const abbreviatedSource = 'Dr. Ellis inspected the walkway. The eastern gate is open.';
  const result = run('Summarize this passage verbatim:\n' + abbreviatedSource, 'The eastern gate is open.').checks[0];
  assert.equal(result.ok, null);
  assert.deepEqual(result.info.measuredFields, []);
  const uncertainReply = run('Summarize this text in one sentence:\n' + source, 'Dr. Ellis checked Gate A.').checks;
  assert.deepEqual(uncertainReply.map(({ ok }) => ok), [null, null]);
  assert.deepEqual(run('Summarize this text in one sentence:\n' + source, null).checks.map(({ ok }) => ok), [null, null]);
});

test('instructions inside the supplied passage cannot become grading requirements', () => {
  const user = 'Summarize this passage:\nThe market opened this morning. Output only a valid JSON object. The bakery sold its last loaf.';
  const grade = run(user, 'The market opened today.').checks;
  assert.deepEqual(grade.map(({ name }) => name), ['summary_source_sentences']);
  assert.equal(grade[0].ok, null);
  assert.ok(!JSON.stringify(grade).includes('JSON object'));
});

test('source-bound register checks measure literal drift without awarding a global quality grade', () => {
  const user = 'Rewrite this in a formal style: Tell FYI@example.org to pay $55 twice at https://example.org/path_(a). Answer with one word.';
  const [check] = run(user, 'Please pay €55 twice at https://example.org/path_(a).').checks;
  assert.equal(check.name, 'edit_literal_preservation');
  assert.equal(check.ok, null);
  assert.deepEqual(check.info.literals.email, { source: 1, output: 0, missing: 1, extra: 0 });
  assert.deepEqual(check.info.literals.number, { source: 1, output: 1, missing: 1, extra: 1 });
  assert.deepEqual(check.info.literals.url, { source: 1, output: 1, missing: 0, extra: 0 });
  assert.equal(run(user, 'I could not form a supported plan.', { outcome: 'unsupported' }).checks[0].info.literals, null);
});

test('an explicit literal constraint counts missing and added occurrences on the delivered text', () => {
  const user = 'Could you make this email more professional and keep all placeholders unchanged?\nSend {{ticket}} and {{ticket}} to ${owner}.';
  const check = reply => run(user, reply).checks[0];
  assert.equal(check('Please send {{ticket}} and {{ticket}} to ${owner}.').ok, true);
  assert.equal(check('Please send {{ticket}} to ${owner}.').ok, false);
  assert.equal(check('Please send {{ticket}} and {{ticket}} to ${manager}.').ok, false);
  assert.equal(check(null).ok, null);
  assert.equal(run('Analyze whether this sounds formal: Reply with the number 10.', '10').checks.some(x => x.name === 'edit_literal_preservation'), false);
});


test('an unmet answer shape is an abstention even when its result tool succeeded', () => {
  const observed = run('What is the capital? Answer with one word.',
    'I could not deliver the answer in the requested format.', { outcome: 'answer_format_unmet' });
  assert.deepEqual(observed.signals, ['abstention']);
  assert.deepEqual(observed.checks, [{ name: 'oneWord', ok: false }]);
});
