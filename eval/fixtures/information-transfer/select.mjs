import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';

export const seed = 'nominal-information-transfer-01';
const patterns = {
  identity: /^(?:what|who) (?:is|are|was|were) [^?!\n]{2,48}\??$/iu,
  description: /^(?:please )?(?:describe\b|(?:can|could) you describe\b|(?:give|provide) (?:me )?a (?:short |brief )?description\b)/iu,
  definition: /^(?:please )?(?:define\b|(?:can|could) you define\b|(?:give|provide) (?:me )?(?:a |the )?definition\b|what does .+ mean\s*\??$)/iu,
  about: /^(?:please )?(?:(?:(?:can|could) you )?tell me (?:a (?:little|bit) )?about\b|(?:give|provide) (?:me )?(?:some )?information (?:on|about)\b)/iu,
  artifact: /^(?:please )?(?:(?:can|could) you )?(?:write|create|draft|prepare|give|provide)\b[^\n.!?]{0,80}\b(?:article|essay|report|overview|paragraph|text|summary) (?:on|about|of)\b/iu,
};

export function select() {
  const { cases, manifestDigest } = readPool('wildchat-1m');
  const reserved = new Set(['general-transfer-01', 'conversation-transfer-02']
    .flatMap((previous) => sampleCases(cases, 1, previous).map(({ id }) => id)));
  const natural = JSON.parse(readFileSync(new URL('../document-production/natural.json', import.meta.url)));
  for (const { id } of natural) reserved.add(id);
  const seen = new Set();
  const ranked = cases.filter(({ id, turns }) => !reserved.has(id) && turns.length === 1)
    .map(({ id, turns }) => ({ id, turns, rank: digest(seed + '\0' + id) }))
    .sort((a, b) => a.rank.localeCompare(b.rank));
  const byFamily = Object.fromEntries(Object.keys(patterns).map(family => [family, []]));
  for (const { id, turns } of ranked) {
    const [prompt] = turns;
    const text = prompt.trim();
    if (text.length < 8 || text.length > 220 || seen.has(text.toLowerCase())) continue;
    const family = Object.keys(patterns).find(key => patterns[key].test(text));
    if (!family || (family === 'identity' && /\b(?:how|why|where|for|or|and|some|most|worst|today)\b/iu.test(text))) continue;
    seen.add(text.toLowerCase());
    byFamily[family].push({ id, turns, family, promptDigest: digest(prompt) });
  }
  return { manifestDigest, byFamily, rows: Object.values(byFamily).flatMap(group => group.slice(0, 15)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { rows, byFamily, manifestDigest } = select();
  console.log(JSON.stringify({
    manifestDigest, seed, selected: rows.length,
    eligible: Object.fromEntries(Object.entries(byFamily).map(([family, cases]) => [family, cases.length])),
    selectionDigest: digest(JSON.stringify(rows.map(({ id }) => id))),
  }, null, 2));
}
