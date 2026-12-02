import { Circuit } from '../core/circuit.mjs';
import { attrFirst, attrValues } from '../core/sop.mjs';
import { splitSentencesClean } from '../nlu/reader.mjs';

const words = new Intl.Segmenter('en', { granularity: 'word' });
const firstType = (wires, type) => wires.find((wire) => wire.type === type);
const boundPassage = (wires, source) => wires.find(({ id, type }) =>
  id === source && (type === 'turn.passage' || type === 'session.artifact'));
const int = (wire, slot) => Number(attrFirst(wire, slot));
const normalize = (value) => value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();

function methodBounds(method) {
  const bounds = {
    maxLimit: int(method, 'max_limit'), maxChars: int(method, 'max_chars'),
    maxSentences: int(method, 'max_sentences'), recurrenceWeight: int(method, 'recurrence_weight'),
    leadBonus: int(method, 'lead_bonus'),
  };
  if (!Object.values(bounds).every(Number.isSafeInteger) || bounds.maxLimit < 1 || bounds.maxLimit > 32
      || bounds.maxChars < 1 || bounds.maxChars > 50000 || bounds.maxSentences < 1 || bounds.maxSentences > 256
      || bounds.recurrenceWeight < 0 || bounds.recurrenceWeight > 1000 || bounds.leadBonus < 0 || bounds.leadBonus > 10000) {
    return null;
  }
  return bounds;
}

/** Segment a text into exact UTF-16 source spans, permitting whitespace between spans. */
export function segmentTextSpans(text, { maxChars, maxSentences }) {
  if (typeof text !== 'string') return { status: 'extract_invalid' };
  if (text.length > maxChars) return { status: 'extract_limit' };
  const units = splitSentencesClean(text, {
    sentenceBreaks: '.!?', unspacedBreaks: '', closingCharacters: "\"'”’»)]}",
  });
  if (!units.length) return { status: 'extract_empty' };
  if (units.length > maxSentences) return { status: 'extract_limit' };
  let cursor = 0;
  const spans = [];
  for (const textOfSpan of units) {
    const start = text.indexOf(textOfSpan, cursor);
    if (start < 0 || text.slice(cursor, start).trim()) return { status: 'extract_invalid' };
    cursor = start + textOfSpan.length;
    spans.push({ start, end: cursor, text: textOfSpan });
  }
  if (text.slice(cursor).trim()) return { status: 'extract_invalid' };
  return { status: 'ready', spans };
}

function segment(text, limit, method) {
  if (typeof text !== 'string' || !method || !Number.isSafeInteger(limit) || limit < 1) return { status: 'extract_invalid' };
  if (limit > method.maxLimit) return { status: 'extract_limit' };
  return segmentTextSpans(text, method);
}

export function segmentExtract(inputs, node) {
  const step = firstType(inputs, 'plan.extract_step');
  const method = firstType(inputs, 'plan.extract_method');
  const passage = boundPassage(inputs, attrFirst(step, 'passage'));
  const circuit = new Circuit();
  const { status, spans = [] } = segment(attrFirst(passage, 'text'), int(step, 'limit'), methodBounds(method));
  const sentences = spans.map((span, index) => circuit.makeWire(node.id + '.sentence.' + (index + 1),
    'tool.source_sentence', { ...span, passage: passage.id }, { text: 'string', passage: 'ref' }));
  const select = circuit.makeWire(node.id + '.select', 'tool.select_extract', {
    input: [step.id, method.id, ...(passage ? [passage.id] : []), ...sentences.map(({ id }) => id)],
    invocation: node.id, status,
  }, { input: 'ref', invocation: 'ref' });
  return { add: [...sentences, select] };
}

function coherentSpans(sentences, passage) {
  const text = attrFirst(passage, 'text');
  if (typeof text !== 'string') return false;
  let cursor = 0;
  return sentences.every((sentence) => {
    const start = int(sentence, 'start');
    const end = int(sentence, 'end');
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < cursor || end <= start
        || end > text.length || attrFirst(sentence, 'passage') !== passage.id
        || text.slice(start, end) !== attrFirst(sentence, 'text') || !text.slice(start, end).trim()) return false;
    cursor = end;
    return true;
  });
}

// Score the mean recurrence of distinct content words across unique sentences.
// Keep every occurrence as evidence while limiting selection to one per identity.
function rank(sentences, method, bounds) {
  const seen = new Map();
  const frequency = new Map();
  const stopWords = new Set(attrValues(method, 'stop_word').map(normalize));
  const candidates = sentences.map((sentence, index) => {
    const identity = normalize(attrFirst(sentence, 'text'));
    if (seen.has(identity)) return { sentence, index, duplicate: seen.get(identity) };
    seen.set(identity, sentence.id);
    const terms = new Set();
    for (const { segment, isWordLike } of words.segment(identity)) {
      if (isWordLike && !stopWords.has(segment)) terms.add(segment);
    }
    for (const term of terms) frequency.set(term, (frequency.get(term) ?? 0) + 1);
    return { sentence, index, terms };
  });
  for (const candidate of candidates) {
    if (candidate.duplicate) continue;
    let recurrence = 0;
    for (const term of candidate.terms) recurrence += frequency.get(term) - 1;
    candidate.score = Math.floor(recurrence * bounds.recurrenceWeight / Math.max(1, candidate.terms.size))
      + (candidate.index === 0 ? bounds.leadBonus : 0);
  }
  return candidates;
}

export function selectExtract(inputs, node) {
  const step = firstType(inputs, 'plan.extract_step');
  const method = firstType(inputs, 'plan.extract_method');
  const passageId = attrFirst(step, 'passage');
  const passage = boundPassage(inputs, passageId);
  const sentences = inputs.filter(({ type }) => type === 'tool.source_sentence');
  const circuit = new Circuit();
  const limit = int(step, 'limit');
  const mode = attrFirst(step, 'mode');
  const strictReduction = attrFirst(step, 'strict_reduction');
  let status = passage ? attrFirst(node, 'status') : 'extract_invalid';
  let scores = [];
  let selected = [];
  if (status === 'ready') {
    const bounds = methodBounds(method);
    if (!bounds || !Number.isSafeInteger(limit) || limit < 1 || !sentences.length || !coherentSpans(sentences, passage)) {
      status = 'extract_invalid';
    } else if (limit > bounds.maxLimit || sentences.length > bounds.maxSentences) {
      status = 'extract_limit';
    } else {
      const candidates = rank(sentences, method, bounds);
      scores = candidates.map(({ sentence, score, duplicate }, i) => circuit.makeWire(node.id + '.score.' + (i + 1),
        'tool.extract_score', { sentence: sentence.id, score, duplicate_of: duplicate },
        { sentence: 'ref', duplicate_of: 'ref' }));
      selected = candidates.filter(({ duplicate }) => !duplicate)
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .slice(0, limit).sort((a, b) => a.index - b.index)
        .map(({ sentence }) => sentence.id);
      if (mode === 'exact' && selected.length < limit) {
        status = 'extract_short';
        selected = [];
      } else if (strictReduction === 'true' && selected.length >= sentences.length) {
        status = 'extract_not_shorter';
        selected = [];
      } else {
        status = 'extract_found';
      }
    }
  }
  const selection = circuit.makeWire(node.id + '.selection', 'tool.extract_selection', {
    invocation: node.id, passage: passageId, mode, limit, status, strict_reduction: strictReduction,
    span: selected, score: scores.map(({ id }) => id),
  }, { invocation: 'ref', passage: 'ref', span: 'ref', score: 'ref' });
  const join = circuit.makeWire(node.id + '.join', 'tool.join_extract', {
    input: [selection.id, method.id, ...(passage ? [passage.id] : []), ...selected],
  }, { input: 'ref' });
  return { add: [...scores, selection, join] };
}

export function joinExtract(inputs, node) {
  const selection = firstType(inputs, 'tool.extract_selection');
  const method = firstType(inputs, 'plan.extract_method');
  const passage = boundPassage(inputs, attrFirst(selection, 'passage'));
  const sentences = inputs.filter(({ type }) => type === 'tool.source_sentence');
  const separator = attrFirst(method, 'separator');
  let status = passage ? attrFirst(selection, 'status') : 'extract_invalid';
  let value;
  if (status === 'extract_found') {
    const selected = attrValues(selection, 'span');
    const limit = int(selection, 'limit');
    const validBudget = Number.isSafeInteger(limit) && sentences.length <= limit
      && (attrFirst(selection, 'mode') === 'max' || sentences.length === limit);
    const validOrder = sentences.length === selected.length && sentences.length > 0
      && selected.every((id, index) => id === sentences[index].id);
    if (!validBudget || !validOrder || !coherentSpans(sentences, passage) || typeof separator !== 'string' || !separator.length || separator.trim()) {
      status = 'extract_invalid';
    } else {
      const excerpt = sentences.map((sentence) => attrFirst(sentence, 'text')).join(separator);
      if (attrFirst(selection, 'strict_reduction') === 'true' && excerpt.length >= attrFirst(passage, 'text').length) {
        status = 'extract_not_shorter';
      } else {
        value = excerpt;
      }
    }
  }
  return { add: [new Circuit().makeWire(node.id + '.result', 'tool.extract_result', {
    selection: selection.id, status, value,
  }, { selection: 'ref', value: 'string' })] };
}
