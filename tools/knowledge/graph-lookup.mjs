import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { graphIndex } from '../../src/knowledge-pack/graph.mjs';
import { attrFirst, formatSop } from '../../src/core/sop.mjs';

const { values, positionals } = parseArgs({ options: {
  db: { type: 'string' }, iri: { type: 'boolean' }, incoming: { type: 'boolean' },
  predicate: { type: 'string', multiple: true }, limit: { type: 'string', default: '8' },
}, allowPositionals: true });
if (positionals.length !== 1) throw new Error('Usage: npm run knowledge:graph -- LABEL [--iri] [--predicate IRI ...] [--incoming] [--limit N]');
const limit = Number(values.limit), steps = values.predicate ?? [undefined];
if (!Number.isInteger(limit) || limit < 1 || limit > 100 || steps.length > 4) throw new Error('Use 1–100 results and at most four hops.');
const db = new DatabaseSync(values.db ?? fileURLToPath(new URL('../../knowledge/data/browser.sqlite',import.meta.url)), { readOnly:true });
try {
  const graph = graphIndex(db);
  let frontier = values.iri ? positionals : graph.resolve(positionals[0],limit);
  for (const predicate of steps) {
    const edges = [], next = new Set();
    for (const term of frontier) {
      for (const edge of graph.neighbors(term,{predicate,incoming:values.incoming,limit:limit-edges.length})) {
        edges.push(edge);
        next.add(attrFirst(edge,values.incoming ? 'subject' : 'object'));
      }
      if (edges.length >= limit) break;
    }
    if (edges.length) console.log(formatSop(edges));
    frontier = next;
  }
} finally { db.close(); }
