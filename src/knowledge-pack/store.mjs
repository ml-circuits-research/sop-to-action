import { DatabaseSync } from 'node:sqlite';
import { parseSop, attrFirst } from '../core/sop.mjs';
import { graphIndex } from './graph.mjs';
import { normalizeLabel } from './label.mjs';
export { normalizeLabel } from './label.mjs';

function queryOptions(limit) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new RangeError('Use a limit between 1 and 100.');
}

export function openKnowledgeStore({ storage = 'sqlite', path, records = [], edges = [], aliases = [] } = {}) {
  if (storage === 'memory') {
    const labels = new Map();
    const order = new Map();
    for (const edge of edges) {
      for (const field of ['subject','predicate','object']) {
        const term = attrFirst(edge,field);
        if (!order.has(term)) order.set(term,order.size);
      }
    }
    for (const record of records) {
      const key = normalizeLabel(attrFirst(record, 'label'));
      if (!labels.has(key)) labels.set(key, []);
      labels.get(key).push(record);
    }
    return {
      resolve(label, limit = 8) {
        queryOptions(limit);
        const key = normalizeLabel(label);
        return [...new Set(aliases.filter(([, text]) => normalizeLabel(text) === key).map(([iri]) => iri))].sort((a,b) => order.get(a) - order.get(b)).slice(0, limit);
      },
      neighbors(iri, { predicate, incoming = false, limit = 8 } = {}) {
        queryOptions(limit);
        return structuredClone(edges.filter(edge => attrFirst(edge, incoming ? 'object' : 'subject') === iri
          && (predicate === undefined || attrFirst(edge, 'predicate') === predicate))
          .sort((a,b) => order.get(attrFirst(a,'predicate')) - order.get(attrFirst(b,'predicate'))).slice(0, limit));
      },
      lookup(label, { relation, limit = 10 } = {}) {
        queryOptions(limit);
        const matches = (labels.get(normalizeLabel(label)) ?? []).filter((row) => !relation || attrFirst(row, 'relation') === relation);
        return structuredClone(matches.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).slice(0, limit));
      },
      close() { labels.clear(); },
    };
  }
  if (storage !== 'sqlite') throw new Error(`Unknown knowledge storage: ${storage}`);
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version !== 1) throw new Error(`Unsupported knowledge pack version ${version}`);
    const graph = db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='graph_sources'").get()
      ? graphIndex(db) : null;
    const byLabel = db.prepare('SELECT sop FROM records WHERE label = ? ORDER BY id LIMIT ?');
    const byRelation = db.prepare('SELECT sop FROM records WHERE label = ? AND relation = ? ORDER BY id LIMIT ?');
    return {
      resolve(label, limit = 8) { queryOptions(limit); return graph?.resolve(label, limit) ?? []; },
      neighbors(iri, options = {}) { queryOptions(options.limit ?? 8); return graph?.neighbors(iri, options) ?? []; },
      lookup(label, { relation, limit = 10 } = {}) {
        queryOptions(limit);
        const key = normalizeLabel(label);
        const rows = relation ? byRelation.all(key, relation, limit) : byLabel.all(key, limit);
        return rows.map(({ sop }) => parseSop(sop)[0]);
      },
      close() { db.close(); },
    };
  } catch (err) {
    db.close();
    throw err;
  }
}
