import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, readVal } from '../../kernel/src/sop.mjs';
import { segmentTextSpans } from './extract.mjs';

const int = (wire, key) => Number(attrFirst(wire, key));
const validLimit = (value, max) => Number.isSafeInteger(value) && value >= 1 && value <= max;
const control = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u;
const complete = /[.!?]["'”’»)\]}]*$/u;

export function selectSourceSentences(text, minimum, maximum, policy) {
  const maxChars = int(policy, 'max_chars');
  const maxSentences = int(policy, 'max_sentences');
  const maxLimit = int(policy, 'max_limit');
  if (typeof text !== 'string' || !validLimit(minimum, 99) || !validLimit(maximum, 99) || maximum < minimum
      || !validLimit(maxChars, 50000) || !validLimit(maxSentences, 256)
      || !validLimit(maxLimit, 99) || attrFirst(policy, 'method') !== 'first_distinct') {
    return { status: 'excerpt_invalid' };
  }
  const scope = attrFirst(policy, 'scope');
  if (scope !== undefined && scope !== 'first_paragraph') return { status: 'excerpt_invalid' };
  let offset = 0;
  if (scope === 'first_paragraph') {
    const first = text.trimStart();
    offset = text.length - first.length;
    if (control.test(text.slice(0, offset))) return { status: 'excerpt_invalid' };
    const nextParagraph = first.search(/\r?\n[^\S\r\n]*\r?\n/u);
    text = nextParagraph < 0 ? first : first.slice(0, nextParagraph);
  }
  if (minimum > maxLimit || text.length > maxChars) return { status: 'excerpt_limit' };
  if (control.test(text)) return { status: 'excerpt_invalid' };
  if (scope === 'first_paragraph' && text.includes('\n')
      && text.trimEnd().split(/\r?\n/u).some(line => !complete.test(line.trimEnd()))) {
    return { status: 'excerpt_invalid' };
  }
  const segmented = segmentTextSpans(text, { maxChars, maxSentences });
  if (segmented.status === 'extract_limit') return { status: 'excerpt_limit' };
  if (segmented.status === 'extract_empty') return { status: 'excerpt_short' };
  if (segmented.status !== 'ready') return { status: 'excerpt_invalid' };

  const limit = Math.min(maximum, maxLimit);
  const { spans } = segmented;
  const seen = new Set();
  const chosen = [];
  for (const [index, span] of spans.entries()) {
    if (!complete.test(span.text)) {
      // A trailing clip supplies no usable sentence. A leading or medial
      // fragment may qualify nearby material, so decline the whole excerpt.
      if (scope === undefined && index === spans.length - 1) break;
      return { status: 'excerpt_invalid' };
    }
    if (!/[\p{L}\p{N}]/u.test(span.text)) return { status: 'excerpt_invalid' };
    if (seen.has(span.text)) continue;
    seen.add(span.text);
    if (chosen.length < limit) chosen.push(span);
  }
  if (chosen.length < minimum) return { status: 'excerpt_short' };
  const combined = segmentTextSpans(chosen.map((span) => span.text).join(' '), { maxChars, maxSentences });
  if (combined.spans?.length !== chosen.length || combined.spans.some((span, index) => span.text !== chosen[index].text)) {
    return { status: 'excerpt_invalid' };
  }
  return { status: 'excerpt_found', chosen: chosen.map(span => ({ ...span, start: span.start + offset, end: span.end + offset })) };
}

export function selectSourceExcerpt(inputs, node) {
  const lookup = attrFirst(node, 'lookup');
  const source = attrFirst(node, 'source');
  const bound = attrFirst(node, 'bound');
  const byId = new Map(inputs.map((wire) => [wire.id, wire]));
  const record = byId.get(source);
  const request = byId.get(bound);
  const policy = byId.get(attrFirst(node, 'policy'));
  let status = 'excerpt_invalid';
  let chosen = [];
  const unit = attrFirst(request, 'unit');
  const paragraph = unit === 'paragraph' && int(request, 'min') === 1 && int(request, 'max') === 1
    && attrFirst(policy, 'scope') === 'first_paragraph';
  if (record?.type === 'kb.record' && byId.get(lookup)?.type === 'tool.result'
      && policy?.type === 'cnl.excerpt_policy' && (unit === 'sentence' || paragraph)) {
    const field = attrFirst(policy, 'field');
    const raw = typeof field === 'string' && Object.hasOwn(record.attrs, field) ? record.attrs[field] : [];
    const value = raw.length === 1 && readVal(raw[0]);
    const maximum = paragraph ? int(policy, 'max_limit') : int(request, 'max');
    if (value?.kind === 'string') ({ status, chosen = [] } = selectSourceSentences(value.v, int(request, 'min'), maximum, policy));
  }

  const circuit = new Circuit();
  const spans = chosen.map((span, index) => circuit.makeWire(node.id + '.span.' + (index + 1), 'cnl.source_span',
    { source, ...span }, { source: 'ref', text: 'string' }));
  const result = circuit.makeWire(node.id + '.result', 'cnl.excerpt_result', {
    lookup, source, bound, status, span: spans.map(({ id }) => id),
    text: chosen.length ? chosen.map((span) => span.text).join(' ') : undefined,
  }, { lookup: 'ref', source: 'ref', bound: 'ref', span: 'ref', text: 'string' });
  return { add: [...spans, result] };
}
