import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';

const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

export function segments(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 16000) return null;
  const pieces = [...segmenter.segment(text.trim())].map(({ segment }) => segment.trim()).filter(Boolean);
  return pieces.every((part) => /[.!?]['"”)]?$/u.test(part) && !/\b(?:Mr|Ms|Mrs|Dr|Prof|vs)\.$/iu.test(part)) ? pieces : null;
}

const key = (text) => text?.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();

export function installedSource(db, { label, count, prompt }) {
  const query = db.prepare("SELECT sop FROM records WHERE label = ? AND relation = 'description' ORDER BY id");
  const requested = key(label);
  const surface = key(prompt);
  const definite = surface.includes(' the ' + requested + ' ') && !requested.startsWith('the ');
  const indefinite = ['a', 'an'].find((article) => surface.includes(' ' + article + ' ' + requested + ' '));
  const candidates = definite ? ['the ' + requested, requested]
    : indefinite ? [indefinite + ' ' + requested] : [requested];
  let selected = candidates[0], records = [];
  for (const candidate of candidates) {
    records = query.all(candidate).map(({ sop }) => parseSop(sop)[0]);
    if (records.length) {
      selected = candidate;
      break;
    }
  }
  const expected = { label: selected, records };
  const values = new Set(records.map((record) => attrFirst(record, 'value')));
  if (!values.size) return { ...expected, availability: 'missing' };
  if (values.size > 1) return { ...expected, availability: 'ambiguous' };
  const value = values.values().next().value;
  const complete = segments(value);
  const sentences = complete && [...new Set(complete)];
  const availability = !sentences ? 'unscored' : sentences.length < count ? 'too_short' : 'enough';
  return { ...expected, availability, value, sentences };
}

export function sourceMatch(reply, source, count, maximum = false) {
  const statements = segments(reply);
  if (!statements || !source || (maximum ? statements.length > count : statements.length !== count)) return false;
  return statements.every((statement, index) => statement === source[index]);
}

function receipt(circuit, writer, wire, scope) {
  if (!writer || !wire) return false;
  const evidence = circuit.get('receipt.' + writer.id);
  return evidence?.type === 'exec.receipt' && attrFirst(evidence, 'scope') === scope
    && attrFirst(evidence, 'activation') === writer.id && attrValues(evidence, 'writes').includes(wire.id);
}

export function inspect(testCase, turn, installed) {
  const { circuit } = turn;
  const status = turn.meta.status;
  const bindings = circuit.byType('plan.output_bound');
  const descriptions = circuit.byType('plan.artifact_goal').filter((goal) => attrFirst(goal, 'artifact') === 'description');
  const applicable = bindings.filter((bound) => descriptions.some((goal) => goal.id === attrFirst(bound, 'goal')));
  if (testCase.group === 'control') {
    return { status, falseActivation: applicable.length > 0
      || circuit.byType('cnl.source_excerpt').length > 0
      || bindings.some((wire) => !testCase.allowOther || attrFirst(circuit.get(attrFirst(wire, 'goal')), 'artifact') !== 'story')
      || (!testCase.allowUnbounded && circuit.byType('plan.goal').some((goal) => attrFirst(goal, 'relation') === 'description')) };
  }
  const bound = applicable.length === 1 ? applicable[0] : undefined;
  const goal = circuit.get(attrFirst(bound, 'goal'));
  const subjects = circuit.byType('plan.description_subject').filter((subject) => attrFirst(subject, 'goal') === goal?.id);
  const subject = subjects.length === 1 ? subjects[0] : undefined;
  const correctBound = Boolean(bound && bindings.length === 1 && descriptions.length === 1 && subject
    && key(attrFirst(subject, 'label'))?.replace(/^(?:the|a|an) /u, '') === key(testCase.label)?.replace(/^the /u, '')
    && circuit.get(attrFirst(goal, 'source'))?.type === 'syntax.clause'
    && circuit.get(attrFirst(subject, 'source'))?.type === 'syntax.nominal'
    && attrFirst(bound, 'unit') === 'sentence' && Number(attrFirst(bound, 'max')) === testCase.count
    && (testCase.group === 'maximum' ? Number(attrFirst(bound, 'min')) < testCase.count : Number(attrFirst(bound, 'min')) === testCase.count));
  const reply = circuit.byType('chat.reply').length === 1 ? circuit.byType('chat.reply')[0] : undefined;
  const replySource = circuit.get(attrFirst(reply, 'source'));
  const excerpt = replySource?.type === 'cnl.excerpt_result' ? replySource : undefined;
  const result = excerpt ? circuit.get(attrFirst(excerpt, 'lookup')) : replySource;
  const step = circuit.get(attrFirst(result, 'step'));
  const calls = circuit.byType('tool.lookup').filter((call) => attrFirst(call, 'input') === step?.id);
  const writer = calls.length === 1 ? calls[0] : undefined;
  const related = result?.type === 'tool.result' && step?.type === 'plan.step'
    && attrFirst(step, 'goal') === goal?.id && attrFirst(step, 'operation') === 'lookup'
    && attrFirst(step, 'bound') === bound?.id && attrFirst(step, 'subject') === subject?.id
    && [step, result].every((wire) => key(attrFirst(wire, 'label')) === installed.label
      && attrFirst(wire, 'relation') === 'description')
    && receipt(circuit, writer, result, 'tool_execution');
  const ids = attrValues(result, 'evidence');
  const provenance = Boolean(related && new Set(ids).size === ids.length && ids.every((id) => {
    const evidence = circuit.get(id);
    const original = installed.records.find((record) => record.id === id);
    return original && evidence?.type === 'kb.record' && receipt(circuit, writer, evidence, 'tool_execution')
      && ['label', 'relation', 'source', 'source_id', 'value', 'url'].every((k) => attrFirst(evidence, k) === attrFirst(original, k));
  }));
  const realization = circuit.byType('exec.receipt').filter((wire) => attrFirst(wire, 'scope') === 'realization'
    && attrValues(wire, 'writes').includes(reply?.id));
  const verified = Boolean(correctBound && provenance && realization.length === 1 && reply
    && attrFirst(reply, 'result') === status && attrFirst(reply, 'text') === turn.reply);
  const resultStatus = attrFirst(result, 'status');
  const evidenceValues = new Set(ids.map((id) => attrFirst(circuit.get(id), 'value')));
  const hasValue = resultStatus === 'found' && ids.length === 1 && attrFirst(result, 'value') === installed.value;
  const extractor = circuit.byType('cnl.source_excerpt').find((wire) => receipt(circuit, wire, excerpt, 'result_to_reply'));
  const excerptSource = attrFirst(excerpt, 'source');
  const excerptOwned = Boolean(extractor && excerptSource && ids[0] === excerptSource
    && attrFirst(excerpt, 'bound') === bound?.id && attrFirst(excerpt, 'status') === status
    && attrFirst(extractor, 'lookup') === result?.id && attrFirst(extractor, 'bound') === bound?.id
    && attrFirst(extractor, 'source') === excerptSource
    && [result?.id, bound?.id, excerptSource].every((id) => attrValues(extractor, 'input').includes(id)));
  const spans = attrValues(excerpt, 'span').map((id) => circuit.get(id));
  let priorEnd = 0;
  const spansMatch = hasValue && spans.length > 0 && spans.every((span) => {
    const start = Number(attrFirst(span, 'start')), end = Number(attrFirst(span, 'end'));
    const valid = span?.type === 'cnl.source_span' && receipt(circuit, extractor, span, 'result_to_reply')
      && attrFirst(span, 'source') === excerptSource && Number.isInteger(start) && Number.isInteger(end)
      && start >= priorEnd && end > start && end <= installed.value.length
      && attrFirst(span, 'text') === installed.value.slice(start, end);
    priorEnd = end;
    return valid;
  }) && spans.map((span) => attrFirst(span, 'text')).join(' ') === attrFirst(excerpt, 'text')
    && attrFirst(excerpt, 'text') === turn.reply;
  return {
    status, correctBound, availability: installed.availability, resultStatus,
    observedSentences: segments(turn.reply)?.length ?? null,
    successful: verified && status === 'excerpt_found' && excerptOwned && spansMatch
      && sourceMatch(turn.reply, installed.sentences, testCase.count, testCase.group === 'maximum'),
    verifiedLimit: verified && status === 'excerpt_limit' && hasValue && excerptOwned && !spans.length
      && Number(attrFirst(circuit.get(attrFirst(extractor, 'policy')), 'max_limit')) < testCase.count,
    verifiedUnavailable: verified && (
      (status === 'missing' && resultStatus === 'missing' && ids.length === 0 && installed.availability === 'missing')
      || (status === 'ambiguous' && resultStatus === 'ambiguous' && evidenceValues.size > 1 && installed.availability === 'ambiguous')
      || (status === 'excerpt_short' && hasValue && excerptOwned && !spans.length && installed.availability === 'too_short')),
  };
}
