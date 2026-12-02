import { Circuit } from '../core/circuit.mjs';
import { normalizeLabel } from './label.mjs';

export function splitTerm(iri) {
  const i = Math.max(iri.lastIndexOf('/'), iri.lastIndexOf('#'), iri.lastIndexOf(':')) + 1;
  return [iri.slice(0, i), iri.slice(i)];
}

export function graphIndex(db) {
  const find = db.prepare('SELECT t.id FROM term t JOIN namespace n ON n.id=t.ns WHERE n.uri=? AND t.tail=?');
  const name = db.prepare('SELECT n.uri || t.tail AS iri FROM term t JOIN namespace n ON n.id=t.ns WHERE t.id=?');
  const labels = db.prepare('SELECT term FROM alias WHERE label=? ORDER BY term LIMIT ?');
  const source = db.prepare('SELECT source,prefix FROM graph_sources WHERE id=?');
  const query = new Map();
  const circuit = new Circuit();
  const bound = (n, max) => {
    if (!Number.isSafeInteger(n) || n < 1 || n > max) throw new RangeError('Invalid graph query budget');
    return n;
  };
  return {
    resolve(label, limit = 8) {
      return labels.all(normalizeLabel(label), bound(limit, 100)).map(row => name.get(row.term).iri);
    },
    neighbors(iri, { predicate, incoming = false, limit = 8 } = {}) {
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
      const sql = 'SELECT s,p,o,src,k,ev FROM edge WHERE ' + endpoint + '=?' +
        (predicate === undefined ? '' : ' AND p=?') + ' ORDER BY ' + endpoint + ',p,rowid LIMIT ?';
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
