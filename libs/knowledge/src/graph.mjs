import { Circuit } from '../../kernel/src/circuit.mjs';
import { normalizeLabel } from './label.mjs';

export function splitTerm(iri) {
  const i = Math.max(iri.lastIndexOf('/'), iri.lastIndexOf('#'), iri.lastIndexOf(':')) + 1;
  return [iri.slice(0, i), iri.slice(i)];
}

export function graphIndex(db) {
  const find = db.prepare('SELECT t.id FROM term t JOIN namespace n ON n.id=t.ns WHERE n.uri=? AND t.tail=?');
  const name = db.prepare('SELECT n.uri || t.tail AS iri FROM term t JOIN namespace n ON n.id=t.ns WHERE t.id=?');
  const labels = db.prepare('SELECT term FROM alias WHERE label=? ORDER BY term LIMIT ?');
  const namespacedLabels = db.prepare(`SELECT a.term FROM alias a
    JOIN term t ON t.id=a.term
    WHERE a.label=? AND t.ns=(SELECT id FROM namespace WHERE uri=?)
    ORDER BY a.term LIMIT ?`);
  const prefixedLabels = db.prepare(`SELECT n.uri || t.tail AS iri FROM alias a
    JOIN term t ON t.id=a.term JOIN namespace n ON n.id=t.ns
    WHERE a.label=? AND instr(n.uri || t.tail, ?) = 1 ORDER BY a.term LIMIT ?`);
  const preferred = db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='preferred_label'").get()
    ? db.prepare('SELECT display FROM preferred_label WHERE term=?') : null;
  const displays = db.prepare('SELECT display FROM alias WHERE term=? LIMIT 2');
  const source = db.prepare('SELECT source,prefix FROM graph_sources WHERE id=?');
  const sourceByName = db.prepare('SELECT id FROM graph_sources WHERE source=?');
  const query = new Map();
  let indexedPeers;
  const circuit = new Circuit();
  const bound = (n, max) => {
    if (!Number.isSafeInteger(n) || n < 1 || n > max) throw new RangeError('Invalid graph query budget');
    return n;
  };
  return {
    resolve(label, limit = 8, namespace, scope) {
      const key = normalizeLabel(label);
      bound(limit, 100);
      if (namespace !== undefined && scope === 'prefix') return prefixedLabels.all(key, namespace, limit).map(row => row.iri);
      const rows = namespace === undefined ? labels.all(key, limit) : namespacedLabels.all(key, namespace, limit);
      return rows.map(row => name.get(row.term).iri);
    },
    displayLabel(iri) {
      const id = find.get(...splitTerm(iri))?.id;
      if (id === undefined) return undefined;
      const label = preferred?.get(id)?.display;
      if (label !== undefined) return label;
      const rows = displays.all(id);
      return rows.length === 1 ? rows[0].display : undefined;
    },
    incomingPeerSubjects(object, predicate, { requiredPredicate, source: sourceName, scanLimit }) {
      bound(scanLimit, 1024);
      const objectId = find.get(...splitTerm(object))?.id;
      const predicateId = find.get(...splitTerm(predicate))?.id;
      const requiredId = find.get(...splitTerm(requiredPredicate))?.id;
      const sourceId = sourceByName.get(sourceName)?.id;
      if ([objectId, predicateId, requiredId, sourceId].includes(undefined)) return [];
      // Bound the raw index range before source filtering or checking the target predicate.
      indexedPeers ??= db.prepare(`
        WITH prefix AS MATERIALIZED (
          SELECT s, src FROM edge INDEXED BY edge_in WHERE o=? AND p=? ORDER BY rowid LIMIT ?
        )
        SELECT DISTINCT prefix.s FROM prefix WHERE src=? AND EXISTS (
          SELECT 1 FROM (
            SELECT src FROM edge INDEXED BY edge_out WHERE s=prefix.s AND p=? ORDER BY rowid LIMIT ?
          ) observed WHERE observed.src=prefix.src
        )`);
      return indexedPeers.all(objectId, predicateId, scanLimit, sourceId, requiredId, scanLimit).map(row => name.get(row.s).iri);
    },
    neighbors(iri, { predicate, source: sourceName, incoming = false, limit = 8 } = {}) {
      const id = find.get(...splitTerm(iri))?.id;
      bound(limit, 100);
      if (!id) return [];
      const endpoint = incoming ? 'o' : 's';
      const args = [id];
      if (predicate !== undefined) {
        const p = find.get(...splitTerm(predicate))?.id;
        if (!p) return [];
        args.push(p);
      }
      if (sourceName !== undefined) {
        const release = sourceByName.get(sourceName)?.id;
        if (release === undefined) return [];
        args.push(release);
      }
      const sql = 'SELECT s,p,o,src,k,ev FROM edge WHERE ' + endpoint + '=?' +
        (predicate === undefined ? '' : ' AND p=?') + (sourceName === undefined ? '' : ' AND src=?') +
        ' ORDER BY ' + endpoint + ',p,rowid LIMIT ?';
      if (!query.has(sql)) query.set(sql, db.prepare(sql));
      return query.get(sql).all(...args, limit).map(row => {
        const release = source.get(row.src);
        return circuit.makeWire(release.source + '.' + row.k, 'kb.edge', {
          subject: name.get(row.s).iri, predicate: name.get(row.p).iri, object: name.get(row.o).iri,
          source: release.source, source_id: release.prefix + row.ev,
        }, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' });
      });
    },
  };
}
