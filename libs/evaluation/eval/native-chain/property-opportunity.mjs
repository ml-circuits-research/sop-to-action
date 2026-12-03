import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues as values, parseSop } from '../../../kernel/src/sop.mjs';
import { nativePropertyLookup, selectNativeProperties } from '../../../semantics/src/native-property-catalog.mjs';

const knowledge = name => parseSop(readFileSync(new URL('../../../../knowledge/' + name + '.sop', import.meta.url), 'utf8'));
const shapePolicies = ['catalog', 'extended-shapes'].flatMap(name => knowledge('stages/native-relation-evidence/' + name))
  .filter(wire => wire.type === 'sem.native_relation_policy');
const referenceHeads = new Set(knowledge('stages/participant-options/catalog')
  .filter(wire => ['sem.participant_excluded_heads', 'sem.participant_reference_form'].includes(wire.type))
  .flatMap(wire => values(wire, 'head').map(head => head.toLowerCase())));
const lookupPolicy = nativePropertyLookup();
const [graphWindow] = knowledge('preferences/defaults/native-graph-budget');
const edgeLimit = Number(field(graphWindow, 'edges'));

function nominalLabel(wire, article) {
  const parts = values(wire, 'dependent');
  const leading = parts[0]?.toLowerCase() === article ? parts.slice(1) : parts;
  return [...leading, field(wire, 'head')].join(' ');
}

function addPairs(opportunities, clause, demand, circuit, relations, clauses) {
  for (const policy of shapePolicies) {
    const questionPort = field(demand, 'port');
    const slots = values(policy, 'slot');
    if (!slots.includes(questionPort)) continue;
    const topicPort = slots.find(slot => slot !== questionPort);
    if (values(clause, topicPort).length !== 1 || values(clause, questionPort).length !== 1
      || field(clause, questionPort) !== field(demand, 'owner') || values(clause, 'negation').length) continue;
    const propertyId = field(clause, topicPort);
    const property = circuit.get(propertyId);
    if (property?.type !== 'syntax.nominal' || clauses.some(other => other.id !== clause.id
      && slots.some(slot => values(other, slot).includes(propertyId)))) continue;
    const links = relations.filter(wire => field(wire, 'from') === propertyId
      && field(wire, 'marker')?.toLowerCase() === field(policy, 'marker'));
    if (links.length !== 1) continue;
    const [link] = links;
    if (values(link, 'marker').length !== 1 || field(link, 'attachment') || field(link, 'negation')) continue;
    const ownerId = field(link, 'to');
    const owner = circuit.get(ownerId);
    if (owner?.type !== 'syntax.nominal' || ownerId === propertyId
      || relations.some(wire => wire.id !== link.id && [field(wire, 'from'), field(wire, 'to')].includes(ownerId))) continue;
    const ownerHead = field(owner, 'head');
    if (!/^\p{L}/u.test(ownerHead) || referenceHeads.has(ownerHead.toLowerCase())) continue;
    const article = field(policy, 'determiner');
    opportunities.push({ property: nominalLabel(property, article), owner: nominalLabel(owner, article) });
  }
}

// This offline ceiling ignores predicate direction grants. A hit is only a graph endpoint
// and says nothing about whether the extended label or predicate interpretation is warranted.
export function propertyOpportunity(syntax, a3, store) {
  const outcome = new Set();
  const relations = syntax.filter(wire => wire.type === 'syntax.relation');
  if (!relations.length) return outcome;
  const clauses = syntax.filter(wire => wire.type === 'syntax.clause');
  const opportunities = [];
  for (const obligation of a3.circuit.byType('plan.goal_obligation')) {
    if (field(obligation, 'refinement') !== 'information_question' || values(obligation, 'dependent_relation').length
      || values(obligation, 'owned_constraint').length || values(obligation, 'constraint_alternative').length) continue;
    const demands = values(obligation, 'information_demand').map(id => a3.circuit.get(id))
      .filter(wire => field(wire, 'scope') === 'matrix');
    if (demands.length !== 1) continue;
    const [demand] = demands;
    const clause = a3.circuit.get(field(obligation, 'clause'));
    if (field(demand, 'kind') !== 'value' || field(demand, 'site') !== 'head'
      || field(demand, 'goal') !== field(obligation, 'goal') || field(demand, 'clause') !== clause.id) continue;
    addPairs(opportunities, clause, demand, a3.circuit, relations, clauses);
  }
  for (const { property, owner } of opportunities) {
    outcome.add('typedPair');
    const probe = { id: 'probe', type: 'syntax.nominal', attrs: { head: [JSON.stringify(property)] } };
    const { selected } = selectNativeProperties([probe], store.sopCatalog, lookupPolicy);
    if (selected.length) outcome.add('catalogHit');
    const terms = store.resolve(owner, 2, field(lookupPolicy, 'namespace'), 'prefix');
    outcome.add(['unmatchedOwner', 'uniqueOwner', 'ambiguousOwner'][terms.length]);
    if (terms.length !== 1 || !selected.length) continue;
    outcome.add('uniqueOwnerWithProperty');
    for (const lexeme of selected) {
      for (const incoming of [false, true]) {
        const edges = store.neighbors(terms[0], { predicate: field(lexeme, 'predicate'),
          source: field(lexeme, 'source'), incoming, limit: edgeLimit + 1 });
        if (edges.length) outcome.add('anyDirectionHit');
        if (edges.length && edges.length <= edgeLimit) outcome.add('boundedDirectionHit');
      }
    }
  }
  return outcome;
}
