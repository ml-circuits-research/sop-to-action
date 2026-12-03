import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';
import { segmentTextSpans } from './extract.mjs';

const maxChars = 8192;
const maxUnits = 64;
const incompatibleLayout = /[`<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u2028\u2029]|\r(?!\n)|~{3}/u;
const markerLike = /^\s*(?:[-+*•#>]|[0-9]+[.)])(?:\s|$)/u;
const quoteLike = /^[“”‘’"'«»]/u;
const numberedItem = /^([1-9][0-9]{0,2})([.)])[ \t]+(\S.*)$/u;

const quotePairs = new Map([['"', '"'], ["'", "'"], ['“', '”'], ['‘', '’'], ['«', '»']]);
const closingQuotes = new Set(quotePairs.values());
const wordEdge = /[\p{L}\p{N}]/u;

function balancedQuotes(text) {
  const characters = Array.from(text);
  const pending = [];
  for (let index = 0; index < characters.length; index += 1) {
    const symbol = characters[index];
    const expected = pending.at(-1);
    if ((symbol === "'" || symbol === '’') && wordEdge.test(characters[index - 1] ?? '') &&
        (wordEdge.test(characters[index + 1] ?? '') || symbol !== expected)) continue;
    if (symbol === expected) pending.pop();
    else if (quotePairs.has(symbol)) pending.push(quotePairs.get(symbol));
    else if (closingQuotes.has(symbol)) return false;
  }
  return pending.length === 0;
}

function proseUnits(text) {
  const body = text.trim();
  if (/^(?: {4}|\t)/u.test(text) || /\r|\n/u.test(body) || markerLike.test(body) || quoteLike.test(body)) return { status: 'reshape_unsupported' };
  const { status, spans } = segmentTextSpans(text, { maxChars, maxSentences: maxUnits });
  if (status === 'extract_limit') return { status: 'reshape_limit' };
  if (status !== 'ready' || spans.some(({ text: sentence }) =>
    markerLike.test(sentence) || quoteLike.test(sentence) || !balancedQuotes(sentence) || !/[.!?][”’"')\]]*$/u.test(sentence))) {
    return { status: 'reshape_unsupported' };
  }
  return { units: spans };
}

function numberedUnits(text) {
  const units = [];
  const lines = text.split(/\r?\n/u);
  if (lines.at(-1) === '') lines.pop();
  if (lines.length < 2) return { status: 'reshape_unsupported' };
  if (lines.length > maxUnits) return { status: 'reshape_limit' };
  let offset = 0;
  let punctuation;
  for (const line of lines) {
    const match = numberedItem.exec(line);
    if (!match) return { status: 'reshape_unsupported' };
    const [, number, marker, content] = match;
    if (Number(number) !== units.length + 1 || (punctuation && marker !== punctuation) ||
        markerLike.test(content) || quoteLike.test(content) || !balancedQuotes(content)) {
      return { status: 'reshape_unsupported' };
    }
    punctuation = marker;
    const payload = content.trimEnd();
    const start = offset + line.length - content.length;
    units.push({ start, end: start + payload.length, text: payload });
    offset += line.length;
    if (text[offset] === '\r') offset += 1;
    if (text[offset] === '\n') offset += 1;
  }
  return units.length ? { units } : { status: 'reshape_unsupported' };
}

function reshape(step, source, turn) {
  const text = attrFirst(source, 'text');
  const original = attrFirst(turn, 'text');
  const start = Number(attrFirst(source, 'start'));
  const end = Number(attrFirst(source, 'end'));
  const directiveEnd = Number(attrFirst(source, 'directive_end'));
  if (typeof text !== 'string' || typeof original !== 'string' || !text.trim() ||
      ![start, end, directiveEnd].every(Number.isSafeInteger) || directiveEnd < 1 ||
      start <= directiveEnd || end !== original.length || original.slice(start, end) !== text) {
    return { status: 'reshape_invalid' };
  }
  if (text.length > maxChars) return { status: 'reshape_limit' };
  if (incompatibleLayout.test(text)) return { status: 'reshape_unsupported' };
  const unit = attrFirst(step, 'input_unit');
  const layout = attrFirst(step, 'output_layout');
  const countValue = attrFirst(step, 'count');
  const count = countValue === undefined ? undefined : Number(countValue);
  if (count !== undefined && (!Number.isSafeInteger(count) || count < 1)) return { status: 'reshape_invalid' };
  if (count > maxUnits) return { status: 'reshape_limit' };

  const bullets = unit === 'sentence' && layout === 'bullet_lines';
  const paragraph = unit === 'numbered_line' && layout === 'single_paragraph';
  if (!bullets && !paragraph) return { status: 'reshape_unsupported' };
  const parsed = bullets ? proseUnits(text) : numberedUnits(text);
  if (!parsed.units) return parsed;
  if (count !== undefined && count !== (bullets ? parsed.units.length : 1)) {
    return { status: 'reshape_count_mismatch' };
  }

  let value = '';
  const units = parsed.units.map((payload, index) => {
    if (index) value += bullets ? '\n' : ' ';
    if (bullets) value += '- ';
    const outputStart = value.length;
    value += payload.text;
    return {
      source_start: start + payload.start, source_end: start + payload.end,
      output_start: outputStart, output_end: value.length, text: payload.text,
    };
  });
  return { status: 'reshape_found', value, units };
}

export function executeReshape(inputs, node) {
  const [step] = inputs.filter(({ type }) => type === 'plan.reshape_step');
  const sourceId = attrFirst(step, 'source');
  const goal = inputs.find(({ id, type }) => id === attrFirst(step, 'goal') && type === 'plan.reshape_goal');
  const method = inputs.find(({ id, type }) => id === attrFirst(step, 'method') && type === 'plan.reshape_method');
  const source = inputs.find(({ id, type }) => id === sourceId && type === 'turn.passage');
  const turn = inputs.find(({ id, type }) => id === attrFirst(source, 'turn') && type === 'turn.input');
  if (!step || !sourceId) return { add: [] };
  const expected = [step.id, goal?.id, sourceId, turn?.id, method?.id];
  const actual = attrValues(node, 'input');
  const coherent = goal && source && turn && method && inputs.length === expected.length && actual.length === expected.length
    && expected.every((id) => actual.includes(id))
    && ['source', 'input_unit', 'output_layout', 'count'].every((slot) => attrFirst(goal, slot) === attrFirst(step, slot))
    && ['input_unit', 'output_layout'].every((slot) => attrFirst(method, slot) === attrFirst(step, slot));
  const { status, value, units = [] } = coherent ? reshape(step, source, turn) : { status: 'reshape_invalid' };
  const circuit = new Circuit();
  const receipts = units.map((unit, index) => circuit.makeWire(node.id + '.unit.' + (index + 1),
    'tool.reshape_unit', { source: sourceId, ...unit }, { source: 'ref', text: 'string' }));
  const result = circuit.makeWire(node.id + '.result', 'tool.reshape_result', {
    invocation: node.id, step: step.id, source: sourceId, status, value, unit: receipts.map(({ id }) => id),
  }, { invocation: 'ref', step: 'ref', source: 'ref', value: 'string', unit: 'ref' });
  return { add: [...receipts, result] };
}
