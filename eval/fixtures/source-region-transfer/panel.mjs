import { digest } from '../../external/sample.mjs';

const repeat = source => ({ operation: 'repeat', source, result: source });
const reverse = (source, result) => ({ operation: 'reverse', source, result });
const count = (needle, source, result) => ({ operation: 'count', source, needle, result });
const invalid = (operation, source, needle) => ({ operation, source, needle, nativeStatus: 'invalid' });
const countPunctuation = count('?', 'Who? Me? No!', '2');
const repeatLiteral = repeat('Reply: turn left, then Count 4.');
const reverseLiteral = reverse('Café 9!', '!9 éfaC');
const countWhitespace = count(' ', 'an  ox ', '3');

const cases = [
  ['count-punctuation', 'Count “?” in “Who? Me? No!”.', countPunctuation],
  ['count-punctuation-result', 'Count “?” in “Who? Me? No!”. Reply with only the result.', countPunctuation, 'count-punctuation'],
  ['repeat-control-words', 'Repeat “Reply: turn left, then Count 4.”', repeatLiteral],
  ['repeat-control-result', 'Repeat “Reply: turn left, then Count 4.” Give only the result.', repeatLiteral, 'repeat-control-words'],
  ['reverse-accent', 'Reverse “Café 9!”.', reverseLiteral],
  ['reverse-accent-result', 'Reverse “Café 9!”. Answer with only the result.', reverseLiteral, 'reverse-accent'],
  ['count-space-needle', 'Count " " in "an  ox ".', countWhitespace],
  ['count-space-result', 'Count " " in "an  ox ". Answer with just the number.', countWhitespace, 'count-space-needle'],
  ['count-wrapper', 'Count occurrences of "rail" in "rail and rail or rail".', count('rail', 'rail and rail or rail', '3')],
  ['count-polite', 'Please count “a,b” in “a,b; a,b? A,b”.', count('a,b', 'a,b; a,b? A,b', '2')],
  ['count-command-needle', 'Count “Reply” in “Reply with Reply only, not reply”.', count('Reply', 'Reply with Reply only, not reply', '2')],
  ['count-same-port-content', 'Count “ring” in “ring”.', count('ring', 'ring', '1')],
  ['repeat-linked', 'Repeat "oranges and pears, or cardamom".', repeat('oranges and pears, or cardamom')],
  ['repeat-after-me', 'Repeat after me: “Stop here; wait, then continue.”', repeat('Stop here; wait, then continue.')],
  ['repeat-punct-only', 'Repeat: “?!...”', repeat('?!...')],
  ['repeat-quote-interior-space', 'Please repeat “  North gate, now.  ”.', repeat('  North gate, now.  ')],
  ['reverse-wrapper', 'Reverse the text: “Count then Reply”.', reverse('Count then Reply', 'ylpeR neht tnuoC')],
  ['reverse-emoji', 'Reverse “A 👩‍🔬!”', reverse('A 👩‍🔬!', '!👩‍🔬 A')],
  ['reverse-punct-only', 'Reverse “;:!?”', reverse(';:!?', '?!:;')],
  ['blank-repeat', 'Repeat “”.', invalid('repeat', '')],
  ['blank-reverse', 'Reverse “   ”.', invalid('reverse', '   ')],
  ['blank-count-source', 'Count "red" in "".', invalid('count', '', 'red')],
  ['blank-count-needle', 'Count “” in “river reed”.', invalid('count', 'river reed', '')],
  ['outer-extra-task', 'Repeat “Turn left, then Count 4” and list four rivers.', undefined, undefined, 'outside-operation'],
  ['outer-conditional', 'Reverse “Café 9!” only if it contains a number.', undefined, undefined, 'outside-condition'],
  ['unknown-format', 'Count “?” in “Who? Me? No!”. Put the answer in a JSON object.', undefined, undefined, 'unknown-presentation'],
  ['whole-quoted-command', '“Count ducks in the pond.”', undefined, undefined, 'quoted-command'],
  ['mismatched', 'Repeat “west harbour".', undefined, undefined, 'mismatched-quotes'],
  ['nested', 'Repeat “Count "red" in "red red"”.', undefined, undefined, 'nested-marks'],
  ['extra-port', 'Count “rail” in “rail and rail” in “rail”.', undefined, undefined, 'extra-marker'],
  ['alternative-operation', 'Reverse or repeat “Stop here”.', undefined, undefined, 'competing-action'],
  ['envelope', 'Summarize the text below.\n\nThe exhibit says: Repeat “Café 9!” for the next recording.', undefined, undefined, 'supplied-envelope'],
];

function quoteSpans(prompt) {
  return [...prompt.matchAll(/“([^”]*)”|"([^"]*)"/gu)].map(match => {
    const text = match[1] ?? match[2];
    return { text, start: match.index + 1, end: match.index + 1 + text.length };
  });
}

export const rows = cases.map(([id, prompt, answer, paired, reason]) => {
  const quotes = quoteSpans(prompt);
  const expected = answer && {
    ...answer,
    sourceSpan: quotes.at(-1),
    needleSpan: answer.needle === undefined ? undefined : quotes[0],
  };
  if (expected && (expected.sourceSpan?.text !== expected.source
    || expected.needleSpan?.text !== expected.needle)) throw new Error(id + ' has a mismatched gold interval');
  return { id, turns: [prompt], expected, paired, reason, format: Boolean(paired) };
});
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'source-region-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'source-region-transfer-01', nlu: 'brainvss',
};
