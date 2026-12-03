import { Circuit } from '../../kernel/src/circuit.mjs';
import { inventory, offset, one } from '../../kernel/src/wire-operands.mjs';
import { segmentTextSpans } from './extract.mjs';

export { matchesRequestRegion, sliceRequestRegion } from '../../kernel/src/request-region.mjs';

const maxText = 16000;
const maxCount = 99;
const words = new Intl.Segmenter('en', { granularity: 'word' });
const field = /^[a-z][a-z0-9_]{0,63}$/u;
const closingText = /[.!?]["'”’»)]*$/u;
const decimal = /^[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/u;
const fraction = /^[+-]?[0-9]+\/[0-9]*[1-9][0-9]*$/u;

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
