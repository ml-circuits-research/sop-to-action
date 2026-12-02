import { attrFirst as a, attrValues as all } from '../../../src/core/sop.mjs';
import { normalizeLabel } from '../../../src/knowledge-pack/label.mjs';

const byId = (circuit, wire, key) => circuit.get(a(wire, key));
const fold = (value) => typeof value === 'string' ? normalizeLabel(value) : '';
const number = (wire, key) => Number(a(wire, key));

function exactLabel(wanted, actual) {
  const label = fold(actual);
  return label === fold(wanted) || label.replace(/^(?:a|an|the) /u, '') === fold(wanted);
}

function linkedReceipt(circuit, activation, output, scope) {
  const receipt = activation && circuit.get('receipt.' + activation.id);
  return receipt?.type === 'exec.receipt' && a(receipt, 'activation') === activation.id
    && a(receipt, 'operation') === activation.type && a(receipt, 'scope') === scope
    && all(receipt, 'writes').includes(output?.id);
}

function lexicalRange(raw, span, input, circuit) {
  const start = number(span, 'start');
  const end = number(span, 'end');
  const node = byId(circuit, span, 'source');
  const occurrence = number(span, 'occurrence');
  const parts = all(node, a(span, 'field'));
  return span?.type === 'turn.lexical_span' && a(span, 'turn') === input.id
    && Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end <= raw.length && start < end
    && Number.isSafeInteger(occurrence) && occurrence > 0
    && raw.slice(start, end) === a(span, 'text') && fold(parts[occurrence - 1]) === fold(a(span, 'text'))
    ? { start, end, node, field: a(span, 'field'), span } : null;
}

function coversWords(raw, start, end, ranges) {
  return [...raw.slice(start, end).matchAll(/[\p{L}\p{M}\p{N}]+/gu)].every(({ 0: word, index }) =>
    ranges.some(({ start: left, end: right }) => left <= start + index && right >= start + index + word.length));
}

function nominalClosure(circuit, roots) {
  const found = new Set();
  const relations = circuit.byType('syntax.relation');
  const queue = [...roots];
  while (queue.length) {
    const id = queue.shift();
    if (found.has(id) || circuit.get(id)?.type !== 'syntax.nominal') continue;
    found.add(id);
    for (const relation of relations) {
      if (a(relation, 'from') !== id || circuit.get(a(relation, 'to'))?.type !== 'syntax.nominal') continue;
      found.add(relation.id);
      queue.push(a(relation, 'to'));
    }
  }
  return found;
}

export function requestChecks(circuit, raw, row, goal, subject) {
  const input = circuit.byType('turn.input').find(wire => a(wire, 'text') === raw);
  const clause = byId(circuit, goal, 'source');
  if (!input || clause?.type !== 'syntax.clause' || !row.surface) return { lexical: false, clauseScope: false };
  const start = raw.indexOf(row.surface);
  const end = start + row.surface.length;
  if (start < 0 || raw.indexOf(row.surface, start + 1) >= 0) return { lexical: false, clauseScope: false };

  const fromClause = circuit.byType('syntax.relation').filter(relation => a(relation, 'from') === clause.id);
  const roots = [...all(clause, 'subject'), ...all(clause, 'complement'), ...fromClause.map(relation => a(relation, 'to'))];
  const reachable = nominalClosure(circuit, roots);
  const ranges = circuit.byType('turn.lexical_span').map(span => lexicalRange(raw, span, input, circuit)).filter(Boolean);
  const proofIds = subject ? all(subject, 'phrase') : all(goal, 'topic_phrase');
  const targetIds = subject ? [a(subject, 'source')]
    : ranges.filter(({ start: left, end: right, node }) =>
      node.type === 'syntax.nominal' && left >= start && right <= end).map(({ node }) => node.id);
  const contained = [...new Set(targetIds)].filter(id => reachable.has(id)).some(id => {
    const memberIds = nominalClosure(circuit, [id]);
    const members = ranges.filter(({ node }) => memberIds.has(node.id)).sort((x, y) => x.start - y.start);
    if (!members.length || members.some(({ start: left, end: right }, i) => left < start || right > end
      || (i > 0 && left < members[i - 1].end))) return false;
    if (!coversWords(raw, start, end, members)) return false;
    if (!proofIds.length) return true;
    const [proof] = proofIds.map(id => circuit.get(id));
    const governor = byId(circuit, proof, 'governor');
    const role = a(proof, 'role');
    const licensed = role === 'relation_target'
      ? governor?.type === 'syntax.relation' && a(governor, 'to') === id
        && (a(governor, 'from') === clause.id || reachable.has(a(governor, 'from')))
      : governor?.id === clause.id && ['subject', 'complement'].includes(role) && all(clause, role).includes(id);
    const witnessIds = all(proof, 'span');
    return proofIds.length === 1 && ['sem.nominal_phrase', 'sem.tentative_nominal_phrase'].includes(proof?.type)
      && a(proof, 'root') === id && a(proof, 'turn') === input.id && licensed
      && number(proof, 'start') === members[0].start && number(proof, 'end') === members.at(-1).end
      && fold(a(proof, 'text')) === fold(raw.slice(members[0].start, members.at(-1).end))
      && witnessIds.length === members.length && witnessIds.every((witness, i) => witness === members[i].span.id);
  });

  const clauseRanges = ranges.filter(({ node }) => node.id === clause.id);
  const lexicalVerb = clauseRanges.some(({ field, end: right, start: left }) =>
    field === 'verb' && (right <= start || left >= end));
  const standalone = circuit.byType('syntax.clause').length === 1 && !circuit.byType('syntax.coordination').length
    && !all(clause, 'negation').length && !circuit.byType('turn.passage').length
    && !circuit.byType('syntax.relation').some(relation => a(relation, 'to') === clause.id);
  const scopedNodes = new Set([clause.id, ...reachable, ...fromClause.map(({ id }) => id)]);
  const prefix = coversWords(raw, 0, start, ranges.filter(({ node }) => scopedNodes.has(node.id)));
  const terminal = /^[\s\p{L}\p{M}\p{N}.!?]*$/u.test(raw.slice(end)) && coversWords(raw, end, raw.length, clauseRanges);
  const wrapper = subject && byId(circuit, goal, 'object');
  const paragraph = row.track !== 'paragraph' || (wrapper?.type === 'syntax.nominal'
    && fold(a(wrapper, 'head')) === 'paragraph' && reachable.has(wrapper.id) && ranges.some(({ node, end: right }) =>
      node.id === wrapper.id && right <= start));
  return { lexical: contained, clauseScope: Boolean(lexicalVerb && standalone && prefix && terminal && paragraph) };
}

export function validateParagraph(reply, source, spans) {
  const opening = source.split(/\r?\n[ \t]*\r?\n/u, 1)[0].trim();
  if (reply !== opening || !reply || /\n|^[\s]*[-#*]|^\d+\.\s/u.test(reply) || !spans.length) return false;
  let previousEnd = 0;
  const unique = new Set();
  for (const span of spans) {
    if (unique.has(span.id) || !Number.isSafeInteger(span.start) || !Number.isSafeInteger(span.end)
      || span.start < previousEnd || span.end <= span.start || span.end > source.length
      || !/^\s*$/u.test(source.slice(previousEnd, span.start)) || source.slice(span.start, span.end) !== span.text) return false;
    unique.add(span.id);
    previousEnd = span.end;
  }
  return spans.map(({ text }) => text).join(' ') === reply;
}

export function inspect(row, raw, turn) {
  const { circuit, reply, meta } = turn;
  const goals = circuit.byType('plan.goal');
  const subjects = circuit.byType('plan.description_subject');
  const observed = [...goals, ...subjects].map(wire => a(wire, 'label'));
  const results = circuit.byType('tool.result');
  const reported = { id: row.id, track: row.track, reader: meta.nluStatus, status: meta.status, observed, results: results.length };
  if (row.track === 'control' || !row.label) return reported;
  const candidates = [
    ...goals.map(goal => ({ goal, label: a(goal, 'label') })),
    ...subjects.map(subject => ({ subject, goal: byId(circuit, subject, 'goal'), label: a(subject, 'label') })),
  ].filter(candidate => exactLabel(row.label, candidate.label)
    && (row.track === 'paragraph' ? candidate.goal?.type === 'plan.artifact_goal'
      : row.track !== 'lookup' || candidate.goal?.type === 'plan.goal'));
  const [candidate] = candidates;
  if (!candidate || candidates.length !== 1) {
    return { ...reported, exact: false, lexical: false, clauseScope: false, delivery: false };
  }

  const { goal, subject } = candidate;
  const { lexical, clauseScope } = requestChecks(circuit, raw, row, goal, subject);
  const chat = circuit.byType('chat.reply').find(wire => a(wire, 'text') === reply && a(wire, 'result') === meta.status);
  const realized = byId(circuit, chat, 'source');
  const result = row.track === 'paragraph' ? byId(circuit, realized, 'lookup') : realized;
  const step = byId(circuit, result, 'step');
  const invocation = circuit.byType('tool.lookup').find(wire => a(wire, 'input') === step?.id);
  const records = all(result, 'evidence').map(id => circuit.get(id));
  const [record] = records;
  const render = circuit.byType('cnl.render').find(wire => all(wire, 'input').includes(realized?.id)
    && all(wire, 'input').includes(a(chat, 'template')));
  const rendered = linkedReceipt(circuit, render, chat, 'realization');
  const found = row.fact && rendered && result?.type === 'tool.result' && a(result, 'status') === 'found'
    && step?.type === 'plan.step' && a(step, 'goal') === goal.id && a(step, 'operation') === 'lookup'
    && [step, result, record].every(wire => exactLabel(row.label, a(wire, 'label')) && a(wire, 'relation') === row.relation)
    && records.length === 1 && record?.type === 'kb.record' && record.id === `fact.${row.id}`
    && a(record, 'source') === 'qualified-information-transfer' && a(record, 'source_id') === record.id
    && a(record, 'value') === row.fact && a(result, 'value') === row.fact
    && linkedReceipt(circuit, invocation, result, 'tool_execution') && linkedReceipt(circuit, invocation, record, 'tool_execution');
  let delivered = found && meta.status === 'found' && reply === row.fact;
  if (row.track === 'paragraph') {
    const bound = byId(circuit, step, 'bound');
    const spans = all(realized, 'span').map(id => circuit.get(id));
    const excerpt = circuit.byType('cnl.source_excerpt').find(wire => a(wire, 'lookup') === result?.id
      && a(wire, 'source') === record?.id && a(wire, 'bound') === bound?.id);
    delivered = found && meta.status === 'excerpt_found' && realized?.type === 'cnl.excerpt_result'
      && a(realized, 'text') === reply && a(realized, 'source') === record.id && a(realized, 'bound') === bound?.id
      && a(step, 'subject') === subject.id && a(goal, 'artifact') === 'paragraph'
      && bound?.type === 'plan.output_bound' && a(bound, 'goal') === goal.id
      && a(bound, 'unit') === 'paragraph' && number(bound, 'min') === 1 && number(bound, 'max') === 1
      && linkedReceipt(circuit, excerpt, realized, 'result_to_reply')
      && spans.every(span => span?.type === 'cnl.source_span' && a(span, 'source') === record.id
        && linkedReceipt(circuit, excerpt, span, 'result_to_reply'))
      && validateParagraph(reply, row.fact, spans.map(span => ({
        id: span.id, start: number(span, 'start'), end: number(span, 'end'), text: a(span, 'text'),
      })));
  }
  return { ...reported, exact: true, lexical, clauseScope, delivery: Boolean(delivered),
    complete: Boolean(lexical && clauseScope && delivered) };
}
