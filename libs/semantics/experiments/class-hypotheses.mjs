import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';

const world = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const read = name => parseSop(readFileSync(world('stages/' + name), 'utf8'));
const [defaultPolicy] = read('class-hypotheses/policy');
const modes = read('relational-hint-mode/policy').filter(wire => wire.type === 'kb.relational_hint_mode');
const rules = loadGraphRules(world('stages/class-hypotheses/routes'));
const schema = new SchemaValidator(['data/edge', 'data/relational-hint-mode', 'semantic/class-hypotheses']
  .map(name => world('schema/' + name)));
const { makeWire } = new Circuit();
const byText = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const pair = edge => JSON.stringify([field(edge, 'predicate'), field(edge, 'object')]);
const sourceIds = edges => [...new Set(edges.map(edge => field(edge, 'source_id')))].sort();

function validate(wires, referenceWires = []) {
  if (!schema.validate(wires, { strictUnknownTypes: true, referenceWires }).ok) {
    throw new TypeError('Invalid class hypothesis circuit');
  }
}

function joinEdge(edge, subject, source) {
  return edge?.type === 'kb.edge' && field(edge, 'subject') === subject && field(edge, 'source') === source
    && field(edge, 'predicate')?.trim() && field(edge, 'object')?.trim() && field(edge, 'source_id')?.trim();
}

function ranking(policy, fieldKey, directionKey) {
  const keys = attrValues(policy, fieldKey);
  const directions = attrValues(policy, directionKey).map(Number);
  if (keys.length !== directions.length || new Set(keys).size !== keys.length
      || directions.some(sign => Math.abs(sign) !== 1)) throw new TypeError('Invalid class hypothesis ranking');
  return (a, b) => {
    for (const [index, key] of keys.entries()) {
      const order = byText(a[key], b[key]) * directions[index];
      if (order) return order;
    }
    return 0;
  };
}

function getCandidates(store, anchors, subject, source, requiredPredicate, scanLimit, minimum, cap, compare) {
  const counts = new Map();
  for (const anchor of anchors.values()) {
    const peers = store.incomingPeerSubjects(field(anchor, 'object'), field(anchor, 'predicate'),
      { source, requiredPredicate, scanLimit });
    if (!Array.isArray(peers) || peers.length > scanLimit || peers.some(peer => typeof peer !== 'string' || !peer.trim())) continue;
    for (const peer of new Set(peers)) {
      if (peer !== subject) counts.set(peer, (counts.get(peer) ?? 0) + 1);
    }
  }
  return [...counts].filter(([, count]) => count >= minimum)
    .map(([peer, shared_anchors]) => ({ peer, shared_anchors })).sort(compare).slice(0, cap).map(({ peer }) => peer);
}

function exclusions(evidence, policy, known) {
  const excluded = new Set(known);
  for (const edge of evidence) {
    if (field(edge, 'source') !== field(policy, 'disjoint_source')
        || field(edge, 'predicate') !== field(policy, 'disjoint_predicate')) continue;
    const left = field(edge, 'subject');
    const right = field(edge, 'object');
    if (known.has(left)) excluded.add(right);
    if (known.has(right)) excluded.add(left);
  }
  return excluded;
}

/** Produce a closed advisory circuit from one captured feature request. */
export function projectClassHypotheses(input, { knowledgeStore, modeId, policy = defaultPolicy }) {
  const mode = modes.find(wire => wire.id === modeId);
  if (!mode) throw new TypeError('Unknown class hypothesis mode');
  const { wires } = input;
  validate(wires);
  validate([policy, mode]);
  const number = key => Number(field(policy, key));
  const minimum = number('min_shared_anchors');
  const anchorDirection = number('anchor_rank_direction');
  if (policy.type !== 'sem.class_hypothesis_policy' || Math.abs(anchorDirection) !== 1
      || minimum > number('max_anchors') || number('min_supporting_peers') > number('max_peers')) {
    throw new TypeError('Invalid class hypothesis policy');
  }
  const rankPeers = ranking(policy, 'peer_rank_field', 'peer_rank_direction');
  const rankClasses = ranking(policy, 'rank_field', 'rank_direction');
  const requests = input.byType('sem.class_hypothesis_request');
  if (requests.length !== 1 || wires.some(wire => wire !== requests[0] && wire.type !== 'kb.edge')) {
    throw new TypeError('Expected a single class request with captured evidence');
  }
  const occupied = new Set(wires.map(wire => wire.id));
  const nextId = address => {
    while (occupied.has(address)) address += '.class';
    occupied.add(address);
    return address;
  };
  const scopedPolicy = { ...structuredClone(policy), id: nextId(policy.id) };
  const scopedMode = { ...structuredClone(mode), id: nextId(mode.id) };
  const [request] = requests;
  const seed = [...wires, scopedPolicy, scopedMode];
  const empty = () => ({ circuit: new Circuit(seed), hypotheses: [] });
  const routes = runGraphProgram(seed, rules, { addressScope: 'class_hypotheses' }).firings;
  if (!routes.length || !knowledgeStore?.graphAvailable || typeof knowledgeStore.incomingPeerSubjects !== 'function') return empty();
  const evidence = attrValues(request, 'evidence').map(id => input.get(id));
  if (evidence.length > number('max_evidence')) return empty();
  const subject = field(request, 'subject');
  const source = field(policy, 'source');
  const typePredicate = field(policy, 'type_predicate');
  const subjectEdges = evidence.filter(edge => joinEdge(edge, subject, source));
  const known = new Set(subjectEdges.filter(edge => field(edge, 'predicate') === typePredicate).map(edge => field(edge, 'object')));
  const excluded = exclusions(evidence, policy, known);
  const byPair = new Map(subjectEdges.filter(edge => field(edge, 'predicate') !== typePredicate).map(edge => [pair(edge), edge]));
  const anchors = new Map([...byPair].sort(([a], [b]) => byText(a, b) * anchorDirection).slice(0, number('max_anchors')));
  if (anchors.size < minimum) return empty();

  const peers = getCandidates(knowledgeStore, anchors, subject, source, typePredicate,
    number('scan_limit'), minimum, number('max_peers'), rankPeers);
  const byClass = new Map();
  const limit = number('max_peer_edges');
  for (const peer of peers) {
    const profile = knowledgeStore.neighbors(peer, { source, limit: limit + 1 });
    if (!Array.isArray(profile) || profile.length > limit || profile.some(edge => !joinEdge(edge, peer, source))
        || !schema.validate(profile, { strictUnknownTypes: true }).ok) continue;
    const matched = profile.filter(edge => anchors.has(pair(edge)));
    const anchorIds = [...new Set(matched.map(edge => anchors.get(pair(edge)).id))].sort();
    if (anchorIds.length < minimum) continue;
    const types = profile.filter(edge => field(edge, 'predicate') === typePredicate && !excluded.has(field(edge, 'object')));
    for (const [class_iri, typesOfPeer] of Map.groupBy(types, edge => field(edge, 'object'))) {
      if (!byClass.has(class_iri)) byClass.set(class_iri, []);
      byClass.get(class_iri).push({ peer, typesOfPeer, matched, anchorIds });
    }
  }

  const ranked = [...byClass].filter(([, peers]) => peers.length >= number('min_supporting_peers'))
    .map(([class_iri, peers]) => ({ class_iri, peers, supporting_peers: peers.length,
      shared_anchors: peers.reduce((total, peer) => total + peer.anchorIds.length, 0) }))
    .sort(rankClasses).slice(0, number('max_hypotheses'));
  const supports = [];
  const hypotheses = ranked.map(({ class_iri, peers, supporting_peers, shared_anchors }, index) => {
    const id = nextId(request.id + '.hypothesis.' + (index + 1));
    const witnesses = peers.map(({ peer, typesOfPeer, matched, anchorIds }, index) => makeWire(
      nextId(id + '.support.' + (index + 1)), 'sem.class_hypothesis_support', {
        request: request.id, peer, source, class_iri, type_source_id: sourceIds(typesOfPeer),
        peer_anchor_source_id: sourceIds(matched), anchor: anchorIds,
      }, { request: 'ref', peer: 'string', class_iri: 'string', type_source_id: 'string',
        peer_anchor_source_id: 'string', anchor: 'ref' }));
    supports.push(...witnesses);
    return makeWire(id, 'sem.class_hypothesis', {
      request: request.id, policy: scopedPolicy.id, mode: scopedMode.id, class_iri,
      supporting_peers, shared_anchors, support: witnesses.map(wire => wire.id),
    }, { request: 'ref', policy: 'ref', mode: 'ref', class_iri: 'string', support: 'ref' });
  });
  validate([...supports, ...hypotheses], seed);
  return { circuit: new Circuit([...seed, ...supports, ...hypotheses]), hypotheses };
}
