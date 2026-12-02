import { readFileSync } from 'node:fs';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';

export const panels = ['authored', 'held-out', 'natural'];
const corpusDigest = '2b77a1fd46529fd126d773f7c690b56d867bf0b0cc49db1b06bb419de8441acf';
const reservedSeeds = ['general-transfer-01', 'conversation-transfer-02'];

export function readPanel(panel) {
  if (![...panels, 'capability', 'quote-transfer'].includes(panel)) throw new Error('Unknown document panel: ' + panel);
  const fixture = readFileSync(new URL('./' + panel + '.json', import.meta.url), 'utf8');
  const rows = JSON.parse(fixture);
  if (panel === 'natural') {
    const { cases, manifestDigest } = readPool('wildchat-1m');
    if (manifestDigest !== corpusDigest) throw new Error('Unexpected WildChat manifest');
    const byId = new Map(cases.map(row => [row.id, row]));
    const reserved = new Set(reservedSeeds.flatMap(seed => sampleCases(cases, 1, seed).map(row => row.id)));
    for (const row of rows) {
      const original = byId.get(row.id);
      if (reserved.has(row.id) || original?.turns.length !== 1 || digest(original.turns[0]) !== row.textSha256) {
        throw new Error('Unexpected WildChat turn: ' + row.id);
      }
      [row.text] = original.turns;
    }
  }
  const ids = new Set();
  for (const row of rows) {
    if (ids.has(row.id)) throw new Error('Duplicate document case: ' + row.id);
    ids.add(row.id);
    if (row.control ? row.goal || row.blocked || row.utility : !row.goal || Boolean(row.blocked) === Boolean(row.utility)) {
      throw new Error('Inconsistent document expectations: ' + row.id);
    }
    for (const texts of Object.values(row.goal?.roles ?? {})) {
      for (const text of texts) {
        const start = row.text.indexOf(text);
        if (start < 0 || row.text.indexOf(text, start + 1) !== -1) throw new Error('Ambiguous fixture span: ' + row.id + ' = ' + text);
      }
    }
  }
  return { panel, digest: digest(fixture), rows };
}
