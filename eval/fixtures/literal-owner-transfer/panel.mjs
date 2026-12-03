import { digest } from '../../external/sample.mjs';

const count = (needle, source, result) => ({ operation: 'count', source, needle, result });
const repeat = source => ({ operation: 'repeat', source, result: source });
const reverse = (source, result) => ({ operation: 'reverse', source, result });
const countInternal = count('after', 'after lunch and after dinner', '2');
const countShort = count('OR', 'OR OR OR', '3');
const repeatCommand = repeat('Close the window, then ring twice.');
const reverseText = reverse('room 2', '2 moor');

const cases = [
  ['count-time', 'Count “after” in “after lunch and after dinner”.', countInternal],
  ['count-time-format', 'Count “after” in “after lunch and after dinner”. Reply with only the result.', countInternal, 'count-time'],
  ['count-coordination', 'Count "OR" in "OR OR OR".', countShort],
  ['count-coordination-format', 'Count "OR" in "OR OR OR". Answer with just the number.', countShort, 'count-coordination'],
  ['count-delimiter-data', 'Count “in” in “in and in; then stop”.', count('in', 'in and in; then stop', '2')],
  ['count-question-data', 'Count “?” in “Ready? Set? Go!”.', count('?', 'Ready? Set? Go!', '2')],
  ['count-task-data', 'Count “repeat” in “repeat that and reverse this, then repeat”.', count('repeat', 'repeat that and reverse this, then repeat', '2')],
  ['count-wordlike-data', 'Count “not” in “not now; do not wait”.', count('not', 'not now; do not wait', '2')],
  ['count-linked-words', 'Count "red" in "red boat and blue boat near the red shed".', count('red', 'red boat and blue boat near the red shed', '2')],
  ['count-zero-punctuation', 'Count “;” in “no commas, only periods.”', count(';', 'no commas, only periods.', '0')],
  ['repeat-command', 'Repeat: “Close the window, then ring twice.”', repeatCommand],
  ['repeat-command-format', 'Repeat: “Close the window, then ring twice.” Give only the result.', repeatCommand, 'repeat-command'],
  ['reverse-room', 'Reverse “room 2”.', reverseText],
  ['reverse-room-format', 'Reverse “room 2”. Reply with the result only.', reverseText, 'reverse-room'],
  ['repeat-conjunction', 'Repeat "bread and butter or jam".', repeat('bread and butter or jam')],
  ['repeat-negation', 'Repeat “Do not tap the glass”.', repeat('Do not tap the glass')],
  ['repeat-format-data', 'Repeat “Answer in exactly one word”.', repeat('Answer in exactly one word')],
  ['repeat-whitespace', 'Repeat: “ Gate  A, now! ”', repeat(' Gate  A, now! ')],
  ['reverse-action-data', 'Reverse "do not go".', reverse('do not go', 'og ton od')],
  ['reverse-unicode', 'Reverse “café ☕!”.', reverse('café ☕!', '!☕ éfac')],
  ['outside-translation', 'Count “after” in “after lunch and after dinner” and translate the sentence into Italian.', undefined, undefined, 'extra-action'],
  ['outside-word-limit', 'Repeat: “Close the window, then ring twice.” Use only one word.', undefined, undefined, 'incompatible-format'],
  ['outside-negation', 'Do not repeat “Tap the glass”.', undefined, undefined, 'outer-negation'],
  ['outside-coordination', 'Reverse “room 2” or repeat “room 2”.', undefined, undefined, 'disjunction'],
  ['whole-command-quoted', '“Reverse room 2.”', undefined, undefined, 'quoted-command'],
  ['mismatched-quotes', 'Repeat “Gate A".', undefined, undefined, 'unbalanced-delimiters'],
  ['double-count-source', 'Count “in” in “in and in” and in “not now”.', undefined, undefined, 'extra-source'],
  ['missing-count-source', 'Count “in” and “in and in”.', undefined, undefined, 'unassigned-roles'],
  ['outside-count-word', 'Count “red” in “red red” only after repeating “hello”.', undefined, undefined, 'outer-condition'],
  ['outside-format-then-action', 'Repeat “Answer in one word”. Give only the result and then draw a map.', undefined, undefined, 'extra-action'],
];

function occurrences(prompt, text) {
  return [...prompt.matchAll(/“([^”]*)”|"([^"]*)"/gu)].flatMap(match => {
    const payload = match[1] ?? match[2];
    return payload === text ? [{ start: match.index + 1, end: match.index + 1 + payload.length }] : [];
  });
}

export const rows = cases.map(([id, prompt, answer, paired, reason]) => {
  const expected = answer && {
    ...answer,
    sourceSpans: occurrences(prompt, answer.source),
    needleSpans: answer.needle === undefined ? undefined : occurrences(prompt, answer.needle),
  };
  return { id, turns: [prompt], expected, paired, reason, format: Boolean(paired) };
});
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'literal-owner-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'literal-owner-transfer-01', nlu: 'brainvss',
};
