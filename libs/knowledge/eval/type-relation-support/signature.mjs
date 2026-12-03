import { createHash } from 'node:crypto';

// One 256-bit digest supplies the deterministic bipolar item vector.
// Roles are bound by multiplication. Each predicate prototype excludes
// that predicate from all of its training bundles.
const dimensions = 256;
const vector = value => {
  const bits = createHash('sha256').update(value).digest();
  return Float64Array.from({ length: dimensions }, (_, i) => bits[i >> 3] & (1 << (i % 8)) ? 1 : -1);
};

function unit(values) {
  const norm = Math.hypot(...values);
  return norm ? values.map(value => value / norm) : values;
}

export function trainSignatures(peers, minSupport, { requireKnownType = true, support = false } = {}) {
  const itemMemory = new Map();
  const feature = (role, identity) => {
    const key = JSON.stringify([role, identity]);
    if (!itemMemory.has(key)) {
      const value = vector(String(identity));
      const binding = vector(role);
      itemMemory.set(key, value.map((bit, i) => bit * binding[i]));
    }
    return itemMemory.get(key);
  };
  const bundle = ({ types, predicates, incoming = [] }) => {
    const vectors = [...types.map(type => feature('type', type)),
      ...predicates.map(predicate => feature('outgoing_predicate', predicate)),
      ...incoming.map(predicate => feature('incoming_predicate', predicate))];
    return vectors.reduce((sum, value) => sum.map((bit, i) => bit + value[i]), new Float64Array(dimensions));
  };
  const models = new Map();
  const knownTypes = new Set(peers.flatMap(peer => peer.types));
  for (const peer of peers) {
    const context = bundle(peer);
    for (const predicate of peer.predicates) {
      if (!models.has(predicate)) models.set(predicate, { sum: new Float64Array(dimensions), count: 0, exemplar: peer.subject });
      const prototype = models.get(predicate);
      const featureVector = feature('outgoing_predicate', predicate);
      const masked = unit(context.map((value, i) => value - featureVector[i]));
      for (let i = 0; i < dimensions; i++) prototype.sum[i] += masked[i];
      prototype.count++;
    }
  }
  const ranked = [...models].filter(([, model]) => model.count >= minSupport)
    .map(([key, model]) => [key, unit(model.sum), { count: model.count, exemplar: model.exemplar }]);
  const rank = (subject, limit) => {
    if (requireKnownType && !subject.types.some(type => knownTypes.has(type))) return [];
    const visible = new Set(subject.predicates);
    const context = unit(bundle(subject));
    return ranked.filter(([predicate]) => !visible.has(predicate))
      .map(([predicate, prototype, model]) => ({
        predicate, score: prototype.reduce((sum, value, i) => sum + value * context[i], 0),
        ...(support && { trainingCount: model.count, exemplar: model.exemplar }),
      }))
      .filter(row => row.score > 0)
      .sort((a, b) => b.score - a.score || a.predicate - b.predicate).slice(0, limit);
  };
  rank.indexBytes = () => ({ prototypes: ranked.length * dimensions * Float64Array.BYTES_PER_ELEMENT,
    roleMemory: itemMemory.size * dimensions * Float64Array.BYTES_PER_ELEMENT });
  return rank;
}
