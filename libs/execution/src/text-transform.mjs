import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrValues } from '../../kernel/src/sop.mjs';

const MAX_SOURCE_LENGTH = 4096;
const MAX_ARGUMENT_LENGTH = 256;
const MAX_RESULT_LENGTH = 16384;
const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
const words = new Intl.Segmenter('en', { granularity: 'word' });

function countOccurrences(text, argument) {
  let count = 0;
  let offset = 0;
  // Count literal, case-sensitive, nonoverlapping occurrences.
  for (let index = text.indexOf(argument, offset); index !== -1; index = text.indexOf(argument, offset)) {
    count += 1;
    offset = index + argument.length;
  }
  return String(count);
}

function insertAfterWords(text, argument) {
  let result = '';
  for (const { segment, isWordLike } of words.segment(text)) {
    result += isWordLike ? segment + ' ' + argument : segment;
    if (result.length > MAX_RESULT_LENGTH) return undefined;
  }
  return result;
}

const modes = new Map([
  ['repeat', { needsArgument: false, execute: (text) => text }],
  ['reverse', { needsArgument: false, execute: (text) => Array.from(graphemes.segment(text), ({ segment }) => segment).reverse().join('') }],
  ['count', { needsArgument: true, execute: countOccurrences }],
  ['insert_after_word', { needsArgument: true, execute: insertAfterWords }],
]);

function transform(step) {
  const [mode, ...extraModes] = attrValues(step, 'mode');
  const [text, ...extraTexts] = attrValues(step, 'text');
  const arguments_ = attrValues(step, 'argument');
  const operation = modes.get(mode);
  if (!operation || extraModes.length || extraTexts.length || !text?.trim()
    || arguments_.length !== Number(operation.needsArgument) || (operation.needsArgument && !arguments_[0])) {
    return { status: 'invalid' };
  }
  const [argument] = arguments_;
  if (text.length > MAX_SOURCE_LENGTH || argument?.length > MAX_ARGUMENT_LENGTH) return { status: 'limit' };
  const value = operation.execute(text, argument);
  return value === undefined ? { status: 'limit' } : { status: 'found', value };
}

export function executeTextTransform([step], node) {
  return { add: [new Circuit().makeWire(node.id + '.result', 'tool.text_result', {
    step: step.id, ...transform(step),
  }, { step: 'ref', value: 'string' })] };
}
