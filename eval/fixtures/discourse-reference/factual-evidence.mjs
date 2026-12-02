import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst, attrValues } from '../../../src/core/sop.mjs';

const strictOne = rows => rows.length === 1 ? rows[0] : undefined;
const byType = (turn, type) => turn?.circuit.byType(type) ?? [];
const linked = (turn, wire, port) => turn?.circuit.get(attrFirst(wire, port));
const entity = label => 'http://www.wikidata.org/entity/fixture-' + encodeURIComponent(label);
const predicate = relation => 'http://www.wikidata.org/prop/direct/' + { capital: 'P36', currency: 'P38' }[relation];
const evidenceId = fact => 'discourse.fixture.' + fact.id;

export function fixtureStore(facts) {
  const circuit = new Circuit(), aliases = new Map();
  const records = [], edges = [];
  for (const fact of facts) {
    const { label, relation, value } = fact;
    const provenance = { source: 'discourse-fixture', source_id: fact.id };
    if (relation === 'description') {
      records.push(circuit.makeWire(evidenceId(fact), 'kb.record', { label, relation, value, ...provenance },
        { label: 'string', value: 'string', source_id: 'string' }));
    } else {
      const subject = entity(label), object = entity(value);
      edges.push(circuit.makeWire(evidenceId(fact), 'kb.edge', { subject, object, predicate: predicate(relation), ...provenance },
        { subject: 'string', object: 'string', predicate: 'string', source_id: 'string' }));
      aliases.set(subject, [subject, label, true]);
      aliases.set(object, [object, value, true]);
    }
  }
  return { storage: 'memory', records, edges, aliases: [...aliases.values()] };
}

export function validateFacts(facts, rows) {
  const byId = new Map();
  for (const { id, label, relation, value } of facts) {
    if (typeof id !== 'string' || byId.has(id) || !label || !value
      || !['description', 'capital', 'currency'].includes(relation)) throw new Error('Invalid controlled fact ' + id);
    byId.set(id, { id, label, relation, value });
  }
  for (const row of rows) {
    const fact = byId.get(row.lookup);
    if (row.expected === 'bound') {
      if (!fact || fact.relation === 'description' || row.targets[0].mention.text !== fact.label
        || !facts.some(item => item.label === fact.label && item.relation === 'description')) {
        throw new Error('Unanchored factual lookup ' + row.id);
      }
    } else if (row.lookup) throw new Error('Unexpected lookup expectation ' + row.id);
  }
  return byId;
}

function exactSpan(turn, wire, gold, original) {
  const input = linked(turn, wire, 'turn');
  return wire?.type === 'turn.lexical_span' && input?.type === 'turn.input' && attrFirst(input, 'text') === original
    && Number(attrFirst(wire, 'start')) === gold.start && Number(attrFirst(wire, 'end')) === gold.end
    && attrFirst(wire, 'text') === gold.text;
}

function matchesMention(row, turn, mention) {
  const span = linked(turn, mention, 'span');
  const nominal = linked(turn, mention, 'nominal');
  return exactSpan(turn, span, row.referring, row.turns[row.referring.turn])
    && nominal?.type === 'syntax.nominal' && attrFirst(span, 'source') === nominal.id
    && attrFirst(mention, 'token') === row.referring.text;
}

function delivered(turn) {
  return linked(turn, strictOne(byType(turn, 'chat.reply')), 'source');
}

function ownedBy(turn, clause, nominal) {
  return ['subject', 'complement'].some(port => attrValues(clause, port).includes(nominal))
    || byType(turn, 'syntax.relation').some(edge => attrFirst(edge, 'from') === clause.id
      && attrFirst(edge, 'to') === nominal);
}

function verifiedAntecedent(row, history, gold, label, focus, facts) {
  const previous = history[gold.turn], result = delivered(previous);
  const step = linked(previous, result, 'step'), goal = linked(previous, step, 'goal');
  const clause = linked(previous, goal, 'source');
  const doc = facts.find(fact => fact.label === label && fact.relation === 'description');
  const evidence = previous?.circuit.get(doc && evidenceId(doc));
  if (focus?.type !== 'session.focus' || attrFirst(focus, 'kind') !== 'description'
    || attrFirst(focus, 'entity') !== label || attrFirst(focus, 'turn') !== String(gold.turn + 1)
    || attrFirst(focus, 'result_id') !== result?.id || result?.type !== 'tool.result'
    || attrFirst(result, 'label') !== label || attrFirst(result, 'relation') !== 'description'
    || attrFirst(result, 'status') !== 'found' || clause?.type !== 'syntax.clause'
    || attrFirst(goal, 'label') !== label || evidence?.type !== 'kb.record'
    || attrFirst(evidence, 'source_id') !== doc?.id || attrFirst(evidence, 'value') !== doc?.value
    || attrValues(result, 'evidence').join() !== evidence.id) return false;

  const original = row.turns[gold.turn];
  const spansByNominal = new Map();
  for (const wire of byType(previous, 'turn.lexical_span')) {
    const nominal = attrFirst(wire, 'source');
    const start = Number(attrFirst(wire, 'start')), end = Number(attrFirst(wire, 'end'));
    if (start < gold.start || end > gold.end || !ownedBy(previous, clause, nominal)
      || previous.circuit.get(nominal)?.type !== 'syntax.nominal'
      || !exactSpan(previous, wire, { start, end, text: original.slice(start, end) }, original)) continue;
    const spans = spansByNominal.get(nominal) ?? [];
    spans.push([start, end]);
    spansByNominal.set(nominal, spans);
  }
  return [...spansByNominal.values()].some(spans => {
    let last = gold.start;
    for (const [start, end] of spans.toSorted((left, right) => left[0] - right[0])) {
      if (/\S/u.test(original.slice(last, start))) return false;
      last = Math.max(last, end);
    }
    return last === gold.end;
  });
}

function verifyLookup(turn, reference, fact) {
  const statement = delivered(turn);
  const result = linked(turn, statement, 'result');
  const step = linked(turn, result, 'step');
  const goal = linked(turn, step, 'goal');
  const property = linked(turn, goal, 'property_nominal');
  const governor = linked(turn, reference, 'governor');
  const role = attrFirst(reference, 'binding');
  const mention = linked(turn, reference, 'mention');
  const ownsProperty = role === 'possessive_role'
    ? governor?.type === 'syntax.clause' && attrFirst(goal, 'source') === governor.id
      && attrFirst(mention, 'nominal') === property?.id
    : role === 'prepositional_object' && governor?.type === 'syntax.relation'
      && attrFirst(governor, 'from') === property?.id && attrFirst(governor, 'to') === attrFirst(mention, 'nominal');
  const call = strictOne(byType(turn, 'tool.graph_lookup'));
  const receipt = turn.circuit.get(call && 'receipt.' + call.id);
  const evidence = turn.circuit.get(evidenceId(fact));
  const checked = statement?.type === 'cnl.property_statement' && turn.meta.status === 'found'
    && attrFirst(statement, 'entity') === fact.label && attrFirst(statement, 'attribute') === fact.relation
    && attrFirst(statement, 'value') === fact.value && turn.reply.includes(fact.value)
    && result?.type === 'tool.result' && attrFirst(result, 'status') === 'found'
    && attrFirst(result, 'label') === fact.label && attrFirst(result, 'relation') === fact.relation
    && attrFirst(result, 'value') === fact.value && attrFirst(result, 'term') === entity(fact.value)
    && goal?.type === 'plan.goal' && attrFirst(goal, 'property_source') === reference?.id
    && ownsProperty && property?.type === 'syntax.nominal' && attrFirst(property, 'head') === fact.relation
    && attrFirst(goal, 'label') === fact.label && attrFirst(goal, 'relation') === fact.relation
    && step?.type === 'plan.step' && attrFirst(step, 'predicate') === predicate(fact.relation)
    && attrFirst(call, 'input') === step.id && receipt?.type === 'exec.receipt'
    && evidence?.type === 'kb.edge' && attrFirst(evidence, 'predicate') === predicate(fact.relation)
    && attrFirst(evidence, 'subject') === entity(fact.label) && attrFirst(evidence, 'object') === entity(fact.value)
    && attrFirst(evidence, 'source_id') === fact.id && attrValues(result, 'evidence').join() === evidence.id
    && [evidence.id, result.id].every(id => attrValues(receipt, 'writes').includes(id));
  return Boolean(checked);
}

function currentTurnBinding(row, turn, reference, state, basis, candidate) {
  const input = strictOne(byType(turn, 'turn.input'));
  const context = strictOne(byType(turn, 'turn.context'));
  const mention = linked(turn, reference, 'mention');
  const site = linked(turn, reference, 'site');
  const license = strictOne(byType(turn, 'sem.candidate_license').filter(wire =>
    attrFirst(wire, 'mention') === mention?.id && attrFirst(wire, 'candidate') === candidate?.id));
  const span = linked(turn, mention, 'span');
  const focus = linked(turn, candidate, 'evidence');
  const governor = linked(turn, site, 'governor');
  const binding = attrFirst(site, 'binding');
  const nominal = attrFirst(mention, 'nominal');
  const ownsOccurrence = binding === 'possessive_role' && governor?.type === 'syntax.clause'
    && ['subject', 'complement'].some(key => attrValues(governor, key).includes(nominal))
    || binding === 'prepositional_object' && governor?.type === 'syntax.relation' && attrFirst(governor, 'to') === nominal;
  return Boolean(input && context && site?.type === 'sem.reference_site' && license && ownsOccurrence
    && attrFirst(reference, 'context') === context.id
    && Number(attrFirst(context, 'number')) === row.referring.turn + 1
    && Number(attrFirst(focus, 'turn')) === row.referring.turn
    && [mention, span, site, license, candidate, reference, basis, state].every(wire => attrFirst(wire, 'turn') === input.id)
    && attrFirst(basis, 'span') === span.id && attrFirst(site, 'mention') === mention.id
    && attrFirst(reference, 'governor') === governor.id && attrFirst(reference, 'binding') === binding);
}

export function inspectSemantic(row, history, facts = [], fact) {
  const turn = history[row.referring.turn];
  const mentions = byType(turn, 'sem.mention');
  const exactMentions = mentions.filter(mention => matchesMention(row, turn, mention));
  const mentionIds = new Set(exactMentions.map(mention => mention.id));
  const references = byType(turn, 'sem.reference');
  const matched = references.filter(reference => mentionIds.has(attrFirst(reference, 'mention')));
  const states = byType(turn, 'sem.resolution_state').filter(state => mentionIds.has(attrFirst(state, 'mention')));
  const state = strictOne(states);
  const stateStatus = attrFirst(state, 'status') ?? null;
  const basis = linked(turn, state, 'basis');
  const basisIds = attrValues(basis, 'candidate');
  const reportedIds = attrValues(state, 'candidate').toSorted();
  const supportedState = basis?.type === 'sem.candidate_set' && attrFirst(basis, 'mention') === attrFirst(state, 'mention')
    && new Set(basisIds).size === basisIds.length && basisIds.length === reportedIds.length
    && basisIds.toSorted().every((id, index) => id === reportedIds[index]);
  const candidates = byType(turn, 'sem.reference_candidate').filter(candidate => mentionIds.has(attrFirst(candidate, 'mention')));
  const verifiedCandidate = (candidate, target, entityLabel) => {
    const focus = linked(turn, candidate, 'evidence');
    const mention = linked(turn, candidate, 'mention');
    return target?.kind === 'text' && attrFirst(candidate, 'entity') === entityLabel
      && attrFirst(candidate, 'origin') === 'previous_description'
      && attrFirst(candidate, 'span') === attrFirst(mention, 'span')
      && target.mention.turn < row.referring.turn
      && verifiedAntecedent(row, history, target.mention, entityLabel, focus, facts);
  };
  const reference = strictOne(matched);
  const choice = linked(turn, reference, 'candidate');
  const goodBound = row.expected === 'bound' && Boolean(fact) && exactMentions.length === 1 && references.length === 1 && matched.length === 1
    && supportedState && stateStatus === 'bound' && attrFirst(state, 'reference') === reference?.id
    && basisIds.length === 1 && basisIds[0] === choice?.id
    && choice?.type === 'sem.reference_candidate' && attrFirst(choice, 'mention') === attrFirst(reference, 'mention')
    && attrFirst(choice, 'evidence') === attrFirst(reference, 'focus') && attrFirst(reference, 'entity') === fact.label
    && verifiedCandidate(choice, row.targets[0], fact.label);
  const goodAmbiguous = row.expected === 'ambiguous' && supportedState && stateStatus === 'ambiguous'
    && !references.length && candidates.length === row.targets.length
    && attrValues(state, 'candidate').toSorted().join() === candidates.map(candidate => candidate.id).toSorted().join()
    && row.targets.every(target => candidates.filter(candidate => verifiedCandidate(candidate, target, target.mention.text)).length === 1);
  const contextualLookup = byType(turn, 'tool.lookup').length + byType(turn, 'tool.graph_lookup').length;
  const downstream = fact && turn ? verifyLookup(turn, reference, fact) : null;
  return {
    referent: goodBound ? 'bound_verified' : goodAmbiguous ? 'ambiguous_verified'
      : references.length ? 'bound_unverified' : stateStatus === 'ambiguous' ? 'ambiguous_unverified'
        : exactMentions.length ? 'mention_only' : 'unobservable',
    semanticCredit: goodBound || goodAmbiguous,
    currentTurnBindingVerified: Boolean(goodBound && currentTurnBinding(row, turn, reference, state, basis, choice)),
    exactMentions: exactMentions.length,
    stateStatus,
    resolutionStates: byType(turn, 'sem.resolution_state').map(wire => attrFirst(wire, 'status')),
    totalMentions: mentions.length,
    candidates: candidates.length,
    contextualLookup,
    downstream,
    jointCredit: Boolean(goodBound && downstream),
    emptyAbstention: !mentions.length && !references.length && !contextualLookup && turn?.meta.status === 'unsupported',
  };
}
