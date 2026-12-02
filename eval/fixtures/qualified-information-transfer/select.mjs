import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';
import { select as previousSelection } from '../information-transfer/select.mjs';

export const seed = 'qualified-information-transfer-01';
const groups = {
  paragraph: /^(?:please[ ,]+)?(?:(?:can|could|would) you )?(?:write|give|provide|create|compose)\s+(?:(?:me|us)\s+)?(?:a|an|one|two|three|[1-3])\s+(?:(?:short|brief|long|detailed)\s+)?paragraphs?\s+(?:on|about|of)\b/iu,
  qualified: /^(?:please[ ,]+)?(?:(?:can|could|would) you )?(?:(?:what|who)\s+(?:is|are|was|were)\b|describe\b|tell me about\b|(?:give|provide)\b[^\n.!?]{0,35}\b(?:description|information|definition)\b)[^\n!?]{0,90}\b(?:of|in|from|near|by|for|with)\s+[^\n!?]{3,65}/iu,
};

export function select() {
  const { cases, manifestDigest } = readPool('wildchat-1m');
  const earlierDocs = JSON.parse(readFileSync(new URL('../document-production/natural.json', import.meta.url)));
  const reserved = new Set([
    ...['general-transfer-01', 'conversation-transfer-02'].flatMap(name => sampleCases(cases, 1, name).map(({ id }) => id)),
    ...previousSelection().rows.map(({ id }) => id),
    ...earlierDocs.map(({ id }) => id),
  ]);
  const ranked = cases.filter(({ id }) => !reserved.has(id))
    .map(({ id, turns: [prompt] }) => ({ id, turns: [prompt], rank: digest(seed + '\0' + id) }))
    .sort((a, b) => a.rank.localeCompare(b.rank));
  const seen = new Set();
  const buckets = Object.fromEntries(Object.keys(groups).map(group => [group, []]));
  for (const { id, turns } of ranked) {
    const [prompt] = turns;
    const text = prompt.trim();
    const key = text.toLowerCase().replace(/\s+/gu, ' ');
    if (text.length > 180 || seen.has(key)) continue;
    const group = Object.keys(groups).find(name => groups[name].test(text));
    if (!group || (group === 'qualified' && (text.length > 95 || /[,;:]|[?!]\s+\S/u.test(text)))) continue;
    seen.add(key);
    buckets[group].push({ id, turns, group, promptDigest: digest(prompt) });
  }
  const rows = Object.values(buckets).flatMap(bucket => bucket.slice(0, 12));
  return { manifestDigest, rows, eligible: Object.fromEntries(Object.entries(buckets).map(([key, bucket]) => [key, bucket.length])) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { rows, eligible, manifestDigest } = select();
  console.log(JSON.stringify({ manifestDigest, seed, eligible, selected: rows.length,
    selectionDigest: digest(JSON.stringify(rows.map(({ id }) => id))) }, null, 2));
}
