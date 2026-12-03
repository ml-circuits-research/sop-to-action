import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';
import { splitSentencesClean } from '../../kernel/src/sentences.mjs';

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

function segment(text, limit, method, requirements) {
  if (typeof text !== 'string' || !method || !Number.isSafeInteger(limit) || limit < 1) return { status: 'extract_invalid' };
  if (limit > method.maxLimit || text.length > method.maxChars) return { status: 'extract_limit' };
  if (!requirements) return { status: 'extract_required' };
  const structure = requirements.filter(({ budget }) => budget === 'structural').sort((a, b) => a.start - b.start);
  if (!structure.length) return segmentTextSpans(text, method);
  const spans = [];
  let cursor = 0;
  let count = 0;
  for (const boundary of [...structure, { start: text.length, end: text.length }]) {
    if (boundary.start < cursor) return { status: 'extract_required' };
    const body = segmentTextSpans(text.slice(cursor, boundary.start), method);
    if (body.status !== 'ready' && body.status !== 'extract_empty') return body;
    count += body.spans?.length ?? 0;
    if (count > method.maxSentences) return { status: 'extract_limit' };
    for (const span of body.spans ?? []) {
      spans.push({ start: cursor + span.start, end: cursor + span.end, text: span.text });
    }
    const { start, end, text: structuralText } = boundary;
    if (end > start) spans.push({ start, end, text: structuralText, budget: 'structural' });
    cursor = end;
  }
  return { status: 'ready', spans };
}

export function segmentExtract(inputs, node) {
  const step = firstType(inputs, 'plan.extract_step');
  const method = firstType(inputs, 'plan.extract_method');
  const passage = boundPassage(inputs, attrFirst(step, 'passage'));
  const requirements = inputs.filter(({ type }) => type === 'session.required_unit');
  const circuit = new Circuit();
  const { status, spans = [] } = segment(attrFirst(passage, 'text'), int(step, 'limit'), methodBounds(method),
    requiredSpans(step, inputs, passage));
  const sentences = spans.map((span, index) => circuit.makeWire(node.id + '.sentence.' + (index + 1),
    'tool.source_sentence', { ...span, passage: passage.id }, { text: 'string', passage: 'ref' }));
  const select = circuit.makeWire(node.id + '.select', 'tool.select_extract', {
    input: [step.id, method.id, ...(passage ? [passage.id] : []),
      ...sentences.map(({ id }) => id), ...requirements.map(({ id }) => id)],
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

function requiredSpans(step, inputs, passage) {
  const ids = attrValues(step, 'required_unit');
  const units = new Map(inputs.filter(({ type }) => type === 'session.required_unit').map((wire) => [wire.id, wire]));
  const count = attrFirst(passage, 'required_count', '0');
  if (String(ids.length) !== count || ids.length !== units.size || new Set(ids).size !== ids.length) return null;
  const source = attrFirst(passage, 'text');
  if (typeof source !== 'string') return null;
  const spans = [];
  for (const id of ids) {
    const unit = units.get(id);
    const start = int(unit, 'start');
    const end = int(unit, 'end');
    const text = attrFirst(unit, 'text');
    const [budget, extraBudget] = attrValues(unit, 'budget');
    if (attrFirst(unit, 'artifact') !== passage.id || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        start < 0 || end <= start || end > source.length || typeof text !== 'string' || !text.trim() ||
        source.slice(start, end) !== text || extraBudget !== undefined ||
        (budget !== 'structural' && budget !== 'sentence')) return null;
    spans.push({ id, start, end, text, budget });
  }
  return spans;
}

const structural = (wire) => attrFirst(wire, 'budget') === 'structural';
const sentenceCount = (wires) => wires.filter((wire) => !structural(wire)).length;

function coherentStructure(sentences, required) {
  const boundaries = required.filter(({ budget }) => budget === 'structural');
  return sentences.every((sentence) => {
    const matches = boundaries.some(({ start, end }) => int(sentence, 'start') === start && int(sentence, 'end') === end);
    return structural(sentence) === matches;
  });
}

function overlaps(sentence, required) {
  return int(sentence, 'start') < required.end && int(sentence, 'end') > required.start;
}

function coversRequired(sentences, required, source) {
  if (!sentences.length || int(sentences[0], 'start') > required.start ||
      int(sentences.at(-1), 'end') < required.end) return false;
  return sentences.slice(1).every((sentence, index) =>
    !source.slice(int(sentences[index], 'end'), int(sentence, 'start')).trim());
}

// Score the mean recurrence of distinct content words across unique sentences.
// Keep every occurrence as evidence while limiting selection to one per identity.
function rank(sentences, method, bounds, scoreCandidates) {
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
  scoreCandidates(candidates.filter((candidate) => !candidate.duplicate), frequency, bounds);
  return candidates;
}

function scoreRecurrence(candidates, frequency, bounds) {
  for (const candidate of candidates) {
    let recurrence = 0;
    for (const term of candidate.terms) recurrence += frequency.get(term) - 1;
    candidate.score = Math.floor(recurrence * bounds.recurrenceWeight / Math.max(1, candidate.terms.size))
      + (candidate.index === 0 ? bounds.leadBonus : 0);
  }
}

export function selectExtract(inputs, node) {
  return selectRankedExtract(inputs, node, scoreRecurrence);
}

export function extractSelector(scoreCandidates) {
  return (inputs, node) => selectRankedExtract(inputs, node, scoreCandidates);
}

function selectRankedExtract(inputs, node, scoreCandidates) {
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
    } else if (limit > bounds.maxLimit || sentenceCount(sentences) > bounds.maxSentences) {
      status = 'extract_limit';
    } else {
      const candidates = rank(sentences.filter((sentence) => !structural(sentence)), method, bounds, scoreCandidates);
      scores = candidates.map(({ sentence, score, duplicate }, i) => circuit.makeWire(node.id + '.score.' + (i + 1),
        'tool.extract_score', { sentence: sentence.id, score, duplicate_of: duplicate },
        { sentence: 'ref', duplicate_of: 'ref' }));
      const required = requiredSpans(step, inputs, passage);
      const mandatory = required ? sentences.filter((sentence) => required.some((span) => overlaps(sentence, span))) : [];
      const mandatoryCount = sentenceCount(mandatory);
      const identity = (sentence) => normalize(attrFirst(sentence, 'text'));
      const reserved = new Set(mandatory.filter((sentence) => !structural(sentence)).map(identity));
      const maxOptional = required?.length && mode === 'max' && strictReduction === 'true'
        ? Math.min(limit - mandatoryCount, sentences.length - mandatory.length - 1)
        : limit - mandatoryCount;
      const optional = candidates.filter(({ duplicate, sentence }) => !duplicate && !reserved.has(identity(sentence)))
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .slice(0, Math.max(0, maxOptional)).map(({ sentence }) => sentence);
      const chosen = [...mandatory, ...optional].sort((a, b) => int(a, 'start') - int(b, 'start'));
      selected = chosen.map(({ id }) => id);
      if (!required || !coherentStructure(sentences, required) || mandatoryCount > limit ||
          mandatoryCount !== reserved.size || required.some((span) =>
        !coversRequired(sentences.filter((sentence) => overlaps(sentence, span)), span, attrFirst(passage, 'text')))) {
        status = 'extract_required';
        selected = [];
      } else if (mode === 'exact' && sentenceCount(chosen) < limit) {
        status = 'extract_short';
        selected = [];
      } else if (sentenceCount(chosen) === 0) {
        status = strictReduction === 'true' && sentenceCount(sentences) ? 'extract_not_shorter' : 'extract_empty';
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
  const requirements = inputs.filter(({ type }) => type === 'session.required_unit');
  const constrained = attrFirst(passage, 'required_count') || attrValues(step, 'required_unit').length || requirements.length;
  const join = circuit.makeWire(node.id + '.join', 'tool.join_extract', {
    input: [selection.id, method.id, ...(passage ? [passage.id] : []), ...selected,
      ...(constrained ? [step.id, ...requirements.map(({ id }) => id)] : [])],
  }, { input: 'ref' });
  return { add: [...scores, selection, join] };
}

export function joinExtract(inputs, node) {
  const selection = firstType(inputs, 'tool.extract_selection');
  const step = firstType(inputs, 'plan.extract_step');
  const method = firstType(inputs, 'plan.extract_method');
  const passage = boundPassage(inputs, attrFirst(selection, 'passage'));
  const sentences = inputs.filter(({ type }) => type === 'tool.source_sentence');
  const separator = attrFirst(method, 'separator');
  let status = passage ? attrFirst(selection, 'status') : 'extract_invalid';
  let value;
  let retained = [];
  if (status === 'extract_found') {
    const selected = attrValues(selection, 'span');
    const limit = int(selection, 'limit');
    const count = sentenceCount(sentences);
    const validBudget = Number.isSafeInteger(limit) && count > 0 && count <= limit
      && (attrFirst(selection, 'mode') === 'max' || count === limit);
    const validOrder = sentences.length === selected.length && sentences.length > 0
      && selected.every((id, index) => id === sentences[index].id);
    if (!validBudget || !validOrder || !coherentSpans(sentences, passage) || typeof separator !== 'string' || !separator.length || separator.trim()) {
      status = 'extract_invalid';
    } else {
      const source = attrFirst(passage, 'text');
      const required = requiredSpans(step, inputs, passage);
      let excerpt = '';
      let previousEnd = 0;
      let previous = null;
      const positions = new Map();
      for (const sentence of sentences) {
        const start = int(sentence, 'start');
        const end = int(sentence, 'end');
        if (excerpt) {
          const gap = source.slice(previousEnd, start);
          const coversGap = required?.some((span) => previousEnd > span.start && start < span.end);
          const touchesStructure = structural(previous) || structural(sentence);
          if (coversGap || (touchesStructure && !gap.trim())) {
            excerpt += gap;
          } else if (!touchesStructure || (!/\s$/u.test(excerpt) && !/^\s/u.test(attrFirst(sentence, 'text')))) {
            excerpt += separator;
          }
        }
        positions.set(sentence.id, excerpt.length);
        excerpt += attrFirst(sentence, 'text');
        previousEnd = end;
        previous = sentence;
      }
      const mapped = required?.map((span) => {
        const covering = sentences.filter((sentence) => overlaps(sentence, span));
        if (!coversRequired(covering, span, source)) return null;
        const start = positions.get(covering[0].id) + span.start - int(covering[0], 'start');
        const end = start + span.text.length;
        return excerpt.slice(start, end) === span.text ? { requirement: span.id, text: span.text, start, end } : null;
      });
      if (!mapped || !coherentStructure(sentences, required) || mapped.includes(null)) {
        status = 'extract_required';
      } else if (attrFirst(selection, 'strict_reduction') === 'true' && excerpt.length >= source.length) {
        status = 'extract_not_shorter';
      } else {
        value = excerpt;
        retained = mapped;
      }
    }
  }
  const circuit = new Circuit();
  const result = circuit.makeWire(node.id + '.result', 'tool.extract_result', {
    selection: selection.id, status, value, required_count: retained.length || undefined,
  }, { selection: 'ref', value: 'string' });
  return { add: [result, ...retained.map((span, index) => circuit.makeWire(node.id + '.required.' + (index + 1),
    'tool.extract_required_unit', { result: result.id, ...span }, { result: 'ref', requirement: 'ref', text: 'string' }))] };
}
