import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { openKnowledgeStore } from '../../src/knowledge-pack/store.mjs';
import { formatSop } from '../../src/core/sop.mjs';

const { values, positionals } = parseArgs({ options: { db: { type: 'string' }, limit: { type: 'string', default: '10' } }, allowPositionals: true });
const [label, relation] = positionals;
if (!label || positionals.length > 2) throw new Error('Usage: npm run knowledge:lookup -- LABEL [RELATION] [--db FILE] [--limit N]');
const portable = fileURLToPath(new URL('../../knowledge/data/browser.sqlite', import.meta.url));
const path = values.db ?? (existsSync(portable) ? portable : fileURLToPath(new URL('../../knowledge/data/knowledge.sqlite', import.meta.url)));
const store = openKnowledgeStore({ path });
try {
  console.log(formatSop(store.lookup(label, { relation, limit: Number(values.limit) })));
} finally { store.close(); }
