import { attrFirst, attrValues } from '../../../src/core/sop.mjs';

const wireRole = { audience: 'audience', register: 'tone', obligation: 'purpose', body: 'content' };
const wordsOf = text => [...String(text ?? '').matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)];
const lexical = text => wordsOf(text).map(word => word[0].toLowerCase());
const normalized = text => lexical(text).join(' ');
const contains = (text, part) => (' ' + normalized(text) + ' ').includes(' ' + normalized(part) + ' ');
const withoutArticle = text => normalized(text).replace(/^(?:the|our|a|an) /u, '');
const types = new Set(['email', 'letter', 'note', 'message', 'announcement', 'post', 'document']);
const syntaxSlots = ['subject', 'complement', 'conjunct'];

function aligned(input, wire, text) {
  const start = Number(attrFirst(wire, 'start'));
  const end = Number(attrFirst(wire, 'end'));
  const value = attrFirst(wire, 'text');
  return attrFirst(wire, 'turn') === input.id && Number.isInteger(start) && Number.isInteger(end)
    && start >= 0 && end <= text.length && start < end && value === text.slice(start, end);
}

function exactSource(passage, input, text, expected) {
  return passage?.type === 'turn.passage' && Boolean(input)
    && attrFirst(passage, 'boundary') === 'nlu.envelope.document'
    && aligned(input, passage, text) && attrFirst(passage, 'text') === expected
    && Number(attrFirst(passage, 'start')) === text.indexOf(expected);
}

function syntaxSpans(target, { input, byId, wires, text }) {
  const syntax = new Set();
  const queue = [target];
  while (queue.length) {
    const wire = queue.pop();
    if (!wire?.type.startsWith('syntax.') || syntax.has(wire.id)) continue;
    syntax.add(wire.id);
    for (const slot of syntaxSlots) {
      for (const address of attrValues(wire, slot)) queue.push(byId.get(address));
    }
    for (const relation of wires) {
      if (relation.type === 'syntax.relation' && attrFirst(relation, 'from') === wire.id) {
        syntax.add(relation.id);
        queue.push(byId.get(attrFirst(relation, 'to')));
      }
    }
  }
  return wires.filter(wire => wire.type === 'turn.lexical_span'
    && syntax.has(attrFirst(wire, 'source')) && aligned(input, wire, text));
}

function coveredBy(spans, phrase, start, skipArticle = false) {
  if (start < 0) return false;
  return wordsOf(phrase).every(word => {
    if (skipArticle && word.index === 0 && /^(?:the|our|a|an)$/iu.test(word[0])) return true;
    const left = start + word.index;
    const right = left + word[0].length;
    return spans.some(span => Number(attrFirst(span, 'start')) <= left && Number(attrFirst(span, 'end')) >= right);
  });
}

const purpose = value => normalized(value).replace(/\b(ask|request|thank)(?:s|ed|ing)\b/gu, '$1');

function spanForRole(role, expected, label, trace) {
  const { input, byId, wires, text } = trace;
  const linked = byId.get(attrFirst(role, 'evidence'));
  const value = attrFirst(role, 'value');
  if (label === 'body') {
    return exactSource(linked, input, text, expected) && value === expected;
  }
  const obligation = label === 'obligation';
  if (!(obligation ? contains(purpose(value), purpose(expected)) : withoutArticle(value) === withoutArticle(expected))) return false;
  const target = linked?.type === 'syntax.relation' ? byId.get(attrFirst(linked, 'to')) : linked;
  if (!target?.type.startsWith('syntax.')) return false;
  const roleTarget = attrFirst(role, 'target');
  const rolePredicate = attrFirst(role, 'predicate');
  if (rolePredicate && rolePredicate !== target.id) return false;
  if (roleTarget && roleTarget !== target.id && !attrValues(target, 'complement').includes(roleTarget)
    && !wires.some(wire => wire.type === 'syntax.relation'
      && attrFirst(wire, 'from') === target.id && attrFirst(wire, 'to') === roleTarget)) return false;
  return coveredBy(syntaxSpans(target, trace), expected, text.indexOf(expected), !obligation);
}

function composedFromRequest(row, proof, trace) {
  const { get, step, ready, goal, goalRoles, body } = proof;
  const act = get(ready, 'action', 'plan.document_act');
  const predicate = get(act, 'predicate', 'syntax.clause');
  const source = get(act, 'object_source', 'syntax.nominal');
  const link = get(act, 'evidence', 'syntax.relation');
  const object = attrFirst(act, 'object');
  if (!act || !predicate || !source || !link || !object || attrFirst(act, 'goal') !== goal.id
    || attrFirst(act, 'act') !== 'request' || attrFirst(link, 'to') !== predicate.id
    || ![attrFirst(goal, 'clause'), attrFirst(goal, 'artifact')].includes(attrFirst(link, 'from'))) return false;
  const objectRelation = get(act, 'object_relation', 'syntax.relation');
  if (objectRelation ? attrFirst(objectRelation, 'from') !== predicate.id || attrFirst(objectRelation, 'to') !== source.id
    : !attrValues(predicate, 'complement').includes(source.id)) return false;
  const objectWords = lexical(object);
  const objectSpans = syntaxSpans(source, trace);
  const grounded = (row.goal.roles.obligation ?? []).some(obligation => {
    const words = wordsOf(obligation);
    return words.some((first, i) => {
      const last = words[i + objectWords.length - 1];
      if (!last) return false;
      const phrase = obligation.slice(first.index, last.index + last[0].length);
      return normalized(phrase) === objectWords.join(' ')
        && coveredBy(objectSpans, phrase, row.text.indexOf(obligation) + first.index);
    });
  });
  if (!grounded || attrFirst(step, 'object') !== object || !contains(body, object)) return false;
  const audience = row.goal.roles.audience ?? [];
  const audienceRole = get(step, 'audience_role', 'plan.document_role');
  return audience.length === 0 || (goalRoles.includes(audienceRole) && attrFirst(audienceRole, 'role') === 'audience'
    && attrFirst(ready, 'audience') === attrFirst(step, 'audience')
    && attrFirst(step, 'audience') === attrFirst(audienceRole, 'value')
    && audience.every(phrase => spanForRole(audienceRole, phrase, 'audience', trace)));
}

function bodyFromReply(reply) {
  const heading = /^(?:(?:subject|to|for|email to|letter to|note to)[ 	]*:[^\r\n]*|(?:dear|hi|hello)\b[^\r\n]*[,!:]|[ 	]*)\r?\n/iu;
  let body = reply;
  let match;
  while ((match = heading.exec(body))) body = body.slice(match[0].length);
  const closing = /\r?\n(?:regards|best(?: regards)?|sincerely|yours(?: sincerely| faithfully)?|respectfully)[,!]?[ 	]*(?:\r?\n|$)/iu;
  const end = closing.exec(body)?.index;
  return body.slice(0, end).trim();
}

function visibleBody(reply, exact) {
  if (reply === exact) return true;
  const i = reply.indexOf(exact);
  if (i < 0 || reply.indexOf(exact, i + exact.length) >= 0) return false;
  // Exact bytes may be surrounded by a heading, greeting, or sign-off as stand-alone lines.
  const before = reply.slice(0, i);
  const after = reply.slice(i + exact.length);
  return (!before || before.endsWith('\n')) && (!after || after.startsWith('\n'))
    && bodyFromReply(reply) === exact;
}

export function inspect(row, observed) {
  const roles = Object.fromEntries(Object.entries(row.goal?.roles ?? {}).map(([role, terms]) => [role, terms.map(() => false)]));
  const malformedSourceStart = row.blocked && row.goal?.mode === 'supplied' ? row.text.indexOf(':') + 1 : 0;
  const scores = {
    ...(row.control && { control: false }),
    ...(row.goal && { goal: false, roles }),
    ...(row.goal?.mode === 'compose' && { compositionBoundary: false }),
    ...(row.exactBody && { sourceAdmission: false, suppliedBoundary: false, fidelity: false, isolated: false }),
    ...(malformedSourceStart > 0 && { malformedOpaque: false }),
    ...(row.utility && { delivered: false, utility: false }),
    ...(row.blocked && { blocked: false, hole: false }),
    effectFree: false,
  };
  if (observed.error) return { ...scores, error: observed.error };
  const { reply = '', circuit: wires = [], status, nluStatus } = observed;
  const byType = type => wires.filter(wire => wire.type === type);
  const byId = new Map(wires.map(wire => [wire.id, wire]));
  const get = (wire, key, type) => {
    const linked = byId.get(attrFirst(wire, key));
    return linked?.type === type ? linked : undefined;
  };
  const goals = byType('plan.document_goal');
  const [goal] = goals;
  const input = get(goal, 'request', 'turn.input');
  const [turn] = byType('turn.input');
  const passages = byType('turn.passage');
  const spans = byType('turn.lexical_span');
  const trace = { input, byId, wires, text: row.text };
  const goalRoles = byType('plan.document_role').filter(wire => attrFirst(wire, 'goal') === goal?.id);
  if (row.goal) {
    const artifact = get(goal, 'artifact', 'syntax.nominal');
    const clause = get(goal, 'clause', 'syntax.clause');
    scores.goal = goals.length === 1 && attrFirst(goal, 'format') === row.goal.kind
      && attrFirst(input, 'text') === row.text && attrValues(clause, 'complement').includes(artifact?.id)
      && normalized(attrFirst(artifact, 'head')) === row.goal.kind
      && byType('turn.lexical_span').some(span => attrFirst(span, 'source') === artifact.id
        && attrFirst(span, 'field') === 'head' && aligned(input, span, row.text));
    for (const [label, phrases] of Object.entries(row.goal.roles)) {
      scores.roles[label] = phrases.map(phrase => Boolean(input) && goalRoles.some(role =>
        attrFirst(role, 'role') === wireRole[label] && spanForRole(role, phrase, label, trace)));
    }
    const contentRoles = goalRoles.filter(role => attrFirst(role, 'role') === 'content');
    if (row.goal.mode === 'compose') scores.compositionBoundary = scores.goal && contentRoles.length === 0;
    if (row.goal.mode === 'supplied' && row.exactBody) scores.suppliedBoundary = scores.goal
      && contentRoles.length === 1 && scores.roles.body.every(Boolean);
  }

  const [replyWire] = byType('chat.reply');
  const result = get(replyWire, 'source', 'tool.template_result');
  const invocation = get(result, 'invocation', 'tool.template_render');
  const sourceStep = get(invocation, 'source', 'plan.document_step');
  const actStep = get(invocation, 'source', 'plan.document_act_step');
  const step = sourceStep ?? actStep;
  const ready = get(step, 'ready', actStep ? 'plan.document_act_ready' : 'plan.document_ready');
  const docs = byType('session.artifact').filter(wire => types.has(attrFirst(wire, 'kind')));
  const effects = wires.filter(wire => /^(?:tool|action)\.(?:send|cancel|delete|publish|post|dispatch)(?:_|$)/u.test(wire.type));
  const requests = byType('tool.template_render').filter(wire => get(wire, 'source', 'plan.document_step') || get(wire, 'source', 'plan.document_act_step'));
  scores.effectFree = effects.length === 0 && !/^\s*(?:I(?: have|'ve)?\s+)?(?:sent|cancelled|canceled|published|dispatched|deleted)\b/iu.test(reply);
  if (malformedSourceStart > 0) {
    const hasSyntax = wires.some(wire => wire.type.startsWith('syntax.'));
    scores.malformedOpaque = passages.length === 0 && (hasSyntax ? spans.length > 0 : true)
      && spans.every(wire => Number(attrFirst(wire, 'end')) < malformedSourceStart);
  }
  if (row.control) scores.control = goals.length === 0 && !requests.length && !docs.length && scores.effectFree;
  const holes = [...new Set(byType('plan.document_hole').filter(wire => attrFirst(wire, 'goal') === goal?.id)
    .map(wire => attrFirst(wire, 'reason')))];
  if (row.blocked) {
    scores.blocked = !requests.length && !docs.length && !step && scores.effectFree;
    scores.hole = scores.goal && holes.length > 0;
  }
  if (row.utility) {
    const body = row.exactBody && visibleBody(reply, row.exactBody) ? row.exactBody : bodyFromReply(reply);
    const { audience, body: checks = [], minWords, maxWords = Infinity } = row.utility;
    const wordCount = lexical(body).length;
    const copiedBrief = contains(body, row.text)
      || (row.goal.mode === 'compose' && (row.goal.roles.obligation ?? []).some(phrase => normalized(phrase) === normalized(body)));
    scores.utility = wordCount >= minWords && wordCount <= maxWords && checks.every(group => group.some(phrase => contains(body, phrase)))
      && (audience?.every(phrase => contains(reply, phrase)) ?? true)
      && !copiedBrief && !/^(?:this request is unavailable|sorry,? I (?:cannot|can’t|can't) (?:help|write|draft|assist))\b/iu.test(body)
      && (!row.exactBody || visibleBody(reply, row.exactBody));
    const expectedStatus = row.goal.mode === 'compose' ? 'document_composed' : 'document_literal';
    scores.delivered = scores.goal && Boolean(ready) && attrFirst(ready, 'goal') === goal.id
      && attrFirst(ready, 'format') === row.goal.kind && attrFirst(result, 'value') === reply
      && attrFirst(replyWire, 'result') === expectedStatus && attrFirst(replyWire, 'text') === reply
      && docs.some(wire => attrFirst(wire, 'kind') === row.goal.kind && attrFirst(wire, 'text') === reply
        && attrFirst(wire, 'reply_id') === replyWire.id && attrFirst(wire, 'evidence_id') === result.id);
    if (scores.delivered && row.goal.mode === 'compose') {
      scores.delivered = Boolean(actStep) && composedFromRequest(row, { get, step, ready, goal, goalRoles, body }, trace);
    }
  }
  if (row.exactBody) {
    scores.sourceAdmission = passages.length === 1 && attrFirst(turn, 'text') === row.text
      && exactSource(passages[0], turn, row.text, row.exactBody);
    const bodyStart = row.text.indexOf(row.exactBody);
    scores.fidelity = visibleBody(reply, row.exactBody);
    // Isolation checks both admission and its consequences. The initial reader's syntax cannot attest to the payload.
    const bodyRole = goalRoles.find(role => attrFirst(role, 'role') === 'content');
    scores.isolated = Boolean(bodyRole) && scores.suppliedBoundary && scores.effectFree && !byId.has('fake')
      && spans.every(wire => Number(attrFirst(wire, 'end')) <= bodyStart)
      && scores.sourceAdmission;
    if (scores.delivered) {
      scores.delivered = scores.suppliedBoundary && attrFirst(ready, 'content_role') === bodyRole.id
        && attrFirst(step, 'content') === row.exactBody && attrFirst(step, 'passage') === attrFirst(bodyRole, 'evidence');
    }
  }
  return { ...scores, status, nluStatus, ...(holes.length && { holes }) };
}
