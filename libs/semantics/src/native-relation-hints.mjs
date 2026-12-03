import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, parseSop } from '../../kernel/src/sop.mjs';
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
if (!schema.validate([policy, ...modes], { strictUnknownTypes: true }).ok
    || !(minimum > 0 && minimum <= 1)) throw new Error('Invalid native relation hint policy');

function readProfile(store, subject, source) {
  const edges = store.neighbors(subject, { source, limit: maxEdges + 1 });
  if (!Array.isArray(edges) || edges.length > maxEdges || edges.some(edge => edge?.type !== 'kb.edge')) return [];
  if (!schema.validate(edges, { strictUnknownTypes: true }).ok) return [];
  return edges.every(edge => field(edge, 'subject') === subject && field(edge, 'source') === source
      && field(edge, 'source_id').trim() && field(edge, 'predicate').trim())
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

/** A source-local retrieval suggestion alongside a previously verified native reading. */
export function nativeRelationHints(circuit, store, modeId, peers = []) {
  const mode = modes.find(wire => wire.id === modeId);
  if (!mode) throw new TypeError('Unknown native relation hint mode');
  if (!Array.isArray(peers) || peers.length > maxPeers) throw new TypeError('Invalid native relation hint peer panel');
  const candidates = [...new Set(dataArray(peers))];
  if (candidates.some(peer => typeof peer !== 'string' || !peer.trim())) throw new TypeError('Invalid native relation hint peer panel');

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
  const routes = store?.graphAvailable && candidates.length
    ? runGraphProgram(seed, rules, { addressScope: 'native_relation_hint' })
      .firings.flatMap(firing => firing.produced).filter(wire => wire.type === routeType)
    : [];

  const cache = new Map();
  function profile(subject, source) {
    const key = JSON.stringify([subject, source]);
    if (!cache.has(key)) cache.set(key, readProfile(store, subject, source));
    return cache.get(key);
  }
  candidates.sort();
  for (const route of routes.length <= maxRoutes ? routes : []) {
    const [goal, receipt, subject, predicate, source] = ['goal', 'receipt', 'subject', 'predicate', 'source']
      .map(slot => field(route, slot));
    const subjectEdges = profile(subject, source);
    if (!subjectEdges.length) continue;
    for (const [index, peer] of candidates.entries()) {
      if (peer === subject) continue;
      const peerEdges = profile(peer, source);
      const score = similarity(subjectEdges, peerEdges, predicate);
      if (score < minimum) continue;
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
