import { wordsOf } from '../../../soplang-nlu/lib/syntax.mjs';
import { Circuit } from '../core/circuit.mjs';
import { attrValues, readVal } from '../core/sop.mjs';
import { segmentTextSpans } from './extract.mjs';

const maxText = 16000;
const maxCount = 99;
const words = new Intl.Segmenter('en', { granularity: 'word' });
const field = /^[a-z][a-z0-9_]{0,63}$/u;
const punctuation = /^\p{P}$/u;
const wordEdge = /[\p{L}\p{N}\p{M}]/u;
const closingText = /[.!?]["'”’»)]*$/u;
const decimal = /^[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/u;
const fraction = /^[+-]?[0-9]+\/[0-9]*[1-9][0-9]*$/u;
const pairedQuotes = new Map([['"', '"'], ["'", "'"], ['“', '”'], ['‘', '’'], ['«', '»'], ['`', '`']]);
const closingQuotes = new Set(pairedQuotes.values());

function slots(wire, key, kind) {
  const values = (wire?.attrs[key] ?? []).map(readVal);
  return values.every(value => value.kind === kind) ? values.map(value => value.v) : [];
}

function one(wire, key, kind) {
  const values = slots(wire, key, kind);
  return values.length === 1 ? values[0] : undefined;
}

function offset(wire, key) {
  const value = one(wire, key, 'atom');
  return value && /^\d+$/u.test(value) ? Number(value) : NaN;
}

function inventory(inputs, query, required) {
  const refs = slots(query, 'input', 'ref');
  if (refs.length !== required.size || inputs.length !== required.size) return false;
  return new Set(refs).size === required.size && refs.every(id => required.has(id))
    && new Set(inputs.map(wire => wire.id)).size === required.size && inputs.every(wire => required.has(wire.id));
}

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

function answerProjection(inputs, node) {
  const sourceId = one(node, 'source', 'ref');
  const profileId = one(node, 'profile', 'ref');
  const required = new Set([sourceId, profileId]);
  if (required.size !== 2 || !inventory(inputs, node, required)) return { status: 'invalid' };
  const source = inputs.find(wire => wire.id === sourceId);
  const profile = inputs.find(wire => wire.id === profileId);
  if (profile?.type !== 'tool.answer_projection_profile' || source.type !== one(profile, 'source_type', 'atom')) {
    return { status: 'invalid' };
  }
  const statusField = one(profile, 'status_field', 'string');
  const valueField = one(profile, 'value_field', 'string');
  const successStatus = one(profile, 'success_status', 'atom');
  const serialization = one(profile, 'serialization', 'atom');
  if (!field.test(statusField ?? '') || !field.test(valueField ?? '') || statusField === valueField
      || !successStatus || one(source, statusField, 'atom') !== successStatus
      || !['verbatim', 'number'].includes(serialization)) return { status: 'invalid' };
  const value = one(source, valueField, 'string');
  if (value === undefined || !value.trim()) return { status: 'invalid' };
  if (value.length > maxText) return { status: 'limit' };
  if (serialization === 'number' && !decimal.test(value) && !fraction.test(value)) return { status: 'mismatch' };

  const mode = one(node, 'mode', 'atom');
  const unit = one(node, 'unit', 'atom');
  if (mode === 'only' && !node.attrs.unit?.length && !node.attrs.count?.length) return { status: 'verified', value };
  const count = offset(node, 'count');
  if (mode !== 'exact' || !Number.isSafeInteger(count) || count < 1 || !['number', 'word', 'sentence'].includes(unit)) {
    return { status: 'invalid' };
  }
  if (count > maxCount) return { status: 'limit' };
  if (unit === 'number') {
    return serialization === 'number' && count === 1 ? { status: 'verified', value } : { status: 'mismatch' };
  }
  if (unit === 'word') {
    const actual = Array.from(words.segment(value)).filter(segment => segment.isWordLike).length;
    return actual === count ? { status: 'verified', value } : { status: 'mismatch' };
  }
  const { status, spans } = segmentTextSpans(value, { maxChars: maxText, maxSentences: maxCount });
  if (status === 'extract_limit') return { status: 'limit' };
  return status === 'ready' && spans.length === count && spans.every(span => closingText.test(span.text))
    ? { status: 'verified', value }
    : { status: 'mismatch' };
}

export function verifyAnswerProjection(inputs, node) {
  return { add: [new Circuit().makeWire(node.id + '.result', 'tool.answer_projection_result', {
    invocation: node.id,
    source: one(node, 'source', 'ref'),
    ...answerProjection(inputs, node),
  }, { invocation: 'ref', source: 'ref', value: 'string' })] };
}
