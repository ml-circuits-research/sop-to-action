import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { semanticGoalCircuits } from './goal-circuits.mjs';
import { nativeSemanticStrategy } from './native-strategies.mjs';
import { interpretSemanticGoals } from './interpret-goals.mjs';
import { curatedNativePropertyLexicon as lexicon, mergeNativePropertyDeclarations, nativePropertyLookup, selectNativeProperties } from './native-property-catalog.mjs';
import { projectParticipantOptions } from './participant-options.mjs';
import { dataArray, dataValue } from './syntax-goals.mjs';

const world = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const rules = name => loadGraphRules(world('stages/native-relation-evidence/' + name));
const read = name => parseSop(readFileSync(world('stages/' + name), 'utf8'));
const policy = read('native-relation-evidence/catalog');
const extendedShapes = read('native-relation-evidence/extended-shapes');
const referentialPolicy = read('participant-options/catalog').filter(({ type }) =>
  type === 'sem.participant_reference_form' || type === 'sem.participant_excluded_heads');
const knowledge = [...lexicon, ...policy];
const canonicalCuratedIds = new Set(mergeNativePropertyDeclarations(lexicon, []).map(wire => wire.id));
const curatedExact = lexicon.filter(wire => canonicalCuratedIds.has(wire.id));
const demandRules = [...rules('scope'), ...rules('request')];
const resolutionRules = rules('resolve');
const propertyRules = rules('property-classification');
const propertyRoutes = read('native-relation-evidence/property-routes');
const schema = new SchemaValidator(['semantic/native-relation-evidence', 'semantic/relation-evidence', 'data/edge']
  .map(name => world('schema/' + name)));
const scopeType = 'sem.native_relation_scope';
const requestType = 'sem.native_relation_request';
const receiptType = 'sem.native_relation_receipt';
const evidenceType = 'sem.native_relation_evidence';
const assessmentType = 'sem.native_relation_assessment';
const edgeType = 'kb.edge';
const candidateType = 'sem.native_property_candidate';
const probeType = 'sem.native_property_probe';
const observationType = 'sem.native_property_observation';
const orientationType = 'sem.native_property_orientation';
const ownedTypes = new Set([scopeType, requestType, receiptType, evidenceType, assessmentType, edgeType,
  'relation.lexeme', 'sem.native_relation_policy', candidateType, probeType, observationType, orientationType]);
const graphWindows = parseSop(readFileSync(world('preferences/defaults/native-graph-budget'), 'utf8'));
const windowSchema = new SchemaValidator([world('schema/semantic/native-graph-budget')]);
if (graphWindows.length !== 1 || !windowSchema.validate(graphWindows, { strictUnknownTypes: true }).ok) {
  throw new Error('Invalid native graph retrieval budget');
}
const edgeBudget = Number(attrFirst(graphWindows[0], 'edges'));
const own = (obj, field) => dataValue(obj && Object.getOwnPropertyDescriptor(obj, field));
const { makeWire } = new Circuit();

function validate(wires, referenceWires = []) {
  const checked = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!checked.ok) throw new TypeError('Invalid native relation evidence: ' + checked.violations[0].kind);
}

validate([...knowledge, ...extendedShapes, ...propertyRoutes]);
const shapeOptions = extendedShapes.filter(wire => wire.type === 'sem.native_property_shape_strategy');
const shapePolicies = new Map([...policy, ...extendedShapes].filter(wire => wire.type === 'sem.native_relation_policy')
  .map(wire => [wire.id, wire]));
const shapes = new Map(shapeOptions.map(wire => [attrFirst(wire, 'option'), wire]));
if (!shapes.has(undefined) || shapes.size !== shapeOptions.length
    || shapeOptions.some(wire => new Set(attrValues(wire, 'policy')).size !== attrValues(wire, 'policy').length)) {
  throw new Error('Invalid native property shape strategies');
}

function selectShapePolicies(option, catalog) {
  const strategy = shapes.get(option);
  if (!strategy || JSON.parse(attrFirst(strategy, 'requires_catalog')) && !catalog) {
    throw new TypeError('Unknown native property shape strategy');
  }
  return attrValues(strategy, 'policy').map(id => shapePolicies.get(id));
}

for (const rule of propertyRules) {
  for (const { type, fields } of rule.emit) {
    const names = new Set(fields.map(({ slot }) => slot.split('.').at(-1)));
    if (fields.some(({ slot }) => {
      const [prefix, name = prefix] = slot.split('.');
      return !schema.declaresSlot(type, name) || schema.declaresRefSlot(type, name) !== (prefix === 'ref');
    }) || schema.requiredSlots(type).some(slot => !names.has(slot))) {
      throw new Error('Undeclared property route output in ' + rule.id);
    }
  }
}
const curatedRoutes = new Set(propertyRoutes.filter(wire => wire.type === 'ground.native_property_curated')
  .map(wire => attrFirst(wire, 'lexeme')));
if (lexicon.length !== curatedRoutes.size || lexicon.some(({ id }) => !curatedRoutes.has(id))) {
  throw new Error('A curated native property is missing its route declaration');
}

function admit(wire, type, id) {
  const descriptors = Object.getOwnPropertyDescriptors(wire);
  if (Reflect.ownKeys(descriptors).some(field => !['id', 'type', 'attrs'].includes(field))) {
    throw new TypeError('Unsupported native relation evidence field');
  }
  const original = own(wire, 'attrs');
  if (!original || typeof original !== 'object' || Array.isArray(original)) {
    throw new TypeError('Invalid native relation evidence attributes');
  }
  const attrs = {};
  for (const field of Reflect.ownKeys(original)) {
    if (typeof field !== 'string' || !schema.declaresSlot(type, field)) {
      throw new TypeError('Unsupported native relation evidence attribute');
    }
    const tokens = dataArray(own(original, field));
    if (!tokens.length || tokens.some(token => typeof token !== 'string' || !token)) {
      throw new TypeError('Invalid native relation evidence values');
    }
    attrs[field] = tokens;
  }
  return { id, type, attrs };
}

function resolveAnchor(store, label, declaration) {
  if (!store?.graphAvailable) return { status: 'unavailable' };
  const namespace = attrFirst(declaration, 'namespace');
  const terms = store.resolve(label, 2, namespace, 'prefix');
  if (!Array.isArray(terms) || terms.some(term => typeof term !== 'string' || !term.startsWith(namespace)
      || term.length === namespace.length)) return { status: 'invalid_evidence' };
  if (!terms.length) return { status: 'unmatched_label' };
  if (terms.length > 1) return { status: 'ambiguous_label' };
  return { subject: terms[0] };
}

function observeAnchor(store, anchor, declaration, incoming = false) {
  if (!anchor.subject) return anchor;
  const { subject } = anchor;
  const predicate = attrFirst(declaration, 'predicate');
  const source = attrFirst(declaration, 'source');
  const hits = store.neighbors(subject, { predicate, source, limit: edgeBudget + 1, ...(incoming ? { incoming } : {}) });
  if (!Array.isArray(hits)) return { status: 'invalid_evidence' };
  if (hits.length > edgeBudget) return { status: 'budget_exceeded' };
  if (!hits.length) return { status: 'no_edge', subject };
  const edges = [];
  const seen = new Map();
  for (const hit of hits) {
    let edge;
    try {
      if (own(hit, 'type') !== edgeType) return { status: 'invalid_evidence' };
      const id = own(hit, 'id');
      if (typeof id !== 'string' || !id) return { status: 'invalid_evidence' };
      edge = admit(hit, edgeType, id);
      validate([edge]);
    } catch (error) {
      if (error instanceof TypeError || error instanceof SyntaxError) return { status: 'invalid_evidence' };
      throw error;
    }
    if (attrFirst(edge, incoming ? 'object' : 'subject') !== subject || attrFirst(edge, 'predicate') !== predicate
        || attrFirst(edge, 'source') !== source || !attrFirst(edge, 'object').trim()
        || !attrFirst(edge, 'source_id').trim()) return { status: 'invalid_evidence' };
    const prior = seen.get(edge.id);
    if (prior && !isDeepStrictEqual(prior, edge)) return { status: 'invalid_evidence' };
    if (!prior) edges.push(edge);
    seen.set(edge.id, edge);
  }
  return { status: 'supported', subject, edges };
}

function retrieve(store, scopes, requests, declarations) {
  const scopeById = new Map(scopes.map(wire => [wire.id, wire]));
  const receipts = [];
  const edges = new Map();
  for (const request of requests) {
    const scope = scopeById.get(attrFirst(request, 'scope'));
    const declaration = declarations.get(attrFirst(scope, 'lexeme'));
    const anchor = resolveAnchor(store, attrFirst(request, 'label'), declaration);
    const { status, subject, edges: hits = [] } = observeAnchor(store, anchor, declaration);
    if (hits.some(edge => edges.has(edge.id) && !isDeepStrictEqual(edges.get(edge.id), edge))) {
      throw new TypeError('Knowledge provider returned conflicting native relation edge identities');
    }
    for (const edge of hits) edges.set(edge.id, edge);
    receipts.push(makeWire(request.id + '.receipt', receiptType, {
      request: request.id, status, subject, edge: hits.map(({ id }) => id),
    }, { request: 'ref', subject: 'string', edge: 'ref' }));
  }
  return [...receipts, ...edges.values()];
}

function provisional(store, intents, declarations) {
  const probes = [];
  const observations = [];
  for (const [candidate, alternatives] of Map.groupBy(intents, wire => attrFirst(wire, 'candidate'))) {
    const [first] = alternatives;
    const declaration = declarations.get(attrFirst(first, 'lexeme'));
    const anchor = resolveAnchor(store, attrFirst(first, 'label'), declaration);
    for (const intent of alternatives) {
      const direction = attrFirst(intent, 'direction');
      const sample = observeAnchor(store, anchor, declaration, direction === 'incoming');
      const probe = makeWire(candidate + '.' + direction, probeType, {
        candidate, anchor: attrFirst(intent, 'nominal'), direction,
        status: sample.status === 'supported' ? 'observed' : sample.status, term: anchor.subject,
      }, { candidate: 'ref', anchor: 'ref', term: 'string' });
      probes.push(probe);
      for (const [index, edge] of (sample.edges ?? []).entries()) {
        observations.push({ id: probe.id + '.' + (index + 1), type: observationType,
          attrs: { ...edge.attrs, probe: ['$' + probe.id] } });
      }
    }
  }
  return { probes, observations };
}

/** Enrich a strict native goal circuit with verified property-ownership observations. */
export function projectNativeRelationEvidence(source, { knowledgeStore, priorFrames, strategy, propertyCatalog, propertyShapes } = {}) {
  const lookupPolicy = propertyCatalog === undefined ? undefined : nativePropertyLookup(propertyCatalog);
  const selectedShapes = selectShapePolicies(propertyShapes, lookupPolicy);
  if (!knowledgeStore && !propertyCatalog) return interpretSemanticGoals(source, { priorFrames, strategy });
  const semanticPolicy = nativeSemanticStrategy(strategy);
  const wrapper = source && Object.getOwnPropertyDescriptor(source, 'circuit');
  const circuit = wrapper ? dataValue(wrapper) : source;
  const input = dataArray(Array.isArray(circuit) ? circuit : own(circuit, 'wires'));
  const original = [];
  const replay = [];
  const seen = new Set();
  for (const wire of input) {
    const id = own(wire, 'id');
    const type = own(wire, 'type');
    if (typeof id !== 'string' || !id || seen.has(id) || typeof type !== 'string') {
      throw new TypeError('Native relation evidence requires distinct wire addresses');
    }
    seen.add(id);
    if (ownedTypes.has(type)) replay.push(admit(wire, type, id));
    else original.push(wire);
  }
  const base = projectParticipantOptions(original, { priorFrames, propertyOwners: true, linkedLocalContexts: semanticPolicy.linkedLocalContexts });
  const wires = base.circuit.wires;
  const selection = propertyCatalog
    ? selectNativeProperties(attrValues(base.outcome, 'syntax').map(id => base.circuit.get(id)), knowledgeStore?.sopCatalog, lookupPolicy)
    : undefined;
  const selected = selection?.selected ?? curatedExact;
  const inventory = [...selected, ...selectedShapes];
  const declarations = new Map(selected.map(wire => [wire.id, wire]));
  const seed = [...wires, ...inventory, ...referentialPolicy.filter(({ id }) => !base.circuit.get(id))];
  const proposals = runGraphProgram(seed, demandRules, { addressScope: 'native_relation_demand' }).wires;
  const proposedScopes = proposals.filter(({ type }) => type === scopeType);
  const allRequests = proposals.filter(({ type }) => type === requestType);
  const applicableGrants = selection?.orientations(new Set(proposedScopes.map(wire => attrFirst(wire, 'lexeme')))) ?? [];
  const routeInput = [...proposedScopes, ...allRequests, ...selected, ...propertyRoutes, ...applicableGrants];
  const classified = proposedScopes.length
    ? runGraphProgram(routeInput, propertyRules, { addressScope: 'native_property_classification' }).firings
      .flatMap(firing => firing.produced)
    : [];
  validate(classified, [...wires, ...routeInput, ...inventory.filter(wire => wire.type === 'sem.native_relation_policy')]);
  const directed = new Map(classified.filter(wire => wire.type === 'ground.native_property_read_route')
    .map(wire => [attrFirst(wire, 'scope'), attrFirst(wire, 'orientation')]));
  const usedGrants = new Set();
  const scopes = proposedScopes.filter(scope => directed.has(scope.id)).map(scope => {
    const grant = directed.get(scope.id);
    if (!grant) return scope;
    usedGrants.add(grant);
    return { ...scope, attrs: { ...scope.attrs, orientation: ['$' + grant] } };
  });
  const activeScopeIds = new Set(scopes.map(wire => wire.id));
  const requests = allRequests.filter(wire => activeScopeIds.has(attrFirst(wire, 'scope')));
  const candidates = selection ? classified.filter(wire => wire.type === candidateType) : [];
  const intents = selection ? classified.filter(wire => wire.type === 'ground.native_property_probe_intent') : [];
  const used = new Set([...scopes, ...candidates].flatMap(wire => [...attrValues(wire, 'lexeme'), ...attrValues(wire, 'policy')]));
  const declarationsUsed = inventory.filter(({ id }) => used.has(id));
  const projected = [...declarationsUsed, ...applicableGrants.filter(({ id }) => usedGrants.has(id)), ...scopes, ...requests];
  const hypothesis = provisional(knowledgeStore, intents, declarations);
  validate(projected, wires);
  const observations = retrieve(knowledgeStore, scopes, requests, declarations);
  const resolved = runGraphProgram([...projected, ...observations], resolutionRules, { addressScope: 'native_relation_evidence' })
    .wires.filter(({ type }) => type === evidenceType || type === assessmentType);
  const evidence = [...projected, ...observations, ...resolved, ...candidates, ...hypothesis.probes, ...hypothesis.observations];
  if (replay.length && !isDeepStrictEqual(replay, evidence)) {
    throw new TypeError('Invalid or conflicting native relation evidence replay');
  }
  if (new Set([...wires, ...evidence].map(({ id }) => id)).size !== wires.length + evidence.length) {
    throw new TypeError('Native relation evidence collides with existing wire addresses');
  }
  validate(evidence, wires);
  const enriched = new Circuit([...wires, ...evidence]);
  return {
    ...base,
    strategy: semanticPolicy.name,
    circuit: enriched,
    goalCircuits: semanticGoalCircuits(enriched),
    relationScopes: scopes,
    relationRequests: requests,
    relationReceipts: observations.filter(({ type }) => type === receiptType),
    relationEvidence: resolved.filter(({ type }) => type === evidenceType),
    relationAssessments: resolved.filter(({ type }) => type === assessmentType),
    ...(selection ? { propertyCatalog, propertyCatalogSelection: { heads: selection.matchedHeads, declarations: selected.length, provider: selection.provider, overflowHeads: selection.overflowHeads, sources: selection.provenance(used) },
      propertyCandidates: candidates, propertyProbes: hypothesis.probes, propertyObservations: hypothesis.observations } : {}),
  };
}
