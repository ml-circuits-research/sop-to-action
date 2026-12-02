import { attrFirst, attrValues } from '../../../src/core/sop.mjs';

const field = (wire, key) => wire && attrFirst(wire, key);
const byType = (circuit, type) => circuit.byType(type);
const canonical = text => text?.normalize('NFC').toLowerCase();
const stripStop = body => body.endsWith('.') ? body.slice(0, -1) : body;

export function composePrompt(row) {
  return row.parts.join(row.divider ?? ' ');
}

function claimStatuses(row) {
  const [firstSubject, firstPredicate, secondSubject = firstSubject, secondPredicate = firstPredicate] = row.keys;
  const [firstSign, secondSign] = row.polarity;
  const subject = canonical(firstSubject) === canonical(secondSubject) ? 'equal' : 'different';
  const predicate = canonical(firstPredicate) === canonical(secondPredicate) ? 'equal' : 'different';
  const polarity = firstSign === secondSign ? 'equal' : 'different';
  const status = row.expected === 'opposition' ? 'claim_opposition'
    : subject === 'equal' && predicate === 'equal' ? 'claim_agreement' : 'claim_inconclusive';
  return {
    status, first: [firstSubject, firstPredicate, firstSign], second: [secondSubject, secondPredicate, secondSign],
    comparisons: [['subject_test', 'subject_key', subject], ['predicate_test', 'predicate_key', predicate],
      ['polarity_test', 'polarity', polarity]],
  };
}

function validAssertion(circuit, assertion, origin, ordinal, body, expected) {
  if (assertion?.type !== 'plan.claim_assertion') return false;
  const source = circuit.get(field(assertion, 'source'));
  const subject = circuit.get(field(assertion, 'subject'));
  const predicate = circuit.get(field(assertion, 'predicate'));
  const [subjectKey, predicateKey, polarity] = expected;
  return field(assertion, 'turn') === origin?.id && field(assertion, 'ordinal') === String(ordinal)
    && [body, stripStop(body)].includes(field(assertion, 'body'))
    && source?.type === 'syntax.clause' && field(source, 'form') === 'declarative'
    && canonical(field(source, 'verb')) === 'is' && !attrValues(source, 'auxiliary').length
    && (polarity === 'deny' ? attrValues(source, 'negation').length === 1 && canonical(field(source, 'negation')) === 'not'
      : !attrValues(source, 'negation').length)
    && subject?.type === 'syntax.nominal' && field(source, 'subject') === subject.id
    && predicate?.type === 'syntax.nominal' && field(source, 'complement') === predicate.id
    && canonical(field(assertion, 'subject_key')) === canonical(subjectKey)
    && canonical(field(assertion, 'predicate_key')) === canonical(predicateKey)
    && field(assertion, 'polarity') === ({ affirm: 'positive', deny: 'negative' })[polarity];
}

function validComparison(circuit, proof, first, second, [slot, key, status]) {
  const result = circuit.get(field(proof, slot));
  const invocation = circuit.get(field(result, 'activation'));
  const leftValue = field(first, key), rightValue = field(second, key);
  const actualStatus = leftValue === undefined || rightValue === undefined ? 'unavailable'
    : leftValue === rightValue ? 'equal' : 'different';
  return actualStatus === status && result?.type === 'tool.field_comparison' && field(result, 'status') === status
    && field(result, 'left') === first?.id && field(result, 'right') === second?.id && field(result, 'field') === key
    && invocation?.type === 'tool.field_compare'
    && field(invocation, 'left') === first?.id && field(invocation, 'right') === second?.id && field(invocation, 'field') === key
    && attrValues(invocation, 'input').length === 2 && attrValues(invocation, 'input').includes(first?.id)
    && attrValues(invocation, 'input').includes(second?.id);
}

function isCited(reply, first, second) {
  if (typeof reply !== 'string' || !first || !second) return false;
  const firstAt = reply.indexOf(first);
  return firstAt >= 0 && (first === second ? reply.includes(second, firstAt + first.length) : reply.includes(second));
}

export function inspectClaimOpposition(row, { reply, meta, circuit }) {
  const assessments = byType(circuit, 'cnl.claim_assessment');
  const comparisons = byType(circuit, 'tool.field_comparison');
  const assertions = byType(circuit, 'plan.claim_assertion');
  const pairs = byType(circuit, 'plan.claim_pair');
  const status = meta.status;
  if (row.expected === 'abstain') {
    const verifiedAbstention = status === 'unsupported' && !assessments.length && !comparisons.length
      && !assertions.length && !pairs.length;
    return { status, verifiedAbstention, semanticCredit: false, passed: verifiedAbstention };
  }

  const expected = claimStatuses(row);
  const [proof] = assessments;
  const pair = circuit.get(field(proof, 'pair'));
  const first = circuit.get(field(proof, 'first'));
  const second = circuit.get(field(proof, 'second'));
  const origin = circuit.get(field(pair, 'turn'));
  const request = circuit.get(field(pair, 'request'));
  const step = circuit.get(field(proof, 'step'));
  const method = circuit.get(field(step, 'method'));
  const [firstIndex, secondIndex] = row.assertions ?? [0, 1];
  const [chat] = byType(circuit, 'chat.reply');
  const claim1 = field(first, 'body');
  const claim2 = field(second, 'body');
  const renders = byType(circuit, 'cnl.render').filter(wire => attrValues(wire, 'input')[0] === proof?.id);
  const [render] = renders;
  const template = circuit.get(attrValues(render, 'input')[1]);
  const renderBound = renders.length === 1 && attrValues(render, 'input').length === 2
    && template?.type === 'cnl.template' && field(template, 'scope') === 'claims'
    && field(template, 'status') === expected.status;
  const sourceBound = origin?.type === 'turn.input' && field(origin, 'text') === composePrompt(row)
    && validAssertion(circuit, first, origin, 1, row.parts[firstIndex], expected.first)
    && validAssertion(circuit, second, origin, 2, row.parts[secondIndex], expected.second)
    && first.id !== second.id && field(first, 'source') !== field(second, 'source');
  const checkedFields = expected.comparisons.every(test => validComparison(circuit, proof, first, second, test))
    && new Set(expected.comparisons.map(([slot]) => field(proof, slot))).size === comparisons.length
    && comparisons.length === 3;
  const requestBound = request?.type === 'syntax.clause' && field(request, 'form') === 'interrogative'
    && request.id !== field(first, 'source') && request.id !== field(second, 'source')
    && byType(circuit, 'syntax.clause').filter(wire => field(wire, 'form') === 'interrogative').length === 1;
  const methodBound = step?.type === 'plan.claim_step' && method?.type === 'plan.claim_method'
    && field(step, 'pair') === pair?.id && field(step, 'first') === first?.id && field(step, 'second') === second?.id
    && field(method, 'reading') === field(pair, 'reading')
    && field(method, 'subject_field') === 'subject_key' && field(method, 'predicate_field') === 'predicate_key'
    && field(method, 'polarity_field') === 'polarity';
  const firstMissing = [
    ['syntax_to_plan', pairs.length > 0],
    ['plan_refinement', byType(circuit, 'plan.claim_step').length > 0],
    ['plan_to_tool', byType(circuit, 'tool.field_compare').length === 3],
    ['tool_execution', comparisons.length === 3],
    ['result_to_reply', assessments.length === 1],
    ['realization', renderBound && field(chat, 'source') === proof?.id],
  ].find(([, observed]) => !observed)?.[0] ?? null;
  const scoped = pair?.type === 'plan.claim_pair' && pairs.length === 1 && assessments.length === 1
    && field(pair, 'first') === first?.id && field(pair, 'second') === second?.id && field(pair, 'reading') === 'shared_scope';
  const cited = isCited(reply, claim1, claim2) && field(proof, 'first_body') === claim1 && field(proof, 'second_body') === claim2
    && byType(circuit, 'chat.reply').length === 1 && field(chat, 'source') === proof?.id && field(chat, 'text') === reply;
  const semanticCredit = Boolean(sourceBound && requestBound && scoped && methodBound && checkedFields && cited && renderBound
    && status === expected.status && field(proof, 'status') === expected.status && assertions.length === 2);
  return { status, firstMissing, sourceBound: Boolean(sourceBound), requestBound: Boolean(requestBound), scoped: Boolean(scoped),
    methodBound: Boolean(methodBound), renderBound: Boolean(renderBound), checkedFields: Boolean(checkedFields), cited: Boolean(cited), semanticCredit, passed: semanticCredit };
}
