// Topic-blind selection. No prompt or selected external ID is printed.
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const heldOut = ['general-transfer-01', 'conversation-transfer-02'];
const seed = 'writing-sentence-count-transfer-01';
const capacity = 48;
const maximumCharacters = 300;
const oldFictionDigest = '7c6f7affd11ca947d5334e7de4583ffa2dab08242c3ac4df14f5dec3aa220b97';
const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const amount = `([0-9]{1,3}|${words.join('|')})`;
const command = /^(?:please[ ,]+)?(?:(?:can|could|would) you )?(?:write|rewrite|draft|compose|create|generate|tell|make)(?: (?:me|us|up))?\s+/iu;
const boundTail = new RegExp(String.raw`\b(?:in|using)\s+(?:(exactly|at most|no more than)\s+)?${amount}\s+sentences?\b`, 'giu');
const boundPrefix = new RegExp(String.raw`^(?:(exactly|at most|no more than)\s+)?${amount}\s+sentences?\b`, 'iu');
const compound = new RegExp(String.raw`\b(?:a|an|one)\s+${amount}[- ]sentence\s+(?:story|tale|poem|essay|speech|article|paragraph|summary|letter|email|report|description|reflection)\b`, 'giu');

function countRequest(text) {
  const prompt = text.trim();
  if (prompt.length > maximumCharacters || /[\r\n"“”`]/u.test(prompt)) return null;
  const prefix = command.exec(prompt);
  if (!prefix) return null;
  const rest = prompt.slice(prefix[0].length);
  const candidates = [
    ...[...rest.matchAll(boundTail)].map((match) => [match[1], match[2]]),
    ...[...rest.matchAll(compound)].map((match) => [undefined, match[1]]),
  ];
  const bare = boundPrefix.exec(rest);
  if (bare) candidates.push([bare[1], bare[2]]);
  if (candidates.length !== 1) return null;
  const [qualifier, value] = candidates[0];
  const count = words.includes(value.toLowerCase()) ? words.indexOf(value.toLowerCase()) : Number(value);
  return {
    count, maximum: ['at most', 'no more than'].includes(qualifier?.toLowerCase()),
    fictionWord: /\b(?:story|tale)\b/iu.test(rest),
  };
}

export function selectBoundedWriting(prior = resolve(root, '.cache/fiction-wildchat-transfer/before.json')) {
  const { cases, manifestDigest } = readPool('wildchat-1m');
  const fiction = JSON.parse(readFileSync(prior, 'utf8'));
  const fictionIds = fiction.rows.map(({ id }) => id);
  if (fiction.selection?.manifestDigest !== manifestDigest || fictionIds.length !== 64
    || digest(JSON.stringify(fictionIds)) !== oldFictionDigest || fictionIds.some((id) => !/\/turn-[1-9]\d*$/u.test(id))) {
    throw new Error('The predeclared 64-case fiction cohort exclusion is missing or invalid.');
  }
  const excluded = new Set([
    ...heldOut.flatMap((name) => sampleCases(cases, 1, name).map(({ id }) => id)),
    ...fictionIds.map((id) => id.replace(/\/turn-[1-9]\d*$/u, '')),
  ]);
  const development = cases.filter(({ id }) => !excluded.has(id));
  const candidates = development.flatMap((row) => {
    const matches = row.turns.flatMap((prompt, index) => {
      const requested = countRequest(prompt);
      return requested ? [{ ...requested, prompt, index, rank: digest(seed + '\0' + row.id + '\0' + index) }] : [];
    });
    return matches.length ? [{ ...row, matches, selected: matches.sort((a, b) => a.rank.localeCompare(b.rank))[0] }] : [];
  });
  const quota = Math.min(capacity, candidates.length);
  const pct = quota === candidates.length ? 100 : 100 * (quota - 0.5) / candidates.length;
  const sampled = quota ? sampleCases(candidates, pct, seed) : [];
  if (sampled.length !== quota) throw new Error('Expected the exact independent sample quota.');
  const rows = sampled.map(({ id, selected: row }) =>
    ({ id: id + '/turn-' + (row.index + 1), prompt: row.prompt, count: row.count, maximum: row.maximum, fictionWord: row.fictionWord }));
  const stats = {
    manifestDigest, seed, capacity, maximumCharacters, excludedConversations: excluded.size,
    developmentConversations: development.length, developmentTurns: development.reduce((n, { turns }) => n + turns.length, 0),
    eligibleConversations: candidates.length, eligibleTurns: candidates.reduce((n, { matches }) => n + matches.length, 0),
    selected: rows.length, selectedExact: rows.filter(({ maximum }) => !maximum).length,
    selectedMaximum: rows.filter(({ maximum }) => maximum).length,
    selectedFictionWord: rows.filter(({ fictionWord }) => fictionWord).length,
    selectionDigest: digest(JSON.stringify(rows.map(({ id }) => id))),
  };
  return { rows, stats };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  console.log(JSON.stringify(selectBoundedWriting(process.argv[2]).stats, null, 2));
}
