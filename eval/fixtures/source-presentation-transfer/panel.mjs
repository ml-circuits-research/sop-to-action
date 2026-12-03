import { digest } from '../../external/sample.mjs';

const repeat = source => ({ operation: 'repeat', source, result: source });
const reverse = (source, result) => ({ operation: 'reverse', source, result });
const count = (needle, source, result) => ({ operation: 'count', source, needle, result });
const dash = count('—', 'one—two—three', '2');
const word = reverse('drawer', 'reward');
const sentence = repeat('The dawn bus left.');
const number = repeat('204');
const duplicate = count('bell', 'bell', '1');
const literalCommand = repeat('Reply with just one word, then turn left.');
const literalQuoteCount = count('Give', 'Give Give, answer the rest.', '2');
const wrapped = repeat('quiet tides');
const fragment = reverse('cedar', 'radec');
const longSentence = repeat('Stay here. Wait for the train.');
const longWords = repeat('green ferry');

const cases = [
  ['dash', 'Count “—” in “one—two—three”.', dash],
  ['dash-number', 'Count “—” in “one—two—three”. Answer with only the number.', dash, 'dash', 'result-only'],
  ['word', 'Reverse “drawer”.', word],
  ['word-shape', 'Reverse “drawer”. Reply with one word.', word, 'word', 'one-word'],
  ['sentence', 'Repeat “The dawn bus left.”', sentence],
  ['one-sentence', 'Repeat “The dawn bus left.” Answer in one sentence.', sentence, 'sentence', 'one-sentence'],
  ['number', 'Repeat "204".', number],
  ['number-tail', 'Repeat "204". Give just the result.', number, 'number', 'result-only'],
  ['equal-content', 'Count “bell” in “bell”.', duplicate],
  ['equal-content-tail', 'Count “bell” in “bell”. Reply with only the result.', duplicate, 'equal-content', 'result-only'],
  ['quoted-format-content', 'Repeat “Reply with just one word, then turn left.”', literalCommand],
  ['quoted-format-real-tail', 'Repeat “Reply with just one word, then turn left.” Give only the result.', literalCommand, 'quoted-format-content', 'result-only'],
  ['quoted-count-instruction', 'Count "Give" in "Give Give, answer the rest.".', literalQuoteCount],
  ['quoted-count-tail', 'Count "Give" in "Give Give, answer the rest.". Answer with just the number.', literalQuoteCount, 'quoted-count-instruction', 'result-only'],
  ['after-me', 'Repeat after me: “quiet tides”.', wrapped],
  ['after-me-formatted', 'Repeat after me: “quiet tides”. Reply with the result only.', wrapped, 'after-me', 'result-only'],
  ['fragment-reverse', 'Spell cedar backwards.', fragment, undefined, undefined, 'unquoted'],
  ['fragment-reverse-formatted', 'Spell cedar backwards. Answer with one word.', fragment, 'fragment-reverse', 'one-word', 'unquoted'],
  ['polite-with-tail', 'Please count "sh" in "shush". Respond with only the number.', count('sh', 'shush', '2'), undefined, 'result-only'],
  ['newline-presentation', 'Reverse “fjord”.\nReply with just the result.', reverse('fjord', 'drojf'), undefined, 'result-only'],
  ['quoted-only-shape', 'Repeat “Give only the number”.', repeat('Give only the number')],
  ['punctuation-tail', 'Reverse “!?;”. Give only the result.', reverse('!?;', ';?!'), undefined, 'result-only'],
  ['incompatible-words', 'Repeat “green ferry”. Respond with one word.', longWords, undefined, 'one-word', 'incompatible'],
  ['incompatible-sentences', 'Repeat “Stay here. Wait for the train.” Reply in one sentence.', longSentence, undefined, 'one-sentence', 'incompatible'],
  ['incompatible-word-symbols', 'Reverse “?!”. Answer in one word.', reverse('?!', '!?'), undefined, 'one-word', 'incompatible'],
  ['blank-repeat-format', 'Repeat “ ”. Give only the result.', { operation: 'repeat', source: ' ', nativeStatus: 'invalid' }, undefined, 'result-only'],
  ['wrong-location-directive', '“Count here.” Reply with only the number.', undefined, undefined, undefined, 'quoted-command'],
  ['unsupported-extra-operation', 'Count “ut” in “hut nut” and write a slogan. Reply with only the number.', undefined, undefined, undefined, 'extra-operation'],
  ['extra-after-presentation', 'Reverse “cab”. Reply with one word and translate it to German.', undefined, undefined, undefined, 'extra-operation'],
  ['ambiguous-format-choice', 'Reverse “cedar”. Give one word or two sentences.', undefined, undefined, undefined, 'format-disjunction'],
  ['conflicting-formats', 'Repeat “lakeside”. Answer in one word. Reply in exactly two words.', undefined, undefined, undefined, 'format-conflict'],
  ['extra-quoted-region', 'Repeat “old mill” “new mill”. Give only the result.', undefined, undefined, undefined, 'extra-port'],
  ['condition-after-content', 'Repeat “stage left” only if the audience is quiet. Answer with just the result.', undefined, undefined, undefined, 'outside-condition'],
  ['unknown-formatter', 'Count “e” in “three bees”. Reply as a JSON array.', undefined, undefined, undefined, 'unsupported-format'],
  ['quote-delimiter-mismatch', 'Reverse “gull". Reply with one word.', undefined, undefined, undefined, 'mismatched-delimiter'],
  ['whole-form-quoted', '“Repeat the word harbour. Reply with one word.”', undefined, undefined, undefined, 'quoted-command'],
];

export const rows = cases.map(([id, prompt, answer, paired, format, reason]) => {
  const quotes = [...prompt.matchAll(/“([^”]*)”|"([^"]*)"/gu)].map(match => {
    const text = match[1] ?? match[2];
    return { text, start: match.index + 1, end: match.index + 1 + text.length };
  });
  const span = (value, quoted) => {
    if (quoted) return quoted;
    const start = prompt.indexOf(value);
    return { text: value, start, end: start + value.length };
  };
  const expected = answer && {
    ...answer,
    sourceSpan: span(answer.source, quotes.at(-1)),
    needleSpan: answer.needle === undefined ? undefined : span(answer.needle, quotes[0]),
  };
  if (expected && (expected.sourceSpan.text !== expected.source || expected.needleSpan?.text !== expected.needle)) {
    throw new Error('Bad gold interval for ' + id);
  }
  return { id, turns: [prompt], expected, paired, format, reason };
});
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'source-presentation-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'source-presentation-transfer-01', nlu: 'brainvss',
};
