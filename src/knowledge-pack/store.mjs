import { DatabaseSync } from 'node:sqlite';
import { parseSop, attrFirst } from '../core/sop.mjs';

export const normalizeLabel = (text) => String(text).normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();

function queryOptions(limit) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new RangeError('Use a limit between 1 and 100.');
}

export function openKnowledgeStore({ storage = 'sqlite', path, records = [] } = {}) {
  if (storage === 'memory') {
    const labels = new Map();
    for (const record of records) {
      const key = normalizeLabel(attrFirst(record, 'label'));
      if (!labels.has(key)) labels.set(key, []);
      labels.get(key).push(record);
    }
    return {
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
    const byLabel = db.prepare('SELECT sop FROM records WHERE label = ? ORDER BY id LIMIT ?');
    const byRelation = db.prepare('SELECT sop FROM records WHERE label = ? AND relation = ? ORDER BY id LIMIT ?');
    return {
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
