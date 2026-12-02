import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';

const seed = 'register-edit-transfer-01';
const cap = 24;
const reserved = ['general-transfer-01', 'conversation-transfer-02'];
const directive = /^(?:please[ ,]+)?(?:(?:can|could|would) you )?(?:rewrite|rephrase|revise|edit|polish|make|change|convert|put|shorten|condense|trim|remove|eliminate|expand|replace|avoid|spell out|use)\b/iu;
const formal = /\b(?:more formal(?:ly)?|more professional(?:ly)?|(?:formal|professional|business|academic) (?:english|register|style|tone|language|wording)|(?:sound|make it) (?:formal|professional)|professionally)\b/iu;
const concise = /\b(?:wordiness|wordy|redundan(?:cy|cies|t)|concis(?:e|ely|ion)|unnecessary words|filler words)\b/iu;
const contractions = /\b(?:(?:expand|remove|avoid|replace|eliminate|spell out)\b.{0,48}\bcontractions?|(?:no|without) contractions?|contracted forms?)\b/iu;
const expansion = /\b(?:expand|spell out|replace)\b.{0,48}\b(?:contractions?|contracted forms?)\b/iu;

export function detectRegisterEdit(prompt) {
  if (typeof prompt !== 'string' || prompt.length > 2400) return null;
  const start = prompt.trim();
  const boundary = start.search(/[:\n]/u);
  if (!directive.test(start) || boundary < 0 || boundary > 240) return null;
  const header = start.slice(0, boundary).trim();
  const source = start.slice(boundary + 1).trim();
  if (!header || source.length < 12 || !/\b[A-Za-z]{2,}\s+[A-Za-z]{2,}/u.test(source)
    || /\b(?:do not|don't|never) (?:rewrite|rephrase|revise|edit|expand)\b/iu.test(header)) return null;
  const kinds = [
    ...(formal.test(header) ? ['register'] : []),
    ...(concise.test(header) ? ['concise'] : []),
    ...(contractions.test(header) ? ['contractions'] : []),
  ];
  const leading = header.replace(/^(?:please[ ,]+)?(?:(?:can|could|would) you )?/iu, '')
    .match(/^[A-Za-z]+/u)?.[0].toLowerCase();
  const verbBin = ['rewrite', 'rephrase', 'revise', 'edit', 'polish'].includes(leading) ? 'rewrite_edit'
    : ['make', 'change', 'convert', 'put', 'use'].includes(leading) ? 'make_change'
    : ['shorten', 'condense', 'trim', 'remove', 'eliminate'].includes(leading) ? 'remove_shorten'
    : ['expand', 'replace', 'spell'].includes(leading) ? 'expand_replace' : 'other';
  return kinds.length ? { kinds, explicitExpansion: expansion.test(header), source, verbBin } : null;
}

export function selectRegisterEdits() {
  const { cases, manifestDigest } = readPool('wildchat-1m');
  const excluded = new Set(reserved.flatMap((name) => sampleCases(cases, 1, name).map(({ id }) => id)));
  const pool = cases.filter(({ id }) => !excluded.has(id));
  const seen = pool.flatMap(({ id, turns }) => turns.flatMap((prompt, index) => {
    const detection = detectRegisterEdit(prompt);
    return detection ? [{ ...detection, id: id + '/turn-' + (index + 1), conversation: id, prompt }] : [];
  })).sort((a, b) => digest(seed + '\0' + a.id).localeCompare(digest(seed + '\0' + b.id)));
  const stratum = (rows) => [...new Map([...rows].reverse().map((row) => [row.conversation, row])).values()]
    .sort((a, b) => digest(seed + '\0' + a.id).localeCompare(digest(seed + '\0' + b.id))).slice(0, cap);
  const explicit = stratum(seen.filter(({ explicitExpansion }) => explicitExpansion));
  const general = stratum(seen.filter(({ explicitExpansion }) => !explicitExpansion));
  const stats = {
    manifestDigest, seed, cap, conversations: pool.length,
    turns: pool.reduce((sum, { turns }) => sum + turns.length, 0),
    excludedConversations: excluded.size,
    screenedTurns: seen.length, screenedConversations: new Set(seen.map(({ conversation }) => conversation)).size,
    byOperation: Object.fromEntries(['register', 'concise', 'contractions'].map((kind) => [
      kind, seen.filter(({ kinds }) => kinds.includes(kind)).length,
    ])),
    explicitExpansionTurns: seen.filter(({ explicitExpansion }) => explicitExpansion).length,
    generalSelected: general.length, explicitSelected: explicit.length,
    frozenSelectionDigest: digest(JSON.stringify([...general, ...explicit].map(({ id }) => id))),
  };
  return { stats, general, explicit };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(selectRegisterEdits().stats, null, 2));
}
