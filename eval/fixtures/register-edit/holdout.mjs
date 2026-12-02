import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';
import { selectRegisterEdits } from './selection.mjs';

const seed = 'register-edit-independent-02';
const maxEach = 32;
const edit = /\b(?:rewrit\w*|reword\w*|rephras\w*|revis\w*|edit\w*|polish\w*|proofread\w*|mak\w*|turn\w*|convert\w*|chang\w*|adjust\w*|improv\w*|tighten\w*|shorten\w*|remov\w*|expand\w*|eliminat\w*|spell\w*)\b/iu;
const register = /\b(?:formal(?:ly|ity)?|professional(?:ly|ism)?|businesslike|business English|plain English|neutral tone|academic tone|workplace appropriate)\b/iu;
const concise = /\b(?:concise(?:ly)?|concision|wordiness|wordy|verbose|verbosity|redundan\w*|more succinct|more brief|filler words|unnecessary words|less wordy)\b/iu;
const expand = /\b(?:contractions?|contracted forms?)\b/iu;

function request(header) {
  if (header.length < 8 || header.length > 280 || !edit.test(header)) return [];
  return [register.test(header) && 'register', concise.test(header) && 'concise', expand.test(header) && 'contractions'].filter(Boolean);
}

export function detectHoldout(text) {
  if (text.length > 3600) return null;
  const prompt = text.trim();
  const candidates = [];
  for (const [index, match] of [...prompt.matchAll(/:\s+|\r?\n+/gu)].entries()) {
    if (index >= 10 || match.index > 280) break;
    const header = prompt.slice(0, match.index).trim();
    const source = prompt.slice(match.index + match[0].length).trim();
    const kinds = request(header);
    if (kinds.length && /\b[A-Za-z]{2,}\s+[A-Za-z]{2,}/u.test(source) && source.length >= 16) candidates.push({ kinds, source, header, form: 'directive_first' });
  }
  const trailing = /(?:\r?\n[ \t]*){2,}(?<instruction>[^\r\n]{8,280})$/u.exec(prompt);
  if (trailing) {
    const kinds = request(trailing.groups.instruction);
    const source = prompt.slice(0, trailing.index).trim();
    if (kinds.length && /\b[A-Za-z]{2,}\s+[A-Za-z]{2,}/u.test(source) && source.length >= 16) candidates.push({ kinds, source, header: trailing.groups.instruction, form: 'directive_last' });
  }
  return candidates[0] ?? null;
}

export function selectHoldout() {
  const { cases, manifestDigest } = readPool('wildchat-1m');
  const prior = selectRegisterEdits();
  const excluded = new Set([
    ...['general-transfer-01', 'conversation-transfer-02'].flatMap((s) => sampleCases(cases, 1, s).map(({ id }) => id)),
    ...[...prior.general, ...prior.explicit].map((row) => row.conversation),
  ]);
  const pool = cases.filter(({ id }) => !excluded.has(id));
  const hits = pool.flatMap(({ id, turns }) => turns.flatMap((prompt, index) => {
    const signal = detectHoldout(prompt);
    return signal ? [{ ...signal, id: id + '/turn-' + (index + 1), conversation: id, prompt }] : [];
  })).map((row) => ({ ...row, hash: digest(seed + '\0' + row.id) }))
    .sort((left, right) => left.hash.localeCompare(right.hash));
  const assigned = new Set();
  const take = (filter) => {
    const rows = [];
    for (const row of hits) {
      if (!filter(row) || assigned.has(row.conversation)) continue;
      assigned.add(row.conversation);
      rows.push(row);
      if (rows.length === maxEach) break;
    }
    return rows;
  };
  const explicit = take(({ kinds }) => kinds.includes('contractions'));
  const general = take(({ kinds }) => !kinds.includes('contractions'));
  const snapshotDigest = digest(JSON.stringify([...general, ...explicit].map(({ id }) => id)));
  return { general, explicit, stats: {
    seed, manifestDigest, snapshotDigest, maxEach, excludedConversations: excluded.size,
    conversations: pool.length, turns: pool.reduce((sum, { turns }) => sum + turns.length, 0),
    matches: hits.length, matchedConversations: new Set(hits.map(({ conversation }) => conversation)).size,
    expansionMatches: hits.filter(({ kinds }) => kinds.includes('contractions')).length,
    selectedGeneral: general.length, selectedExplicit: explicit.length,
  } };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  console.log(JSON.stringify(selectHoldout().stats, null, 2));
}
