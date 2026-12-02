import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';

export const editorialRolesSeed = 'editorial-roles-blind-01';
const replaySeeds = ['general-transfer-01', 'conversation-transfer-02'];
const leadingEdit = /^(?:please[ ,]+)?(?:(?:can|could|would) you )?(?:rewrite|rephrase|revise|edit|polish|shorten|lengthen|expand|proofread|paraphrase|condense|refine|correct|fix)\b/iu;
const adjacentWrite = /^(?:please[ ,]+)?(?:(?:can|could|would) you )?(?:write|draft|compose|create|prepare|make|generate|give)\b[^\r\n.!?]{0,100}\b(?:email|letter|note|message|paragraph|essay|article|story|summary|post|description|script|introduction|conclusion)\b/iu;
const privatePatterns = /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|\b(?:https?|ftp):\/\/|(?:\+?\d[\d ().-]{8,}\d)/iu;

export function selectEditorialRoles() {
  const { cases, manifestDigest } = readPool('wildchat-1m');
  const earlier = JSON.parse(readFileSync(new URL('../document-production/natural.json', import.meta.url), 'utf8'));
  const excluded = new Set(earlier.map(({ id }) => id));
  const sampled = new Map(replaySeeds.flatMap(seed => sampleCases(cases, 1, seed)).map(row => [row.id, row]));
  const pool = [...sampled.values()].flatMap(({ id: conversation, turns }) => excluded.has(conversation) ? []
    : turns.flatMap((prompt, index) => {
      const text = prompt.trim();
      if (text.length > 1100 || privatePatterns.test(text)) return [];
      const cohort = leadingEdit.test(text) ? 'leading-edit' : adjacentWrite.test(text) ? 'adjacent-write' : null;
      if (!cohort) return [];
      const turn = index + 1;
      const id = `${conversation}/turn-${turn}`;
      return [{ id, conversation, turn, prompt, preceding: turns.slice(0, index), cohort,
        promptDigest: digest(prompt), rank: digest(editorialRolesSeed + '\0' + id) }];
    }));
  pool.sort((a, b) => a.rank.localeCompare(b.rank));
  const used = new Set();
  const take = cohort => {
    const rows = [];
    for (const { rank, ...row } of pool) {
      if (row.cohort !== cohort || used.has(row.conversation)) continue;
      used.add(row.conversation);
      rows.push(row);
      if (rows.length === 12) break;
    }
    return rows;
  };
  const rows = [...take('leading-edit'), ...take('adjacent-write')];
  const selectionDigest = digest(JSON.stringify(rows.map(({ id, promptDigest }) => [id, promptDigest])));
  return { rows, manifestDigest, selectionDigest };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { rows, manifestDigest, selectionDigest } = selectEditorialRoles();
  console.log(JSON.stringify({ manifestDigest, selectionDigest, seed: editorialRolesSeed, replaySeeds,
    rows: rows.map(({ id, cohort, promptDigest }) => ({ id, cohort, promptDigest })) }, null, 2));
}
