import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateExternalTurn } from '../eval/external/indicators.mjs';
import { Circuit } from '../src/core/circuit.mjs';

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
  const circuit = Circuit.fromSop('@move1 discourse.move move=honest_unknown\n@reply1 chat.reply text="Unknown." moves=$move1');
  assert.deepEqual(run(question, 'Unknown.', { circuit }), { checks: [], signals: ['abstention'] });
});
