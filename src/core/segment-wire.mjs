import { Circuit } from './circuit.mjs';
import { attrFirst, attrValues } from './sop.mjs';

const isWord = (char) => Boolean(char && /[\p{L}\p{N}\p{M}]/u.exec(char));
const isSpace = (char) => Boolean(char && !char.trim());

function delimiterOffset(text, { delimiter, quotes, escape, requireSpace }) {
  let closing = '';
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (closing && escape && text.startsWith(escape, index)) {
      index += escape.length;
      continue;
    }
    const internalPunctuation = isWord(text[index - 1]) && isWord(text[index + 1]);
    if (closing) {
      if (text.startsWith(closing, index) && !internalPunctuation) {
        index += closing.length - 1;
        closing = '';
      }
      continue;
    }
    const opener = !internalPunctuation && [...quotes.keys()].find((value) => text.startsWith(value, index));
    if (opener) {
      closing = quotes.get(opener);
      index += opener.length - 1;
      continue;
    }
    if (text.startsWith(delimiter, index) && (!requireSpace || isSpace(text[index + delimiter.length]))) return index;
  }
  return -1;
}

export function segmentWire(inputs, node) {
  const raw = inputs.find((wire) => wire.type === 'wire.raw');
  const policy = inputs.find((wire) => wire.type === 'wire.boundary');
  const text = attrFirst(raw, 'text', '');
  const delimiter = attrFirst(policy, 'delimiter', '');
  const openings = attrValues(policy, 'quote_open');
  const closings = attrValues(policy, 'quote_close');
  if (!delimiter || openings.length !== closings.length || [...openings, ...closings].some((quote) => !quote)) {
    throw new Error(`Invalid lexical boundary policy ${policy?.id ?? ''}`);
  }
  const offset = delimiterOffset(text, {
    delimiter,
    quotes: new Map(openings.map((value, index) => [value, closings[index]])),
    escape: attrFirst(policy, 'escape', ''),
    requireSpace: attrFirst(policy, 'require_space') === true || attrFirst(policy, 'require_space') === 'true',
  });
  const circuit = new Circuit();
  const header = offset < 0 ? text : text.slice(0, offset).trim();
  const payload = offset < 0 ? '' : text.slice(offset + delimiter.length).trim();
  const output = [circuit.makeWire(`${node.id}.header`, 'wire.header', { text: header }, { text: 'string' })];
  if (payload) output.push(circuit.makeWire(`${node.id}.payload`, 'text.artifact', {
    kind: 'provided_text', text: payload, origin: 'turn', status: 'ready',
  }, { kind: 'atom', text: 'string', origin: 'atom', status: 'atom' }));
  return { add: output };
}
