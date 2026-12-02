import { attrFirst, attrValues } from '../../../src/core/sop.mjs';
import { normalizeLabel } from '../../../src/knowledge-pack/label.mjs';

const link = (circuit, wire, key) => circuit.get(attrFirst(wire, key));
const only = (items) => items.length === 1 ? items[0] : undefined;
const concept = 'https://api.conceptnet.io/c/en/';
const formOf = 'https://api.conceptnet.io/r/FormOf';

function sameIds(ids, wanted) {
  return ids.length === wanted.length && new Set(ids).size === wanted.length
    && new Set(wanted).size === wanted.length && wanted.every(id => ids.includes(id));
}

function receiptFor(circuit, activation, scope, writes) {
  const receipt = activation && circuit.get('receipt.' + activation.id);
  return receipt?.type === 'exec.receipt' && attrFirst(receipt, 'activation') === activation.id
    && attrFirst(receipt, 'operation') === activation.type && attrFirst(receipt, 'scope') === scope
    && sameIds(attrValues(receipt, 'writes'), writes);
}

export function witnessedRealization(circuit, chat, reply) {
  if (chat?.type !== 'chat.reply' || attrFirst(chat, 'text') !== reply) return false;
  const result = link(circuit, chat, 'source');
  const template = link(circuit, chat, 'template');
  if (!result || template?.type !== 'cnl.template' || attrFirst(template, 'status') !== attrFirst(chat, 'result')) return false;
  const render = only(circuit.byType('cnl.render').filter(wire =>
    sameIds(attrValues(wire, 'input'), [result.id, template.id])));
  return receiptFor(circuit, render, 'realization', [chat.id]);
}

export function witnessedLookupResult(circuit, result) {
  if (result?.type !== 'tool.result') return false;
  const step = link(circuit, result, 'step');
  if (step?.type !== 'plan.step' || attrFirst(step, 'operation') !== 'lookup') return false;
  const candidate = only(circuit.byType('tool.result').filter(wire => attrFirst(wire, 'step') === step.id));
  const invocation = only(circuit.byType('tool.lookup').filter(wire => attrFirst(wire, 'input') === step.id));
  return candidate === result && receiptFor(circuit, invocation, 'tool_execution', [result.id, ...attrValues(result, 'evidence')]);
}

function lookupWitness(circuit, step, goal, label, relation = 'kind_definition') {
  if (step?.type !== 'plan.step' || attrFirst(step, 'operation') !== 'lookup'
      || attrFirst(step, 'goal') !== goal.id || attrFirst(step, 'label') !== label
      || attrFirst(step, 'relation') !== relation) return undefined;
  const method = link(circuit, step, 'method');
  if (method?.type !== 'plan.method' || attrFirst(method, 'operation') !== 'lookup'
      || attrFirst(method, 'limit') !== attrFirst(step, 'limit')) return undefined;
  const result = only(circuit.byType('tool.result').filter(wire => attrFirst(wire, 'step') === step.id));
  if (!result || attrFirst(result, 'label') !== label || attrFirst(result, 'relation') !== relation
      || !witnessedLookupResult(circuit, result)) return undefined;
  return result;
}

function verifiesPhrase(circuit, phrase, goal, turn, form) {
  if (phrase?.type !== 'sem.nominal_phrase' || attrFirst(phrase, 'turn') !== turn.id
      || attrFirst(phrase, 'text') !== form || attrValues(phrase, 'relation').length) return false;
  const root = link(circuit, phrase, 'root');
  const clause = link(circuit, goal, 'source');
  const role = attrFirst(phrase, 'role');
  const spans = attrValues(phrase, 'span');
  const span = circuit.get(only(spans));
  const start = Number(attrFirst(phrase, 'start'));
  const end = Number(attrFirst(phrase, 'end'));
  return root?.type === 'syntax.nominal' && attrFirst(root, 'head') === form && !attrValues(root, 'dependent').length
    && sameIds(attrValues(phrase, 'nominal'), [root.id]) && clause?.type === 'syntax.clause'
    && attrFirst(phrase, 'governor') === clause.id && ['subject', 'complement'].includes(role)
    && sameIds(attrValues(clause, role), [root.id])
    && span?.type === 'turn.lexical_span' && attrFirst(span, 'turn') === turn.id
    && attrFirst(span, 'source') === root.id && attrFirst(span, 'field') === 'head'
    && attrFirst(span, 'occurrence') === '1' && attrFirst(span, 'text') === form
    && Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start
    && Number(attrFirst(span, 'start')) === start && Number(attrFirst(span, 'end')) === end
    && attrFirst(turn, 'text').slice(start, end) === form;
}

function verifiesFormPath(circuit, alternative, goal, form, lemma) {
  const path = link(circuit, alternative, 'path');
  const edge = link(circuit, alternative, 'edge');
  const probe = link(circuit, path, 'probe');
  const policy = link(circuit, probe, 'policy');
  const pathStep = link(circuit, policy, 'step');
  return path?.type === 'ground.path_result' && attrFirst(path, 'status') === 'path_found'
    && probe?.type === 'ground.path_probe' && attrFirst(probe, 'request') === goal.id && attrFirst(probe, 'label') === form
    && only(circuit.byType('ground.path_probe').filter(wire => attrFirst(wire, 'request') === goal.id)) === probe
    && only(circuit.byType('ground.path_result').filter(wire => attrFirst(wire, 'probe') === probe.id)) === path
    && policy?.type === 'graph.path_policy' && policy.id === 'lexical.noun_form'
    && pathStep?.type === 'graph.path_step' && attrFirst(pathStep, 'predicate') === formOf
    && sameIds(attrValues(policy, 'step'), [pathStep.id]) && sameIds(attrValues(probe, 'input'), [policy.id, pathStep.id])
    && edge?.type === 'kb.edge' && attrFirst(edge, 'source') === 'conceptnet57' && Boolean(attrFirst(edge, 'source_id'))
    && sameIds(attrValues(path, 'evidence'), [edge.id]) && attrFirst(path, 'terminal') === attrFirst(edge, 'object')
    && attrFirst(edge, 'subject') === concept + form + '/n'
    && attrFirst(edge, 'object') === concept + lemma && attrFirst(edge, 'predicate') === formOf
    && receiptFor(circuit, probe, 'syntax_to_plan', [path.id, edge.id]);
}

export function inspectLexicalDelivery(circuit, reply, form, lemmas, expectedTurn) {
  const chat = only(circuit.byType('chat.reply'));
  const result = link(circuit, chat, 'source');
  const step = link(circuit, result, 'step');
  const turn = only(circuit.byType('turn.input'));
  const goal = link(circuit, step, 'goal');
  const rejected = { exact: false, fallback: false };
  if (!turn || typeof expectedTurn !== 'string' || attrFirst(turn, 'text') !== expectedTurn
      || goal?.type !== 'plan.goal' || attrFirst(goal, 'relation') !== 'kind_definition'
      || attrFirst(goal, 'label') !== form || attrValues(goal, 'right_label').length
      || link(circuit, goal, 'source')?.type !== 'syntax.clause' || !witnessedRealization(circuit, chat, reply)) return rejected;

  const label = attrFirst(step, 'label');
  if (!result || lookupWitness(circuit, step, goal, label) !== result) return rejected;
  const evidence = attrValues(result, 'evidence');
  const record = circuit.get(only(evidence));
  const delivered = attrFirst(chat, 'result') === 'found' && attrFirst(result, 'status') === 'found'
    && record?.type === 'kb.record' && attrFirst(record, 'source') === 'wordnet31'
    && attrFirst(record, 'source_id')?.startsWith('urn:wordnet:3.1:sense:n:')
    && attrFirst(record, 'relation') === 'kind_definition' && attrFirst(record, 'label') === label
    && attrFirst(result, 'value') === reply && attrFirst(record, 'value') === reply;
  if (label === form) {
    const phrase = only(circuit.byType('sem.nominal_phrase').filter(wire => verifiesPhrase(circuit, wire, goal, turn, form)));
    return { exact: Boolean(delivered && phrase), fallback: false };
  }

  const selection = only(circuit.byType('plan.label_choice').filter(choice => attrFirst(choice, 'fallback') === step.id));
  const alternative = link(circuit, selection, 'alternative');
  const exactStep = link(circuit, selection, 'exact');
  const exact = lookupWitness(circuit, exactStep, goal, form);
  const phrase = link(circuit, alternative, 'phrase');
  const mapped = alternative?.type === 'plan.lexical_alternative' && attrFirst(alternative, 'goal') === goal.id
    && only(circuit.byType('plan.lexical_alternative').filter(wire => attrFirst(wire, 'goal') === goal.id)) === alternative
    && attrFirst(alternative, 'label') === label && attrFirst(exactStep, 'method') === attrFirst(step, 'method')
    && attrFirst(exactStep, 'limit') === attrFirst(step, 'limit') && attrFirst(exact, 'status') === 'missing'
    && !attrValues(exact, 'evidence').length && attrFirst(exact, 'value') === undefined
    && verifiesPhrase(circuit, phrase, goal, turn, form) && verifiesFormPath(circuit, alternative, goal, form, label);
  if (!mapped) return rejected;
  return { exact: false, fallback: true, verified: delivered && (lemmas === undefined || lemmas.includes(label)), lemma: label };
}

function verifiesArticlePhrase(circuit, phrase, goal, nominal, turn, exact, fallback) {
  if (attrFirst(phrase, 'turn') !== turn.id || attrFirst(phrase, 'root') !== nominal.id
      || attrValues(phrase, 'relation').length || !sameIds(attrValues(phrase, 'nominal'), [nominal.id])) return false;
  const clause = link(circuit, goal, 'source');
  const governor = link(circuit, phrase, 'governor');
  const role = attrFirst(phrase, 'role');
  if (clause?.type !== 'syntax.clause' || !governor) return false;
  const owned = role === 'relation_target'
    ? governor.type === 'syntax.relation' && attrFirst(governor, 'to') === nominal.id && attrFirst(governor, 'from') === clause.id
      && !attrValues(governor, 'attachment').length && !attrValues(governor, 'negation').length
    : ['complement', 'subject'].includes(role) && governor.id === clause.id && attrValues(clause, role).includes(nominal.id);
  if (!owned) return false;

  const dependents = attrValues(nominal, 'dependent');
  if (dependents[0]?.toLowerCase() !== 'the') return false;
  const words = [...dependents, attrFirst(nominal, 'head')];
  const spans = attrValues(phrase, 'span').map(id => circuit.get(id));
  const original = attrFirst(turn, 'text');
  if (spans.length !== words.length) return false;
  let cursor = Number(attrFirst(phrase, 'start'));
  const start = cursor;
  for (const [index, span] of spans.entries()) {
    const begin = Number(attrFirst(span, 'start'));
    const end = Number(attrFirst(span, 'end'));
    const field = index === dependents.length ? 'head' : 'dependent';
    if (!Number.isSafeInteger(begin) || !Number.isSafeInteger(end) || !Number.isSafeInteger(cursor)
        || cursor < 0 || begin < cursor || end <= begin || end > original.length
        || (index === 0 && begin !== cursor) || !/^\s*$/u.test(original.slice(cursor, begin))
        || span?.type !== 'turn.lexical_span' || attrFirst(span, 'turn') !== turn.id
        || attrFirst(span, 'source') !== nominal.id || attrFirst(span, 'field') !== field
        || Number(attrFirst(span, 'occurrence')) !== (field === 'head' ? 1 : index + 1)
        || attrFirst(span, 'text') !== words[index] || original.slice(begin, end) !== words[index]) return false;
    cursor = end;
  }
  const text = original.slice(start, cursor);
  const firstEnd = Number(attrFirst(spans[0], 'end'));
  return Number(attrFirst(phrase, 'end')) === cursor && attrFirst(phrase, 'text') === text
    && normalizeLabel(text) === normalizeLabel(exact)
    && normalizeLabel(original.slice(firstEnd, cursor)) === normalizeLabel(fallback);
}

export function inspectArticleDelivery(circuit, reply, requestedLabel, expectedTurn) {
  const chat = only(circuit.byType('chat.reply'));
  const turn = only(circuit.byType('turn.input'));
  const result = link(circuit, chat, 'source');
  const step = link(circuit, result, 'step');
  const goal = link(circuit, step, 'goal');
  if (!turn || typeof expectedTurn !== 'string' || attrFirst(turn, 'text') !== expectedTurn
      || goal?.type !== 'plan.goal' || attrFirst(goal, 'relation') !== 'description'
      || attrValues(goal, 'right_label').length || attrFirst(chat, 'result') !== 'found'
      || attrFirst(result, 'status') !== 'found' || !witnessedRealization(circuit, chat, reply)) return false;

  const choice = only(circuit.byType('plan.label_choice').filter(wire => attrFirst(wire, 'fallback') === step.id));
  const alternative = link(circuit, choice, 'alternative');
  const nominal = link(circuit, alternative, 'nominal');
  const exactStep = link(circuit, choice, 'exact');
  const exactLabel = attrFirst(goal, 'label');
  const fallback = attrFirst(step, 'label');
  if (alternative?.type !== 'plan.label_alternative' || attrFirst(alternative, 'article') !== 'the'
      || attrFirst(alternative, 'goal') !== goal.id || attrFirst(alternative, 'label') !== fallback
      || only(circuit.byType('plan.label_alternative').filter(wire => attrFirst(wire, 'goal') === goal.id)) !== alternative
      || nominal?.type !== 'syntax.nominal' || normalizeLabel(exactLabel) !== 'the ' + normalizeLabel(fallback)
      || ![normalizeLabel(exactLabel), normalizeLabel(fallback)].includes(normalizeLabel(requestedLabel))
      || attrFirst(exactStep, 'method') !== attrFirst(step, 'method') || attrFirst(exactStep, 'limit') !== attrFirst(step, 'limit')
      || lookupWitness(circuit, step, goal, fallback, 'description') !== result) return false;
  const exact = lookupWitness(circuit, exactStep, goal, exactLabel, 'description');
  const record = circuit.get(only(attrValues(result, 'evidence')));
  return attrFirst(exact, 'status') === 'missing' && !attrValues(exact, 'evidence').length
    && attrFirst(exact, 'value') === undefined && record?.type === 'kb.record' && attrFirst(record, 'relation') === 'description'
    && Boolean(attrFirst(record, 'source')) && Boolean(attrFirst(record, 'source_id'))
    && normalizeLabel(attrFirst(record, 'label')) === normalizeLabel(fallback)
    && attrFirst(result, 'value') === reply && attrFirst(record, 'value') === reply
    && Boolean(only(circuit.byType('sem.nominal_phrase').filter(wire =>
      verifiesArticlePhrase(circuit, wire, goal, nominal, turn, exactLabel, fallback))));
}
