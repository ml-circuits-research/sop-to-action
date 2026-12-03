import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';

const iri = (value) => typeof value === 'string' && /^[a-z][a-z0-9+.-]*:\S+$/iu.test(value);
const integer = (wire, key, max) => {
  const value = Number(attrFirst(wire, key));
  return Number.isSafeInteger(value) && value >= 1 && value <= max ? value : null;
};

function readPolicy(inputs, node) {
  const [policy, ...steps] = inputs;
  if (policy?.type !== 'graph.path_policy' || policy.id !== attrFirst(node, 'policy')) return null;
  const namespace = attrFirst(policy, 'subject_namespace');
  const hopLimit = integer(policy, 'hop_limit', 99);
  const queryLimit = integer(policy, 'query_limit', 128);
  const edgeLimit = integer(policy, 'evidence_limit', 256);
  const order = attrValues(policy, 'step');
  if (!iri(namespace) || !hopLimit || !queryLimit || !edgeLimit || !steps.length || steps.length > 8
    || order.length !== steps.length || steps.some((step, i) => step.type !== 'graph.path_step' || step.id !== order[i])) return null;
  const path = steps.map((step) => ({
    predicate: attrFirst(step, 'predicate'), prefix: attrFirst(step, 'endpoint_prefix'),
  }));
  if (path.some(({ predicate, prefix }) => !iri(predicate) || (prefix !== undefined && !iri(prefix)))) return null;
  const scope = attrFirst(policy, 'root_scope') ?? 'namespace';
  if (!['namespace', 'prefix'].includes(scope)) return null;
  return { namespace, scope, hopLimit, queryLimit, edgeLimit, path };
}

function traverse(store, label, policy, evidence) {
  const roots = store.resolve(label, 2, policy.namespace, policy.scope);
  if (roots.length !== 1) return { status: roots.length ? 'path_ambiguous' : 'path_missing' };
  if (!iri(roots[0]) || !roots[0].startsWith(policy.namespace)) return { status: 'path_invalid' };
  let frontier = roots;
  let queries = 0;
  for (const { predicate, prefix } of policy.path) {
    const next = new Set();
    for (const subject of frontier) {
      if (queries >= policy.queryLimit) return { status: 'path_limit' };
      queries++;
      const edges = store.neighbors(subject, { predicate, limit: policy.hopLimit + 1 });
      if (edges.length > policy.hopLimit) return { status: 'path_limit' };
      let matched = false;
      for (const edge of edges) {
        const object = attrFirst(edge, 'object');
        if (edge.type !== 'kb.edge' || attrFirst(edge, 'subject') !== subject
          || attrFirst(edge, 'predicate') !== predicate || !iri(object)) return { status: 'path_invalid' };
        if (prefix !== undefined && !object.startsWith(prefix)) continue;
        matched = true;
        const prior = evidence.get(edge.id);
        if (prior && ['subject', 'predicate', 'object', 'source', 'source_id']
          .some((field) => attrFirst(prior, field) !== attrFirst(edge, field))) return { status: 'path_invalid' };
        if (!prior && evidence.size >= policy.edgeLimit) return { status: 'path_limit' };
        if (!prior) evidence.set(edge.id, edge);
        next.add(object);
      }
      // A branch without a complete path does not establish unanimity.
      if (!matched) return { status: 'path_missing' };
    }
    frontier = [...next].sort();
  }
  return frontier.length === 1 ? { status: 'path_found', terminal: frontier[0] } : { status: 'path_ambiguous' };
}

export function readGraphPath(store, inputs, node) {
  const policy = readPolicy(inputs, node);
  const label = attrFirst(node, 'label');
  const evidence = new Map();
  const { status, terminal } = !policy || !label?.trim() ? { status: 'path_invalid' }
    : !store?.graphAvailable ? { status: 'path_unavailable' }
      : traverse(store, label, policy, evidence);
  const edges = [...evidence.values()];
  const result = new Circuit().makeWire(node.id + '.result', 'ground.path_result', {
    probe: node.id, status, terminal, evidence: edges.map(({ id }) => id),
  }, { probe: 'ref', terminal: 'string', evidence: 'ref' });
  return { publish: edges, add: [result] };
}
