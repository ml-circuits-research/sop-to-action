import { DatabaseSync } from 'node:sqlite';
import { parseSop, attrFirst } from '../../kernel/src/sop.mjs';
import { graphIndex, splitTerm } from './graph.mjs';
import { normalizeLabel } from './label.mjs';
import { memorySopCatalog, sqliteSopCatalog } from './sop-catalog.mjs';
export { normalizeLabel } from './label.mjs';

function queryOptions(limit) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new RangeError('Use a limit between 1 and 100.');
}

export function openKnowledgeStore({ storage = 'sqlite', path, records = [], edges = [], aliases = [], sopSources = [] } = {}) {
  if (storage === 'memory') {
    const labels = new Map();
    const graphLabels = new Map();
    const display = new Map();
    const preferred = new Map();
    const order = new Map();
    const outgoing = new Map();
    const incomingEdges = new Map();
    function indexEdge(index, term, predicate, edge) {
      if (!index.has(term)) index.set(term, new Map());
      const predicates = index.get(term);
      if (!predicates.has(predicate)) predicates.set(predicate, []);
      predicates.get(predicate).push(edge);
    }
    for (const edge of edges) {
      for (const field of ['subject','predicate','object']) {
        const term = attrFirst(edge,field);
        if (!order.has(term)) order.set(term,order.size);
      }
      const predicate = attrFirst(edge, 'predicate');
      indexEdge(outgoing, attrFirst(edge, 'subject'), predicate, edge);
      indexEdge(incomingEdges, attrFirst(edge, 'object'), predicate, edge);
    }
    for (const [iri, label, isPreferred] of aliases) {
      const key = normalizeLabel(label);
      if (!graphLabels.has(key)) graphLabels.set(key, new Set());
      graphLabels.get(key).add(iri);
      if (!order.has(iri)) order.set(iri, order.size);
      if (!display.has(iri)) display.set(iri, new Map());
      if (!display.get(iri).has(key)) display.get(iri).set(key, label);
      if (isPreferred === true && !preferred.has(iri)) preferred.set(iri, label);
    }
    for (const record of records) {
      const key = normalizeLabel(attrFirst(record, 'label'));
      if (!labels.has(key)) labels.set(key, []);
      labels.get(key).push(record);
    }
    return {
      graphAvailable: true,
      sopCatalog: memorySopCatalog(sopSources),
      resolve(label, limit = 8, namespace, scope) {
        queryOptions(limit);
        return [...(graphLabels.get(normalizeLabel(label)) ?? [])]
          .filter(iri => namespace === undefined || (scope === 'prefix' ? iri.startsWith(namespace) : splitTerm(iri)[0] === namespace))
          .sort((a, b) => order.get(a) - order.get(b)).slice(0, limit);
      },
      displayLabel(iri) {
        const choices = display.get(iri);
        return preferred.get(iri) ?? (choices?.size === 1 ? choices.values().next().value : undefined);
      },
      neighbors(iri, { predicate, source, incoming = false, limit = 8 } = {}) {
        queryOptions(limit);
        const predicates = (incoming ? incomingEdges : outgoing).get(iri);
        if (!predicates) return [];
        const groups = predicate === undefined
          ? [...predicates.keys()].sort((a, b) => order.get(a) - order.get(b)).map(key => predicates.get(key))
          : [predicates.get(predicate) ?? []];
        const matches = [];
        for (const group of groups) {
          for (const edge of group) {
            if (source !== undefined && attrFirst(edge, 'source') !== source) continue;
            matches.push(edge);
            if (matches.length === limit) return structuredClone(matches);
          }
        }
        return structuredClone(matches);
      },
      lookup(label, { relation, source, limit = 10 } = {}) {
        queryOptions(limit);
        const matches = (labels.get(normalizeLabel(label)) ?? []).filter((row) => (!relation || attrFirst(row, 'relation') === relation)
          && (source === undefined || attrFirst(row, 'source') === source));
        return structuredClone(matches.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).slice(0, limit));
      },
      close() { labels.clear(); graphLabels.clear(); display.clear(); preferred.clear(); },
    };
  }
  if (storage !== 'sqlite') throw new Error(`Unknown knowledge storage: ${storage}`);
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version !== 1 && version !== 2) throw new Error(`Unsupported knowledge pack version ${version}`);
    const graph = db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='graph_sources'").get()
      ? graphIndex(db) : null;
    const byLabel = db.prepare('SELECT sop FROM records WHERE label = ? ORDER BY id LIMIT ?');
    const byRelation = db.prepare('SELECT sop FROM records WHERE label = ? AND relation = ? ORDER BY id LIMIT ?');
    const qualifiedByLabel = db.prepare('SELECT sop FROM records WHERE label = ? ORDER BY id');
    const qualifiedByRelation = db.prepare('SELECT sop FROM records WHERE label = ? AND relation = ? ORDER BY id');
    return {
      graphAvailable: Boolean(graph),
      sopCatalog: version === 2 ? sqliteSopCatalog(db) : memorySopCatalog([]),
      resolve(label, limit = 8, namespace, scope) { queryOptions(limit); return graph?.resolve(label, limit, namespace, scope) ?? []; },
      displayLabel(iri) { return graph?.displayLabel(iri); },
      incomingPeerSubjects(object, predicate, options) { return graph?.incomingPeerSubjects(object, predicate, options) ?? []; },
      neighbors(iri, options = {}) { queryOptions(options.limit ?? 8); return graph?.neighbors(iri, options) ?? []; },
      lookup(label, { relation, source, limit = 10 } = {}) {
        queryOptions(limit);
        const key = normalizeLabel(label);
        if (source !== undefined) {
          const rows = relation ? qualifiedByRelation.iterate(key, relation) : qualifiedByLabel.iterate(key);
          const matches = [];
          for (const { sop } of rows) {
            const record = parseSop(sop)[0];
            if (attrFirst(record, 'source') !== source) continue;
            matches.push(record);
            if (matches.length === limit) break;
          }
          return matches;
        }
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
