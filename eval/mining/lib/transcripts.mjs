/**
 * eval/mining/lib/transcripts.mjs — the failure-transcript side of the miner's input.
 *
 * The M5 spec mines TWO kinds of evidence: the local corpora (Dolly / TruthfulQA / webmeet) and
 * the system's OWN failures. A failure turn is what the last eval run measured as bad:
 *
 *   coh < 4.0 (the metric's `weird` flag)  ·  flu < 5.5  ·  repeat=true  ·  auto check = FAIL
 *
 * Two recorded artifacts carry that evidence, and both are read here rather than re-derived:
 *
 *   eval/last-run.json          per-turn metrics (flu, coh, natAuto, repeat, weird) and the auto
 *                               check verdicts — the authoritative numbers.
 *   eval/judge/tasks/*.md       the transcripts (user/assistant text per turn) the numbers belong
 *                               to. One file per case × strategy: `<case>.<strategy>.md`.
 *
 * Nothing here replays the pipeline: `mine-rules.mjs` joins these records with a fresh replay only
 * to recover intent_kind/q_kind (which the recorded artifacts do not store), and the manifest says
 * so. A stale last-run therefore degrades the evidence, never silently invents it.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FAILURE } from './spec.mjs';

export const LAST_RUN = fileURLToPath(new URL('../../last-run.json', import.meta.url));
export const JUDGE_TASKS_DIR = fileURLToPath(new URL('../../judge/tasks', import.meta.url));

/** Parse one judge task file into { caseId, strategy, nlu, turns: [{ n, user, assistant }] }. */
export function parseJudgeTask(text, file = '') {
  const name = basename(String(file || ''));
  const [caseId = '', strategy = ''] = name.replace(/\.md$/, '').split('.');
  const header = /case "([^"]+)" · strategy "([^"]+)" · nlu "([^"]+)"/.exec(String(text));
  const turns = new Map();
  for (const line of String(text ?? '').split('\n')) {
    const m = /^-\s+(\d+)\s+(user|assistant):\s?(.*)$/.exec(line.trim());
    if (!m) continue;
    const n = Number(m[1]);
    if (!turns.has(n)) turns.set(n, { n, user: '', assistant: '' });
    turns.get(n)[m[2]] = m[3];
  }
  return {
    caseId: header?.[1] || caseId,
    strategy: header?.[2] || strategy,
    nlu: header?.[3] || 'spacy',
    file: name,
    turns: [...turns.values()].sort((a, b) => a.n - b.n),
  };
}

/** Every recorded transcript under eval/judge/tasks. */
export function loadJudgeTranscripts(dir = JUDGE_TASKS_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => parseJudgeTask(readFileSync(join(dir, f), 'utf8'), f));
}

/** The recorded eval run (metrics + auto verdicts), or null when it has not been run yet. */
export function loadLastRun(path = LAST_RUN) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Join the recorded metrics with the recorded transcripts into one flat list of assistant turns.
 *
 * Each record: { caseId, strategy, nlu, turn, user, reply, flu, coh, natAuto, weird, repeat,
 * autoOk, autoExpected, flags }. `autoOk` is undefined for a turn no check covers.
 */
export function collectRecordedTurns({ lastRun = loadLastRun(), transcripts = loadJudgeTranscripts() } = {}) {
  const bySlot = new Map();
  for (const t of transcripts) bySlot.set(`${t.caseId}|${t.strategy}`, t);
  const out = [];
  if (!lastRun?.results) return out;
  for (const [nlu, byCase] of Object.entries(lastRun.results)) {
    for (const [caseId, byStrategy] of Object.entries(byCase || {})) {
      for (const [strategy, slot] of Object.entries(byStrategy || {})) {
        const transcript = bySlot.get(`${caseId}|${strategy}`);
        const replyOf = new Map((transcript?.turns || []).map((t) => [t.n, t.assistant]));
        const userOf = new Map((transcript?.turns || []).map((t) => [t.n, t.user]));
        const autoOf = new Map((slot.auto?.checks || []).map((c) => [c.turn, c]));
        for (const t of slot.metrics?.turns || []) {
          const check = autoOf.get(t.turn);
          out.push({
            caseId,
            strategy,
            nlu,
            turn: t.turn,
            user: userOf.get(t.turn) || '',
            reply: replyOf.get(t.turn) || check?.actual || '',
            flu: t.flu,
            coh: t.coh,
            natAuto: t.natAuto,
            weird: t.weird === true || (Number.isFinite(t.coh) && t.coh < FAILURE.cohMax),
            repeat: t.repeat === true,
            flags: t.flags || [],
            autoOk: check ? check.ok === true : undefined,
            autoExpected: check?.expected || null,
          });
        }
      }
    }
  }
  return out;
}

/** One-line reason a recorded turn counts as a failure (empty when it does not). */
export function failureReasons(turn) {
  const reasons = [];
  if (turn.weird) reasons.push('weird');
  if (Number.isFinite(turn.flu) && turn.flu < FAILURE.fluMax) reasons.push('flu');
  if (turn.repeat) reasons.push('repeat');
  if (turn.autoOk === false) reasons.push('auto');
  return reasons;
}

/** Group content tokens of a reply that do NOT belong to the user's turn or its targets. */
export function intrusionStems(replyText, userText) {
  const asked = new Set(
    String(userText ?? '').toLowerCase().split(/[^a-z0-9']+/).filter(Boolean),
  );
  const reply = String(replyText ?? '').toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);
  const seen = new Set();
  for (const token of reply) {
    if (token.length < 4 || asked.has(token)) continue;
    seen.add(token.replace(/(ing|ed|es|s)$/, ''));
  }
  return [...seen].sort();
}
