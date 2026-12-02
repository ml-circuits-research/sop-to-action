import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitSentencesClean } from '../src/nlu/reader.mjs';
import { digest } from './external/sample.mjs';

const CASES = fileURLToPath(new URL('./cases/', import.meta.url));

function sectionLines(text, heading) {
  const lines = text.split(/\r?\n/u);
  const start = lines.findIndex((line) => line.trim().toLowerCase() === heading);
  if (start < 0) return [];
  const end = lines.findIndex((line, i) => i > start && /^##\s/u.test(line.trim()));
  return lines.slice(start + 1, end < 0 ? lines.length : end);
}

export function readFixedPool(directory = CASES) {
  const fingerprint = [];
  const cases = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((id) => {
      const chat = readFileSync(join(directory, id, 'chat.md'), 'utf8');
      const expected = readFileSync(join(directory, id, 'expected.md'), 'utf8');
      fingerprint.push([id, chat, expected]);
      const rows = sectionLines(chat, '## turns').map((line) => /^(\d+)\s*:\s*(.+)$/u.exec(line.trim())).filter(Boolean);
      if (!rows.length || rows.some((row, i) => Number(row[1]) !== i + 1)) {
        throw new Error(`Expected consecutive turn numbers in fixed case ${id}`);
      }
      const checks = parseExpectedMd(expected);
      if (checks.some(({ turn }) => turn < 1 || turn > rows.length)) throw new Error(`Invalid check turn in fixed case ${id}`);
      return { id, category: 'fixed', turns: rows.map((row) => row[2]), checks };
    });
  return { cases, manifestDigest: digest(JSON.stringify(fingerprint)) };
}

export function checkFixedTurn(item, turn, reply, transcript) {
  return item.checks.filter((check) => check.turn === turn).map((check) => {
    const mode = check.mode ?? 'expects';
    let ok = null;
    if (typeof reply === 'string' && mode !== 'source shard' && mode !== 'finding kind') {
      if (mode === 'longer than turn') {
        const earlier = transcript[Number(check.expected) - 1]?.assistant;
        if (typeof earlier === 'string') ok = tokenizeAnswer(reply).length > tokenizeAnswer(earlier).length;
      } else {
        ok = checkFinalAnswer(reply, check).ok;
      }
    }
    return { name: 'fixed_' + mode.replaceAll(' ', '_'), expected: check.expected, accept: check.accept, ok };
  });
}

function parseExpectedMd(text) {
  return sectionLines(text, '## auto checks').flatMap((line) => {
    if (!line.trim().startsWith('- turn ')) return [];
    const match = /^- turn\s+(\d+)\s+(expects|exact|contains|excludes|min words|longer than turn|min sentences|max sentences|source shard|finding kind):\s*(.*)$/u.exec(line.trim());
    if (!match) throw new Error(`Invalid auto check: ${line}`);
    const [, turn, mode, value] = match;
    const [expected, alternatives] = value.split(/\s+accept:\s*/iu, 2);
    const accept = alternatives?.split('|').map((target) => target.trim()).filter(Boolean) ?? [];
    const numeric = ['max sentences', 'min sentences', 'min words', 'longer than turn'].includes(mode);
    if (!expected || (numeric && (!/^[1-9]\d*$/u.test(expected) || accept.length))) {
      throw new Error(`Invalid auto check value: ${line}`);
    }
    if (mode === 'longer than turn' && Number(expected) >= Number(turn)) throw new Error(`Expected an earlier turn: ${line}`);
    return [{ turn: Number(turn), mode, expected: expected.trim(), accept }];
  });
}

const QUOTE_PAIRS = [
  ['"', '"'],
  ["'", "'"],
  ['\u201C', '\u201D'],
  ['\u2018', '\u2019'],
  ['\u00AB', '\u00BB'],
];

function stripSurroundingQuotes(s) {
  let out = String(s ?? '').trim();
  for (;;) {
    let stripped = false;
    for (const [open, close] of QUOTE_PAIRS) {
      if (out.length >= 2 && out.startsWith(open) && out.endsWith(close)) {
        out = out.slice(1, -1).trim();
        stripped = true;
        break;
      }
    }
    if (!stripped) return out;
  }
}

/** Normalize casing, whitespace, wrapping quotes, and final punctuation. */
export function normalizeAnswer(text) {
  let normalized = String(text ?? '').normalize('NFC').toLowerCase().replace(/\s+/gu, ' ').trim();
  for (;;) {
    const stripped = stripSurroundingQuotes(normalized.replace(/[.!?;:,．。！？；：， ]+$/u, ''));
    if (stripped === normalized) return normalized;
    normalized = stripped;
  }
}

const WORD_OR_NUMBER = /(?<![\p{L}\p{M}\p{N}])[+＋\-−－]?(?:\p{Nd}+(?:[.,．，٫٬]\p{Nd}+)*|[.．٫]\p{Nd}+)[\p{L}\p{M}\p{N}]*|[\p{L}\p{M}\p{N}]+/gu;
const DECIMAL = /^(?<sign>[+＋\-−－]?)(?<integer>\p{Nd}*)(?:[.．٫](?<fraction>\p{Nd}+))?$/u;
const DECIMAL_DIGIT = /^\p{Nd}$/u;

function asciiDigits(digits) {
  return Array.from(digits, (digit) => {
    const code = digit.codePointAt(0);
    if (code >= 48 && code <= 57) return digit;
    let start = code;
    while (DECIMAL_DIGIT.test(String.fromCodePoint(start - 1))) start -= 1;
    return String((code - start) % 10);
  }).join('');
}

function numberKey(token) {
  const parts = DECIMAL.exec(token)?.groups;
  if (!parts || (!parts.integer && !parts.fraction)) return null;
  const integer = asciiDigits(parts.integer).replace(/^0+/u, '') || '0';
  const fraction = asciiDigits(parts.fraction ?? '').replace(/0+$/u, '');
  const negative = /[\-−－]/u.test(parts.sign) && (integer !== '0' || fraction);
  return `${negative ? '-' : ''}${integer}.${fraction}`;
}

function answersEqual(a, b) {
  if (a === b) return true;
  const number = numberKey(a);
  return number !== null && number === numberKey(b);
}

/** Unicode words and whole numeric tokens, retaining adjacent signs and decimal separators. */
export function tokenizeAnswer(text) {
  return String(text ?? '').normalize('NFC').toLowerCase().match(WORD_OR_NUMBER) ?? [];
}

/**
 * True when `target` occurs as a STANDALONE token run inside `tokens`: the target's
 * word tokens appear consecutively in the reply's word tokens, so the match is
 * delimited by word boundaries on both sides. Single-token targets ("no", "2")
 * therefore match only whole tokens — "no" does not match inside "not"/"nope", and
 * "2" does not match "2024", "2.5", or "-2" — while a multi-word target such as
 * "mars has 2 moons" must appear as that whole phrase. Tokens compare with
 * answersEqual, so signed decimals compare numerically.
 */
function containsTokenRun(tokens, targetTokens) {
  if (!targetTokens.length || targetTokens.length > tokens.length) return false;
  for (let start = 0; start + targetTokens.length <= tokens.length; start++) {
    let hit = true;
    for (let k = 0; k < targetTokens.length; k++) {
      if (!answersEqual(tokens[start + k], targetTokens[k])) {
        hit = false;
        break;
      }
    }
    if (hit) return true;
  }
  return false;
}

const MAX_FINAL_ANSWER_SENTENCES = 2;

export function checkFinalAnswer(reply, check = {}) {
  const actual = String(reply ?? '');
  const targets = [check.expected, ...(Array.isArray(check.accept) ? check.accept : [])]
    .map((t) => (t == null ? '' : String(t)))
    .filter((t) => t.trim() !== '');
  if (check.mode === 'exact') {
    const normalized = normalizeAnswer(actual);
    const matched = targets.find((target) => normalized && normalized === normalizeAnswer(target));
    return { ok: matched !== undefined, matched: matched ?? null };
  }
  if (check.mode === 'contains' || check.mode === 'excludes') {
    const tokens = tokenizeAnswer(actual);
    const matched = targets.find((target) => containsTokenRun(tokens, tokenizeAnswer(target)));
    const ok = check.mode === 'contains' ? matched !== undefined : tokens.length > 0 && matched === undefined;
    return { ok, matched: matched ?? null };
  }
  if (check.mode === 'min words') {
    const ok = tokenizeAnswer(actual).length >= Number(check.expected);
    return { ok, matched: ok ? check.expected : null };
  }
  const sentences = splitSentencesClean(actual);
  if (check.mode === 'max sentences' || check.mode === 'min sentences') {
    const ok = sentences.length > 0 && (check.mode === 'min sentences' ? sentences.length >= Number(check.expected) : sentences.length <= Number(check.expected));
    return { ok, matched: ok ? check.expected : null };
  }
  const firstSentenceTokens = tokenizeAnswer(sentences[0] ?? '');
  const tooLong = sentences.length > MAX_FINAL_ANSWER_SENTENCES;
  for (const target of targets) {
    const targetTokens = tokenizeAnswer(normalizeAnswer(target));
    if (!targetTokens.length) continue;
    if (!containsTokenRun(firstSentenceTokens, targetTokens)) continue;
    if (tooLong) return { ok: false, matched: null, near: true };
    return { ok: true, matched: target };
  }
  return { ok: false, matched: null };
}
