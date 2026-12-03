import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';

export function lookup(store, inputs, node) {
  const [step] = inputs;
  const label = attrFirst(step, 'label'), relation = attrFirst(step, 'relation');
  const limit = Number(attrFirst(step, 'limit'));
  const rows = store?.lookup(label, { relation, limit: limit + 1 }) ?? [];
  const values = new Set(rows.map((row) => attrFirst(row, 'value')));
  const status = !store ? 'unavailable' : !rows.length ? 'missing' : rows.length > limit || values.size > 1 ? 'ambiguous' : 'found';
  const evidence = rows.slice(0, limit);
  const result = new Circuit().makeWire(node.id + '.result', 'tool.result', {
    step: step.id, status, label, relation, evidence: evidence.map((w) => w.id),
    value: status === 'found' ? attrFirst(rows[0], 'value') : undefined,
  }, { step: 'ref', evidence: 'ref', label: 'string', value: 'string' });
  return { publish: evidence, add: [result] };
}

export function graphLookup(store, inputs, node) {
  const [step] = inputs;
  const label = attrFirst(step, 'label'), relation = attrFirst(step, 'relation');
  const predicate = attrFirst(step, 'predicate'), namespace = attrFirst(step, 'subject_namespace');
  const limit = Number(attrFirst(step, 'limit'));
  let status = 'unavailable';
  let evidence = [];
  let term;
  if (store?.graphAvailable && /^[a-z][a-z0-9+.-]*:[^\s]+$/iu.test(predicate ?? '')) {
    const subjects = store.resolve(label, 2, namespace);
    status = subjects.length > 1 ? 'ambiguous' : 'missing';
    if (subjects.length === 1) {
      const edges = store.neighbors(subjects[0], { predicate, limit: limit + 1 });
      const objects = new Set(edges.map(edge => attrFirst(edge, 'object')));
      evidence = edges.slice(0, limit);
      if (edges.length > limit || objects.size > 1) status = 'ambiguous';
      else if (objects.size === 1) {
        status = 'found';
        [term] = objects;
      }
    }
  }
  const result = new Circuit().makeWire(node.id + '.result', 'tool.result', {
    step: step.id, status, label, relation, evidence: evidence.map(edge => edge.id),
    term, value: term === undefined ? undefined : store.displayLabel(term) ?? term,
  }, { step: 'ref', evidence: 'ref', label: 'string', term: 'string', value: 'string' });
  return { publish: evidence, add: [result] };
}
