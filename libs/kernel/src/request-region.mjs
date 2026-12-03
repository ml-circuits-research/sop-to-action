import { wordsOf } from '../../../../soplang-nlu/lib/syntax.mjs';
import { Circuit } from './circuit.mjs';
import { attrValues } from './sop.mjs';
import { inventory, offset, one, slots } from './wire-operands.mjs';

const maxText = 16000;
const maxCount = 99;
const field = /^[a-z][a-z0-9_]{0,63}$/u;
const punctuation = /^\p{P}$/u;
const wordEdge = /[\p{L}\p{N}\p{M}]/u;
const pairedQuotes = new Map([['"', '"'], ["'", "'"], ['“', '”'], ['‘', '’'], ['«', '»'], ['`', '`']]);
const closingQuotes = new Set(pairedQuotes.values());

function safeBoundary(text, offset) {
  const before = text.charCodeAt(offset - 1);
  const after = text.charCodeAt(offset);
  return !(before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff);
}

function balancedQuotedText(text) {
  const stack = [];
  const characters = Array.from(text);
  for (let index = 0; index < characters.length; index += 1) {
    const char = characters[index];
    if (char === '\\' && stack.length) {
      index += 1;
      continue;
    }
    const expected = stack.at(-1);
    if ((char === "'" || char === '’') && wordEdge.test(characters[index - 1] ?? '')
        && (wordEdge.test(characters[index + 1] ?? '') || char !== expected)) continue;
    if (char === expected) stack.pop();
    else if (pairedQuotes.has(char)) stack.push(pairedQuotes.get(char));
    else if (closingQuotes.has(char)) return false;
  }
  return stack.length === 0;
}

function aligned(span, turn, text) {
  const start = offset(span, 'start');
  const end = offset(span, 'end');
  return span?.type === 'turn.lexical_span' && one(span, 'turn', 'ref') === turn.id
    && Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= text.length
    && safeBoundary(text, start) && safeBoundary(text, end) && one(span, 'text', 'string') === text.slice(start, end);
}

function registeredPunctuation(policy, key) {
  const entries = slots(policy, key, 'string');
  return entries.length && entries.every(entry => punctuation.test(entry) && !closingQuotes.has(entry)
    && !pairedQuotes.has(entry)) ? new Set(entries) : null;
}

function coversTail(records, text, turn, split, terminals) {
  let cursor = split;
  for (const [index, span] of records.entries()) {
    if (!aligned(span, turn, text)) return false;
    // The caller independently verified the first span's boundary, which
    // can be either its actual start or its declared final token start.
    const start = index === 0 ? split : offset(span, 'start');
    if (start < cursor || text.slice(cursor, start).trim()) return false;
    cursor = offset(span, 'end');
  }
  const ending = Array.from(text.slice(cursor).trim());
  return ending.length <= 1 && ending.every(char => terminals.has(char));
}

function matchesBoundary(query, boundary, text, split) {
  const start = offset(boundary, 'start');
  if (!query.attrs.boundary_token?.length) return split === start;
  const token = one(query, 'boundary_token', 'string');
  const end = offset(boundary, 'end');
  const first = offset(boundary, 'first');
  const last = offset(boundary, 'last');
  const validStart = split === start ? first === last : split > start && first < last;
  if (!token || !validStart || split >= end || split !== offset(boundary, 'last_start')
      || !safeBoundary(text, split) || text.slice(split, end) !== token) return false;
  const finalToken = wordsOf(text.slice(start, end)).at(-1);
  return finalToken?.start === split - start && finalToken.end === end - start;
}

function requestRegion(inputs, query) {
  const byId = new Map(inputs.map(wire => [wire.id, wire]));
  const get = key => byId.get(one(query, key, 'ref'));
  const turn = get('turn');
  const owner = get('owner');
  const boundary = get('boundary');
  const policy = get('policy');
  if (turn?.type !== 'turn.input' || !owner?.type.startsWith('syntax.')
      || !boundary || policy?.type !== 'tool.request_region_policy') return { status: 'invalid' };
  const text = one(turn, 'text', 'string');
  if (text === undefined) return { status: 'invalid' };
  const tail = slots(query, 'tail', 'ref');
  if (text.length > maxText || tail.length > maxCount) return { status: 'limit' };
  const required = new Set([turn.id, owner.id, boundary.id, policy.id, ...tail]);
  if (!inventory(inputs, query, required) || !aligned(boundary, turn, text)
      || one(boundary, 'source', 'ref') !== owner.id) return { status: 'invalid' };
  const slot = one(boundary, 'field', 'atom');
  const occurrence = offset(boundary, 'occurrence');
  if (!field.test(slot ?? '') || !Number.isSafeInteger(occurrence) || occurrence < 1
      || attrValues(owner, slot)[occurrence - 1] !== one(boundary, 'text', 'string')) {
    return { status: 'invalid' };
  }
  const split = offset(query, 'split');
  const prefix = text.slice(0, split);
  const suffix = text.slice(split);
  const separators = registeredPunctuation(policy, 'separator');
  const terminals = registeredPunctuation(policy, 'terminal');
  if (!separators || !terminals || !matchesBoundary(query, boundary, text, split) || split < 1
      || !separators.has(Array.from(prefix.trimEnd()).at(-1)) || !balancedQuotedText(prefix)) {
    return { status: 'invalid' };
  }
  if (tail.length && (tail[0] !== boundary.id || new Set(tail).size !== tail.length
      || !coversTail(tail.map(id => byId.get(id)), text, turn, split, terminals))) return { status: 'invalid' };
  const side = one(query, 'side', 'atom');
  if (side === 'before') return { status: 'verified', start: 0, end: split, text: prefix };
  if (side === 'after') return { status: 'verified', start: split, end: text.length, text: suffix };
  return { status: 'invalid' };
}

export function sliceRequestRegion(inputs, query) {
  const result = new Circuit().makeWire(query.id + '.result', 'tool.request_region_result', {
    query: query.id,
    turn: one(query, 'turn', 'ref'),
    owner: one(query, 'owner', 'ref'),
    boundary: one(query, 'boundary', 'ref'),
    ...requestRegion(inputs, query),
  }, { query: 'ref', turn: 'ref', owner: 'ref', boundary: 'ref', text: 'string' });
  return { add: [result] };
}

export function matchesRequestRegion(inputs, query, result) {
  if (query?.type !== 'tool.request_region' || result?.type !== 'tool.request_region_result'
      || one(result, 'query', 'ref') !== query.id
      || ['turn', 'owner', 'boundary'].some(key => one(result, key, 'ref') !== one(query, key, 'ref'))
      || one(result, 'status', 'atom') !== 'verified') return false;
  const actual = requestRegion(inputs, query);
  return actual.status === 'verified' && offset(result, 'start') === actual.start
    && offset(result, 'end') === actual.end && one(result, 'text', 'string') === actual.text;
}
