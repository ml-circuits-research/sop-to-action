import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { dataArray } from './syntax-goals.mjs';

const world = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const read = name => parseSop(readFileSync(world('stages/' + name), 'utf8'));
const modes = read('relational-hint-mode/policy')
  .filter(wire => wire.type === 'kb.relational_hint_mode');
const [policy] = read('native-relation-hints/policy');
const rules = loadGraphRules(world('stages/native-relation-hints/routes'));
const schema = new SchemaValidator(['data/edge', 'data/relational-hint-mode',
  'semantic/native-relation-hints'].map(name => world('schema/' + name)));
const { makeWire } = new Circuit();
const minimum = Number(field(policy, 'minimum_similarity'));
const maxPeers = Number(field(policy, 'max_peers'));
const maxEdges = Number(field(policy, 'max_edges'));
const maxRoutes = Number(field(policy, 'max_routes'));
const maxAnchors = Number(field(policy, 'max_anchors'));
const scanLimit = Number(field(policy, 'scan_limit'));
const anchorDirection = Number(field(policy, 'anchor_rank_direction'));
const maxHints = Number(field(policy, 'max_hints_per_route'));
if (!schema.validate([policy, ...modes], { strictUnknownTypes: true }).ok
    || !(minimum > 0 && minimum <= 1) || Math.abs(anchorDirection) !== 1 || maxHints > maxPeers) {
  throw new Error('Invalid native relation hint policy');
}

function readProfile(store, subject, source) {
  const edges = store.neighbors(subject, { source, limit: maxEdges + 1 });
  if (!Array.isArray(edges) || edges.length > maxEdges || edges.some(edge => edge?.type !== 'kb.edge')) return [];
  if (!schema.validate(edges, { strictUnknownTypes: true }).ok) return [];
  return edges.every(edge => field(edge, 'subject') === subject && field(edge, 'source') === source
      && field(edge, 'source_id').trim() && field(edge, 'predicate').trim() && field(edge, 'object').trim())
    ? edges : [];
}

function similarity(subjectEdges, peerEdges, predicate) {
  const subject = new Set(subjectEdges.map(edge => field(edge, 'predicate')));
  const peer = new Set(peerEdges.map(edge => field(edge, 'predicate')));
  if (subject.has(predicate) || !peer.delete(predicate)) return 0;
  const intersection = [...subject].filter(item => peer.has(item)).length;
  const union = new Set([...subject, ...peer]).size;
  return union ? intersection / union : 0;
}

const citations = edges => [...new Set(edges.map(edge => field(edge, 'source_id')))].sort();

const compare = (left, right) => left < right ? -1 : left > right ? 1 : 0;

function ranking(fieldKey, directionKey) {
  const keys = attrValues(policy, fieldKey);
  const directions = attrValues(policy, directionKey).map(Number);
  if (keys.length !== directions.length || new Set(keys).size !== keys.length
      || directions.some(sign => Math.abs(sign) !== 1)) throw new Error('Invalid native relation hint rank order');
  return (left, right) => {
    for (const [index, key] of keys.entries()) {
      const order = compare(left[key], right[key]);
      if (order) return order * directions[index];
    }
    return 0;
  };
}
const comparePeers = ranking('rank_field', 'rank_direction');
const compareHints = ranking('hint_rank_field', 'hint_rank_direction');

function indexedCandidates(store, edges, subject, predicate, source) {
  if (typeof store.incomingPeerSubjects !== 'function') return [];
  const anchors = new Map();
  for (const edge of edges) {
    const relation = field(edge, 'predicate');
    const object = field(edge, 'object');
    if (relation !== predicate) anchors.set(JSON.stringify([relation, object]), [relation, object]);
  }
  const counts = new Map();
  const selected = [...anchors].sort(([left], [right]) => compare(left, right) * anchorDirection).slice(0, maxAnchors);
  for (const [, [relation, object]] of selected) {
    const peers = store.incomingPeerSubjects(object, relation, { requiredPredicate: predicate, source, scanLimit });
    if (!Array.isArray(peers) || peers.length > scanLimit || peers.some(peer => typeof peer !== 'string' || !peer.trim())) continue;
    for (const peer of new Set(peers)) {
      if (peer !== subject) counts.set(peer, (counts.get(peer) ?? 0) + 1);
    }
  }
  return [...counts].map(([peer, shared_anchors]) => ({ peer, shared_anchors }))
    .sort(comparePeers).slice(0, maxPeers).map(({ peer }) => peer);
}


/** A source-local retrieval suggestion alongside a previously verified native reading. */
export function nativeRelationHints(circuit, store, modeId, peers) {
  const mode = modes.find(wire => wire.id === modeId);
  if (!mode) throw new TypeError('Unknown native relation hint mode');
  let explicit;
  if (peers !== undefined) {
    if (!Array.isArray(peers) || peers.length > maxPeers) throw new TypeError('Invalid native relation hint peer panel');
    explicit = [...new Set(dataArray(peers))];
    if (explicit.some(peer => typeof peer !== 'string' || !peer.trim())) throw new TypeError('Invalid native relation hint peer panel');
    explicit.sort();
  }

  const hints = [];
  function freeAddress(id) {
    while (circuit.get(id)) id += '.hint';
    return id;
  }
  const selectedMode = { ...structuredClone(mode), id: freeAddress(mode.id) };
  const selectedPolicy = { ...structuredClone(policy), id: freeAddress(policy.id) };
  selectedPolicy.attrs.mode = ['$' + selectedMode.id];
  const routeType = 'ground.native_relation_hint_route';
  const seed = [...circuit.wires, selectedPolicy, selectedMode];
  const routes = store?.graphAvailable && (explicit ? explicit.length : typeof store.incomingPeerSubjects === 'function')
    ? runGraphProgram(seed, rules, { addressScope: 'native_relation_hint' })
      .firings.flatMap(firing => firing.produced).filter(wire => wire.type === routeType)
    : [];

  const cache = new Map();
  function profile(subject, source) {
    const key = JSON.stringify([subject, source]);
    if (!cache.has(key)) cache.set(key, readProfile(store, subject, source));
    return cache.get(key);
  }
  for (const route of routes.length <= maxRoutes ? routes : []) {
    const [goal, receipt, subject, predicate, source] = ['goal', 'receipt', 'subject', 'predicate', 'source']
      .map(slot => field(route, slot));
    const subjectEdges = profile(subject, source);
    if (!subjectEdges.length) continue;
    const candidates = explicit ?? indexedCandidates(store, subjectEdges, subject, predicate, source);
    const ranked = [];
    for (const peer of candidates) {
      if (peer === subject) continue;
      const peerEdges = profile(peer, source);
      const score = similarity(subjectEdges, peerEdges, predicate);
      if (score >= minimum) ranked.push({ peer, similarity: score, peerEdges });
    }
    ranked.sort(compareHints);
    for (const [index, { peer, similarity: score, peerEdges }] of ranked.slice(0, maxHints).entries()) {
      hints.push(makeWire(freeAddress(route.id + '.' + (index + 1)), 'sem.native_relation_hint', {
        policy: selectedPolicy.id, goal, receipt, subject, predicate, source, peer, similarity: score,
        subject_source_id: citations(subjectEdges), peer_source_id: citations(peerEdges),
      }, { policy: 'ref', goal: 'ref', receipt: 'ref', subject: 'string', predicate: 'string',
        peer: 'string', subject_source_id: 'string', peer_source_id: 'string' }));
    }
  }
  const additions = [selectedPolicy, selectedMode, ...hints];
  const checked = schema.validate(additions, { strictUnknownTypes: true, referenceWires: circuit.wires });
  if (!checked.ok) throw new TypeError('Invalid native relation hints: ' + checked.violations[0].kind);
  return { mode: selectedMode, policy: selectedPolicy, hints, circuit: new Circuit([...circuit.wires, ...additions]) };
}
