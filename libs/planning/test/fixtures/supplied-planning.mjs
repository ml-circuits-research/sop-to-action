import { readFileSync } from 'node:fs';
import { attrFirst, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { lexicalSpans } from '../../../../src/nlu/lexical-spans.mjs';

const quote = JSON.stringify;
const modals = readFileSync(new URL('../../../../knowledge/preferences/defaults/supplied-directive.sop', import.meta.url), 'utf8');

function alignedEvidence(header, syntax, clauseId, boundary) {
  const sop = syntax.join('\n');
  const grammar = parseSop(sop);
  const clause = grammar.find(({ id }) => id === clauseId);
  const spans = lexicalSpans('turn', header, sop);
  const span = (source, field) => spans.find(wire =>
    attrFirst(wire, 'source') === source && attrFirst(wire, 'field') === field);
  const verbSpan = span(clauseId, 'verb');
  if (!clause || !verbSpan) return { spans, witness: null };
  const verb = attrFirst(clause, 'verb').toLowerCase();
  const subject = attrFirst(clause, 'subject');
  const listener = subject && grammar.find(({ id }) => id === subject);
  const form = attrFirst(clause, 'form');
  let witness = '@witness sem.supplied_directive turn=$turn passage=$passage envelope=$' + boundary
    + ' clause=$' + clauseId + ' verb=' + quote(verb) + ' verb_span=$' + verbSpan.id
    + grammar.filter(wire => wire.type === 'syntax.coordination').map(wire => wire.id).sort()
      .map(id => ' pending_coordination=$' + id).join('');
  if (form === 'imperative') {
    return { spans, witness: witness + ' form=imperative', verb };
  }
  const listenerSpan = span(subject, 'head');
  const modalSpan = span(clauseId, 'auxiliary');
  if (form !== 'interrogative' || !listenerSpan || !modalSpan
    || attrFirst(clause, 'negation') || attrFirst(listener, 'head')?.toLowerCase() !== 'you'
    || attrFirst(listener, 'dependent')) return { spans, witness: null };
  witness += ' form=modal listener=$' + subject + ' listener_span=$' + listenerSpan.id + ' modal_span=$' + modalSpan.id;
  return { spans, witness, verb };
}

export function suppliedPlanningEvidence(header, syntax, clause, purpose) {
  const boundary = 'nlu.envelope.' + purpose;
  const { spans, witness, verb } = alignedEvidence(header, syntax, clause, boundary);
  if (!witness) return [];
  return [
    '@' + boundary + ' nlu.source_envelope purpose=' + purpose + ' directive_role=affirmative_operation verb=' + quote(verb)
      + ' separator=":" max_header=256' + (['reshape', 'edit'].includes(purpose) ? ' family=transform' : ''),
    ...(witness.includes(' form=modal ') ? [modals] : []),
    formatSop(spans),
    witness,
  ];
}
