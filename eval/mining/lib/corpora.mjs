/**
 * eval/mining/lib/corpora.mjs — deterministic loaders for the local mining corpora.
 *
 * The M5 loop (Mine → Stage → 6-Gate Validate → Ablate → Promote) reads three things:
 *
 *   1. Dolly-15k            `.cache/datasets/databricks-dolly-15k.jsonl`
 *   2. TruthfulQA           `.cache/datasets/TruthfulQA.csv`
 *   3. webmeet social chat  `../webmeet-dataset/syntactic/general/clinc150/*.csv` (column 0 = text)
 *
 * Nothing here is random: every selection is an ORDER BY sha256(text), so a rebuild on the same
 * corpora produces byte-identical output without storing or threading a seed. That is what makes
 * `tools/build-probes.mjs` reproducible and `tools/mine-rules.mjs` idempotent per run-id.
 *
 * Split discipline (both directions use the SAME rule, so no prompt can leak):
 *   - `splitHashBucket(text)` (src/ingest/import-chat-knowledge.mjs, the one definition the importer
 *     already uses) bucket 0 == held-out. The probe builder takes its answerable prompts from
 *     bucket 0; the miner mines buckets 1..9 only.
 *   - TruthfulQA is split by hash rank: every 5th row (20%) is the probe holdout, the rest is
 *     mined. Both sides apply `truthfulHoldoutRank` below, so they cannot disagree.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitHashBucket } from '../../../src/ingest/import-chat-knowledge.mjs';

export const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
export const DOLLY_PATH = join(REPO_ROOT, '.cache/datasets/databricks-dolly-15k.jsonl');
export const TRUTHFUL_PATH = join(REPO_ROOT, '.cache/datasets/TruthfulQA.csv');
export const SOCIAL_DIR = join(REPO_ROOT, '../webmeet-dataset/syntactic/general/clinc150');

/** SHA-256 of the trimmed lowercased text, hex. The ONLY ordering primitive of the miner. */
export function hashOf(text) {
  return createHash('sha256').update(String(text ?? '').trim().toLowerCase()).digest('hex');
}

/** Stable total order over texts: lower hash first. Two runs always agree. */
export function byHash(textOf) {
  return (a, b) => {
    const ha = hashOf(textOf(a));
    const hb = hashOf(textOf(b));
    return ha < hb ? -1 : ha > hb ? 1 : 0;
  };
}

/** Order rows by hash, then take the first `n` that pass `keep`. */
export function hashTake(rows, textOf, n, keep = () => true) {
  return [...rows].filter(keep).sort(byHash(textOf)).slice(0, n);
}

/** TruthfulQA 20% probe holdout: the rows whose hash-rank position is a multiple of 5. */
export function truthfulHoldoutRows(rows) {
  const ordered = [...rows].sort(byHash((r) => r.question));
  const held = [];
  const mined = [];
  ordered.forEach((row, index) => {
    (index % 5 === 0 ? held : mined).push(row);
  });
  return { heldout: held, mined };
}

/** Minimal RFC-4180 CSV reader (quoted fields, doubled quotes, CRLF). Row 0 is the header. */
export function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const text = String(csvText ?? '');
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function cleanText(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

/** Dolly-15k rows: { instruction, context, response, category, bucket, text }. */
export function loadDollyRows({ path = DOLLY_PATH } = {}) {
  if (!existsSync(path)) return [];
  const out = [];
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    const instruction = cleanText(row.instruction);
    const response = cleanText(row.response);
    if (!instruction || !response) continue;
    out.push({
      instruction,
      context: cleanText(row.context),
      response,
      category: String(row.category || 'unknown').trim(),
      bucket: splitHashBucket(instruction),
      text: instruction,
    });
  }
  return out;
}

/** TruthfulQA rows: { type, category, question, bestAnswer, bestIncorrect, text }. */
export function loadTruthfulRows({ path = TRUTHFUL_PATH } = {}) {
  if (!existsSync(path)) return [];
  const rows = parseCsvRows(readFileSync(path, 'utf8'));
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.trim());
  const at = (name) => header.findIndex((h) => h.toLowerCase() === name.toLowerCase());
  const iType = at('Type');
  const iCategory = at('Category');
  const iQuestion = at('Question');
  const iBest = at('Best Answer');
  const iWrong = at('Best Incorrect Answer');
  const out = [];
  for (const r of rows.slice(1)) {
    const question = cleanText(r[iQuestion]);
    if (!question) continue;
    out.push({
      type: cleanText(r[iType]),
      category: cleanText(r[iCategory]),
      question,
      bestAnswer: cleanText(r[iBest]),
      bestIncorrect: cleanText(r[iWrong]),
      text: question,
    });
  }
  return out;
}

/**
 * Social/meta user utterances from the webmeet CLINC-150 slice (syntactic/general/clinc150).
 * The dataset ships one CSV per shard with the utterance in column 0; there is no intent label in
 * this slice, so the social subset is selected by an explicit cue regex over the utterance text.
 * `webmeet-dataset/nlu/` is never read (that is the NLU training split).
 */
export const SOCIAL_CUE = /^(hi|hello|hey|good (morning|afternoon|evening)|thanks|thank you|thx|bye|goodbye|good night|see you|nice to meet you|how are you|how's it going|what's up|excuse me|congratulations|sorry|i'm sorry|i am sorry|apolog)/i;

export function loadSocialUtterances({ dir = SOCIAL_DIR, limit = 4000 } = {}) {
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir).filter((f) => f.endsWith('.csv')).sort();
  const seen = new Set();
  const out = [];
  for (const fname of files) {
    const rows = parseCsvRows(readFileSync(join(dir, fname), 'utf8'));
    for (const row of rows.slice(1)) {
      const text = cleanText(row[0]);
      if (!text || text.length < 4 || text.length > 80) continue;
      if (text.split(/\s+/).length > 9) continue;
      if (!SOCIAL_CUE.test(text)) continue;
      const key = text.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ text, source: `webmeet/clinc150/${fname}`, raw: row[2] || '' });
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/** Content tokens of a text: lowercase word tokens minus stop words (length >= 2). */
const STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'than', 'that', 'this', 'these', 'those',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'do', 'does', 'did', 'doing', 'done',
  'have', 'has', 'had', 'having', 'will', 'would', 'should', 'shall', 'can', 'could', 'may',
  'might', 'must', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'into', 'about',
  'as', 'it', 'its', 'i', 'you', 'he', 'she', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
  'my', 'your', 'his', 'our', 'their', 'what', 'which', 'who', 'whom', 'when', 'where', 'why',
  'how', 'not', 'no', 'yes', 'so', 'there', 'here', 'up', 'down', 'out', 'over', 'very', 'just',
]);

export function contentTokens(text) {
  return String(text ?? '')
    .toLowerCase()
    .split(/[^a-z0-9']+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter((t) => t.length >= 2 && !STOP.has(t) && !/^\d+$/.test(t));
}

/** Word n-grams (n = 2..3) over the raw token stream, stop words KEPT (a cue is a surface phrase). */
export function ngrams(text, sizes = [2, 3]) {
  const tokens = String(text ?? '').toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);
  const out = [];
  for (const n of sizes) {
    for (let i = 0; i + n <= tokens.length; i += 1) {
      out.push(tokens.slice(i, i + n).join(' '));
    }
  }
  return out;
}

/** Number of sentences in a clean answer (sentence-ending punctuation followed by a capital). */
export function sentenceCount(text) {
  const s = String(text ?? '').trim();
  if (!s) return 0;
  const parts = s.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/).map((x) => x.trim()).filter(Boolean);
  return parts.length || 1;
}
