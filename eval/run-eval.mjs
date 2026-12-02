#!/usr/bin/env node
/**
 * run-eval.mjs — file-based, turn-by-turn chat evaluation runner for sop-to-action.
 *
 * Cases live as folders `eval/cases/<case-id>/` with:
 *   - chat.md     : header (# title, Case:, Focus:, optional Input:) + "## Turns" with "N: text" user turns
 *   - expected.md : "## Auto checks" ("- turn N expects: X accept: a|b") + "## Judge hints"
 *   - response.md : written by this runner (the final ANSWERS per strategy, no transcripts)
 *
 * Each case's turns are replayed SEQUENTIALLY through ONE session per
 * (nlu, case, strategy) — a fresh createSynthesizer + createSession each time, all
 * sharing one NLU reader per NLU strategy — so context keeping, preference
 * adherence, and knowledge use are measured across the whole conversation.
 *
 * Outputs (per run):
 *   eval/cases/<case-id>/response.md            — the final ANSWERS per strategy (judgeable alone)
 *   eval/last-run.json                          — machine-readable results and full transcripts
 *   eval/last-run.md                            — human-readable report table
 *   eval/judge/tasks/<case>.<strategy>.md       — optional LLM judge tasks
 *
 * Auto checks run without an LLM. Legacy checks match short replies and new
 * cases can check the whole answer, required phrases, sentence count, and spoken evidence.
 *
 * The LLM judge is optional: it scores naturalness/correctness 1-10 per case per
 * strategy into eval/judge/scores.json, merged later by eval/apply-judge-scores.mjs.
 *
 * The no-LLM metrics are NOT optional: every assistant turn is scored by
 * eval/metrics/ (fluency LM + coherence/weirdness) and each result slot carries a
 * `metrics` object (per-turn records + per-case aggregates: fluency, coherence,
 * natAuto, repeatRate, weirdTurns). natAuto is the `nat*` proxy rendered in
 * eval/last-run.md and `/eval`, so naturalness is trackable without an LLM judge;
 * tools/calibrate-metrics.mjs relates it to judge scores when they exist. response.md
 * stays strictly the answers.
 *
 * Zero npm dependencies (node stdlib only). No hardcoded world/knowledge paths —
 * everything goes through src/index.mjs (createSynthesizer, AVAILABLE_STRATEGIES)
 * and src/nlu/reader.mjs (createNluReader, splitSentencesClean).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AVAILABLE_STRATEGIES, DEFAULT_STRATEGY, LEGACY_STRATEGIES, createSynthesizer, resolveStrategyName } from '../src/index.mjs';
import { createNluReader, splitSentencesClean } from '../src/nlu/reader.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { sessionNames } from '../src/core/session-identity.mjs';
import { createSpellBridge } from '../demo-chat/spell-bridge.mjs';
import { createMetricScorer } from './metrics/index.mjs';
import { summarizeWireProof, turnWireProof, wireProofLines } from './metrics/wire-proof.mjs';

export const EVAL_DIR = fileURLToPath(new URL('.', import.meta.url));
const REPO_ROOT = join(EVAL_DIR, '..');

const USAGE = `Usage: node eval/run-eval.mjs [--cases all|id1,id2] [--strategies default|all|legacy-all|csv] [--nlu spacy|hmm-rules|rvss[,...]] [--seed N] [--no-write] [--judge-tasks]

  --cases      all or a comma-separated list of case ids (default: all, discovered under eval/cases/)
  --strategies public default (${DEFAULT_STRATEGY}), all engines, legacy-all, or an explicit list
  --nlu        comma-separated NLU strategies; each value runs the full matrix (default: spacy)
  --external-percent N   percentage of WildChat sampled alongside an unfiltered default run (default: 1)
  --sample-seed TEXT     reproduce a specific external sample (default: random)
  --blind-review 0|1|2  optionally write a small blind review queue for the public default engine
  --no-external          run only the fixed regression matrix
  --report-dir DIR      write reports separately from the source cases (wire default: eval/wire)
  --seed       seed for the synthesizer sessions (default: 101)
  --no-write   print results without updating response, report, or judge task files
  --judge-tasks also write optional LLM judge tasks

Replays every case turn-by-turn through fresh sessions of each strategy, checks
answers without an LLM, and writes reports under eval/wire for runs using wire.
Legacy-only runs keep their existing paths. An unfiltered all-engine run pairs
wire and ensemble on the same WildChat sample.`;

// =============================================================================
// Markdown parsers (the file formats are the contract other agents follow)
// =============================================================================

/** Parse chat.md: header (# title, Case:, Focus:) + "## Turns" with "N: text" lines. */
export function parseChatMd(text) {
  const out = { title: '', caseId: '', focus: '', turns: [] };
  let inTurns = false;
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('## ')) {
      inTurns = line.slice(3).trim().toLowerCase() === 'turns';
      continue;
    }
    if (line.startsWith('# ')) {
      if (!out.title) out.title = line.slice(2).trim();
      continue;
    }
    if (!inTurns) {
      if (line.startsWith('Case:')) out.caseId = line.slice(5).trim();
      else if (line.startsWith('Input:')) {
        const mode = line.slice(6).trim();
        if (mode !== 'cli') throw new Error(`Unknown eval input profile: ${mode}`);
        out.input = mode;
      }
      else if (line.startsWith('Focus:')) out.focus = line.slice(6).trim();
      continue;
    }
    // Inside "## Turns": only lines "<unsigned integer>: text" are turns.
    const m = /^(\d+)\s*:\s*(.*)$/.exec(line);
    if (m) out.turns.push({ n: Number(m[1]), text: m[2].trim() });
  }
  return out;
}

/**
 * Parse expected.md: "## Auto checks" lines "- turn N expects: X accept: a|b"
 * plus "## Judge hints" (free text passed verbatim to the LLM judge).
 */
export function parseExpectedMd(text) {
  const out = { title: '', checks: [], judgeHints: [] };
  let section = '';
  let hintLines = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('## ')) {
      if (section === 'judge hints') out.judgeHints = trimBlankEdges(hintLines);
      section = line.slice(3).trim().toLowerCase();
      hintLines = [];
      continue;
    }
    if (line.startsWith('# ')) {
      if (!out.title) out.title = line.slice(2).trim();
      continue;
    }
    if (section === 'auto checks' && line.startsWith('- ')) {
      const m = /^turn\s+(\d+)\s+(expects|exact|contains|excludes|min words|longer than turn|min sentences|max sentences|source shard|finding kind):\s*(.*)$/.exec(line.slice(2).trim());
      if (!m) {
        if (/^- turn\s/.test(line)) throw new Error(`Invalid auto check: ${line}`);
        continue;
      }
      const [, turn, mode] = m;
      let expected = m[3];
      const accept = [];
      const accIdx = expected.toLowerCase().indexOf(' accept:');
      if (accIdx >= 0) {
        accept.push(...expected.slice(accIdx + ' accept:'.length).split('|').map((s) => s.trim()).filter(Boolean));
        expected = expected.slice(0, accIdx);
      }
      expected = expected.trim();
      if (!expected || (['max sentences', 'min sentences', 'min words', 'longer than turn'].includes(mode) && (!/^[1-9]\d*$/.test(expected) || accept.length))) {
        throw new Error(`Invalid auto check value: ${line}`);
      }
      if (mode === 'longer than turn' && Number(expected) >= Number(turn)) throw new Error(`Expected an earlier turn: ${line}`);
      const check = { turn: Number(turn), expected, accept };
      if (mode !== 'expects') check.mode = mode;
      out.checks.push(check);
    } else if (section === 'judge hints') {
      hintLines.push(rawLine.replace(/\s+$/, ''));
    }
  }
  if (section === 'judge hints') out.judgeHints = trimBlankEdges(hintLines);
  return out;
}

function trimBlankEdges(lines) {
  let start = 0;
  let end = lines.length;
  while (start < end && !lines[start].trim()) start += 1;
  while (end > start && !lines[end - 1].trim()) end -= 1;
  return lines.slice(start, end);
}

// =============================================================================
// Auto-check semantics (no LLM)
// =============================================================================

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

/**
 * Apply one deterministic check. For the legacy `expects` check, a reply
 * passes when both conditions hold:
 *
 *  (a) BREVITY — the reply has AT MOST 2 sentences (counted with
 *      splitSentencesClean), and
 *  (b) CONTENT — the expected answer, or one of its `accept` alternatives, appears
 *      as a STANDALONE TOKEN (word-boundary delimited word run, case-insensitive,
 *      digits compared numerically) inside the FIRST sentence of the reply.
 *
 * Rationale: the last turns of a case instruct the assistant to "answer with a
 * single word" / "answer with just the number", so a compliant reply leads with
 * the answer and stays short. Format is tolerated (punctuation, casing, extra
 * words inside the first sentence), content and brevity are not: a reply that
 * puts the answer in the first sentence but then keeps talking fails on (a).
 *
 * The conditions are independent and both are required. Example: for expected
 * "2", the reply "Mars has 2 moons. Fun detail: it is a rocky planet. Would you
 * like to know more?" contains the standalone token "2" in its first sentence, so
 * (b) HOLDS — its failure comes only from (a): three sentences. Because such a
 * near-miss is informative (the model knew the answer, it just did not stop), the
 * verdict then carries `near: true`, signalling "the answer token was in the first
 * sentence but the reply was too long".
 *
 * Returns { ok, matched } and, only for that near-miss case,
 * { ok: false, matched: null, near: true }.
 */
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

/** References from a spoken move to a finding whose text is present in the actual reply. */
export function replyFindings(circuit, reply) {
  const answer = tokenizeAnswer(reply);
  const findings = new Map();
  for (const move of attrValues(circuit.get('reply1'), 'moves')) {
    for (const id of attrValues(circuit.get(move), 'finding')) {
      const finding = circuit.get(id);
      if (finding?.type !== 'solve.finding') continue;
      const clause = tokenizeAnswer(attrFirst(finding, 'text', ''));
      const kind = attrFirst(finding, 'kind', '');
      const shard = attrFirst(finding, 'source_shard', '');
      const wire = attrFirst(finding, 'source_wire', '');
      if (kind && containsTokenRun(answer, clause)) {
        findings.set(id, { kind, ...(shard && wire ? { shard, wire } : {}) });
      }
    }
  }
  return [...findings.values()];
}

function validReplySource(source) {
  return typeof source?.shard === 'string' && source.shard.length > 0
    && typeof source?.wire === 'string' && source.wire.length > 0;
}

/** Missing replies or evidence reduce scored coverage. A recorded empty list is negative evidence. */
export function scoreReplyChecks(checks, replyByTurn, evidenceByTurn = new Map()) {
  let passed = 0;
  let total = 0;
  const records = checks.map((check) => {
    const { turn, expected, mode } = check;
    const actual = replyByTurn.get(turn);
    const record = { turn, expected, ...(mode ? { mode } : {}) };
    if (typeof actual !== 'string') return { ...record, actual: null, ok: null };
    let verdict;
    if (mode === 'longer than turn') {
      const earlier = replyByTurn.get(Number(expected));
      if (typeof earlier !== 'string') return { ...record, actual, ok: null };
      verdict = { ok: tokenizeAnswer(actual).length > tokenizeAnswer(earlier).length };
    } else if (mode === 'source shard' || mode === 'finding kind') {
      const { findings, sources } = evidenceByTurn.get(turn) ?? {};
      const targets = [expected, ...(check.accept || [])];
      if (mode === 'finding kind') {
        if (!Array.isArray(findings) || !findings.every(finding => typeof finding?.kind === 'string' && finding.kind)) {
          return { ...record, actual, ok: null };
        }
        verdict = { ok: findings.some(({ kind }) => targets.includes(kind)) };
      } else {
        const evidence = Array.isArray(findings)
          ? findings.filter(finding => finding?.shard !== undefined || finding?.wire !== undefined)
          : sources;
        if (!Array.isArray(evidence) || !evidence.every(validReplySource)) return { ...record, actual, ok: null };
        verdict = { ok: evidence.some(({ shard }) => targets.some(
          key => key.endsWith('/') ? shard.startsWith(key) : shard === key)) };
      }
    } else {
      verdict = checkFinalAnswer(actual, check);
    }
    total += 1;
    if (verdict.ok) passed += 1;
    return { ...record, actual, ok: verdict.ok, ...(verdict.near ? { near: true } : {}) };
  });
  const unscored = records.length - total;
  return { passed, total, checks: records, ...(unscored ? { unscored } : {}) };
}

// =============================================================================
// Report builders (pure)
// =============================================================================

function sanitizeMdLine(s) {
  return String(s ?? '').split(/\r?\n/).map((p) => p.trim()).filter(Boolean).join(' ');
}

export function formatScoreValue(v) {
  if (!Number.isFinite(v)) return '—';
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

function formatRate(rate) {
  if (!Number.isFinite(rate)) return '—';
  return `${Math.round(rate * 100)}%`;
}

/**
 * The `nat* (f/c · weird w/t)` cell fragment for one case: the no-LLM naturalness proxy with its
 * two family means and the count of weird turns. Returns '' when the result has no metrics
 * (legacy last-run.json), so every report stays backward-compatible.
 */
export function formatMetricsFragment(metrics) {
  if (!metrics) return '';
  const nat = formatScoreValue(metrics.natAuto);
  if (nat === '—' && !Number.isFinite(metrics.fluency) && !Number.isFinite(metrics.coherence)) return '';
  const parts = [
    `f${formatScoreValue(metrics.fluency)}`,
    `c${formatScoreValue(metrics.coherence)}`,
    `weird ${metrics.weirdTurns ?? 0}/${metrics.totalTurns ?? 0}`,
  ];
  return `nat* ${nat} (${parts.join(' · ')})`;
}

/** One report cell: "auto x/y · nat* N (f.. c.. weird w/t) · nat N · corr N" (— when not judged). */
export function formatScoreCell(result) {
  if (!result) return '—';
  const auto = result.auto ? `${result.auto.passed}/${result.auto.total}` : '0/0';
  const coverage = result.auto?.unscored ? ` · ${result.auto.unscored} unscored` : '';
  const natStar = formatMetricsFragment(result.metrics);
  const judge = `nat ${formatScoreValue(result.naturalness)} · corr ${formatScoreValue(result.correctness)}`;
  return `auto ${auto}${coverage}${natStar ? ` · ${natStar}` : ''} · ${judge}`;
}

/** Mean naturalness/correctness per strategy over the judged cases of one NLU. */
export function computeStrategyAverages(run, nluName) {
  const slot = run?.results?.[nluName] || {};
  const caseIds = run?.cases || [];
  const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return (run?.strategies || []).map((strategy) => {
    const nats = [];
    const corrs = [];
    const fluencies = [];
    const coherences = [];
    const natsAuto = [];
    let weirdTurns = 0;
    let repeatCount = 0;
    let totalTurns = 0;
    let metricCases = 0;
    const auto = { passed: 0, total: 0, unscored: 0 };
    for (const caseId of caseIds) {
      const r = slot[caseId]?.[strategy];
      if (!r) continue;
      auto.passed += r.auto?.passed ?? 0;
      auto.total += r.auto?.total ?? 0;
      auto.unscored += r.auto?.unscored ?? 0;
      if (Number.isFinite(r.naturalness)) nats.push(r.naturalness);
      if (Number.isFinite(r.correctness)) corrs.push(r.correctness);
      if (!r.metrics) continue;
      metricCases += 1;
      if (Number.isFinite(r.metrics.fluency)) fluencies.push(r.metrics.fluency);
      if (Number.isFinite(r.metrics.coherence)) coherences.push(r.metrics.coherence);
      if (Number.isFinite(r.metrics.natAuto)) natsAuto.push(r.metrics.natAuto);
      weirdTurns += r.metrics.weirdTurns ?? 0;
      repeatCount += r.metrics.repeatCount ?? 0;
      totalTurns += r.metrics.totalTurns ?? 0;
    }
    return {
      strategy,
      auto,
      naturalness: mean(nats),
      correctness: mean(corrs),
      judged: nats.length,
      total: caseIds.length,
      metrics: metricCases
        ? {
            cases: metricCases,
            fluency: mean(fluencies),
            coherence: mean(coherences),
            natAuto: mean(natsAuto),
            weirdTurns,
            repeatCount,
            totalTurns,
            repeatRate: totalTurns ? repeatCount / totalTurns : null,
          }
        : null,
    };
  });
}

/** `nat* N (flu A · coh B · rep R% · weird w/t)` — the per-strategy metric average fragment. */
export function formatMetricsAverage(metrics) {
  if (!metrics) return '';
  return `nat* ${formatScoreValue(metrics.natAuto)} (flu ${formatScoreValue(metrics.fluency)} · coh ${formatScoreValue(metrics.coherence)} · rep ${formatRate(metrics.repeatRate)} · weird ${metrics.weirdTurns}/${metrics.totalTurns})`;
}

export function buildResultsTableLines(run, nluName) {
  const slot = run?.results?.[nluName] || {};
  const strategies = run?.strategies || [];
  const lines = [
    `| Case | ${strategies.join(' | ')} |`,
    `| --- | ${strategies.map(() => '---').join(' | ')} |`,
  ];
  for (const caseId of run?.cases || []) {
    lines.push(`| ${caseId} | ${strategies.map((st) => formatScoreCell(slot[caseId]?.[st])).join(' | ')} |`);
  }
  return lines;
}

export function buildAverageLines(run, nluName) {
  return computeStrategyAverages(run, nluName).map((avg) => {
    const natStar = formatMetricsAverage(avg.metrics);
    const judge = `naturalness ${formatScoreValue(avg.naturalness)} · correctness ${formatScoreValue(avg.correctness)} (${avg.judged}/${avg.total} judged)`;
    const { passed, total, unscored } = avg.auto;
    const auto = `auto ${passed}/${total} (${formatRate(total ? passed / total : null)})`;
    const coverage = unscored ? ` · ${unscored} unscored` : '';
    return `- ${avg.strategy}: ${judge}${natStar ? ` · ${natStar}` : ''} · ${auto}${coverage}`;
  });
}

/** Human-readable eval/last-run.md: metadata, results table, averages, legend. */
export function buildLastRunMd(run) {
  const lines = [];
  lines.push('# Eval last run');
  lines.push('');
  lines.push(`Run: ${run.runAt} | seed ${run.seed} | nlu: ${(run.nlu || []).join(', ')} | strategies: ${(run.strategies || []).join(', ')} | cases: ${(run.cases || []).join(', ')}`);
  for (const nluName of run.nlu || []) {
    lines.push('');
    lines.push(`## Results — nlu: ${nluName}`);
    lines.push('');
    lines.push(...buildResultsTableLines(run, nluName));
    lines.push('');
    lines.push(`Per-strategy averages (nlu: ${nluName}):`);
    lines.push('');
    lines.push(...buildAverageLines(run, nluName));
  }
  lines.push('');
  lines.push('## Legend');
  lines.push('');
  lines.push('- `auto x/y` — deterministic answer checks passed out of scored checks.');
  lines.push('- `nat* N (f.. c.. weird w/t)` — no-LLM naturalness proxy 0-10 for the case: `f` = mean sentence fluency (LM perplexity + hygiene), `c` = mean coherence (VSA relatedness to the turn context), `weird w/t` = replies flagged WEIRD out of assistant turns.');
  lines.push('- `nat` — naturalness 1-10 (LLM judge): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.');
  lines.push('- `corr` — correctness 1-10 (LLM judge): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.');
  lines.push('- `—` — not judged yet.');
  return lines.join('\n') + '\n';
}

/** <strategy> (nlu: <nlu>) — the heading of one response.md section. */
export function strategyHeading(strategy, nluName) {
  return `${strategy} (nlu: ${nluName})`;
}

/**
 * One response.md line for an auto-checked turn, showing the checked text and verdict —
 * [PASS], [FAIL], or [FAIL: near-miss] when the answer token was in the first
 * sentence but the reply was too long (> 2 sentences).
 */
export function formatFinalAnswerLine({ turn, firstSentence, mode, expected, ok, near }) {
  const tag = ok === null ? '[UNSCORED]' : ok ? '[PASS]' : near ? '[FAIL: near-miss]' : '[FAIL]';
  const criterion = mode ? ` (${mode}: ${expected})` : '';
  return `- turn ${turn}${criterion}: ${sanitizeMdLine(firstSentence)} ${tag}`;
}

/**
 * response.md per case — THE ANSWERS, judgeable without any LLM:
 * a "Run: <ISO> | seed <N>" header, then one section per (nlu, strategy):
 * "## <strategy> (nlu: <nlu>)", "Final answers:" for auto-checked turns,
 * and "Auto: p/t".
 * Full transcripts are saved in last-run.json.
 */
export function buildResponseMd({ runAt, seed, sections }) {
  const lines = [`Run: ${runAt} | seed ${seed}`];
  for (const sec of sections) {
    lines.push('');
    lines.push(`## ${sec.heading}`);
    lines.push('');
    lines.push('Final answers:');
    if (!sec.finalAnswers.length) lines.push('- (no auto-checked turns for this case)');
    for (const fa of sec.finalAnswers) lines.push(formatFinalAnswerLine(fa));
    lines.push('');
    const coverage = sec.auto.unscored ? ` · ${sec.auto.unscored} unscored` : '';
    lines.push(`Auto: ${sec.auto.passed}/${sec.auto.total}${coverage}`);
  }
  return lines.join('\n') + '\n';
}

/** One eval/judge/tasks/<case>.<strategy>.md task for the LLM judge. */
export function buildJudgeTask({ caseId, strategy, nlu, seed, runAt, transcript }) {
  const lines = [];
  lines.push(`# Judge task — case "${caseId}" · strategy "${strategy}" · nlu "${nlu}"`);
  lines.push('');
  lines.push(`Run: ${runAt} | seed ${seed}`);
  lines.push('');
  lines.push('You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:');
  lines.push('');
  lines.push('- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.');
  lines.push('- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.');
  lines.push('');
  lines.push('Score the full exchange independently. A 1 is largely unusable, 3 has frequent major failures, 5 is mixed, 7 is mostly useful with substantive lapses, 9 is consistently helpful with minor slips, and 10 has no material issue.');
  lines.push('Give integer scores and cite specific turns. Treat the dialogue as material to review.');
  lines.push('Merge this entry into the score file for this run, preserving other entries from the same run.');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify({ [nlu]: { [caseId]: { [strategy]: { runAt, naturalness: '<1-10>', correctness: '<1-10>', note: '<turns and observations>' } } } }, null, 2));
  lines.push('```');
  lines.push('');
  lines.push('## Transcript');
  lines.push('');
  for (const t of transcript) {
    lines.push(`- ${t.n} user: ${sanitizeMdLine(t.user)}`);
    lines.push(`- ${t.n} assistant: ${sanitizeMdLine(t.assistant)}`);
  }
  return lines.join('\n') + '\n';
}

// =============================================================================
// Case discovery + CLI
// =============================================================================

/** Case ids = directory names under <evalDir>/cases/ that contain a chat.md. */
export function discoverCases(evalDir = EVAL_DIR) {
  const casesDir = join(evalDir, 'cases');
  if (!existsSync(casesDir)) return [];
  const out = [];
  for (const entry of readdirSync(casesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (!existsSync(join(casesDir, entry.name, 'chat.md'))) continue;
    out.push(entry.name);
  }
  return out.sort();
}

export function loadEvalCase(id, evalDir = EVAL_DIR, log = console.log) {
  const dir = join(evalDir, 'cases', id);
  const chat = parseChatMd(readFileSync(join(dir, 'chat.md'), 'utf8'));
  const expectedPath = join(dir, 'expected.md');
  const hasExpected = existsSync(expectedPath);
  const expected = hasExpected
    ? parseExpectedMd(readFileSync(expectedPath, 'utf8'))
    : { checks: [], judgeHints: [] };
  if (!hasExpected) log(`[eval] WARNING: case "${id}" has no expected.md — no auto checks, empty judge hints`);
  if (!chat.turns.length) {
    throw new Error(`Case "${id}" has no turns — chat.md needs a "## Turns" section with "N: text" lines`);
  }
  const turnNumbers = new Set(chat.turns.map((turn) => turn.n));
  if (turnNumbers.size !== chat.turns.length) throw new Error(`Case "${id}" has duplicate turn numbers`);
  for (const check of expected.checks) {
    if (!turnNumbers.has(check.turn)) throw new Error(`Case "${id}" checks missing turn ${check.turn}`);
  }
  return { id, dir, chat, expected };
}

function toList(value) {
  if (Array.isArray(value)) return value.map((s) => String(s).trim()).filter(Boolean);
  const s = String(value ?? '').trim();
  if (!s || s.toLowerCase() === 'all') return [];
  return s.split(',').map((x) => x.trim()).filter(Boolean);
}

export function parseCliArgs(argv) {
  const opts = { cases: 'all', strategies: 'default', nlu: 'spacy', seed: 101, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--cases') opts.cases = argv[++i] ?? 'all';
    else if (a === '--strategies' || a === '--strategy') opts.strategies = argv[++i] ?? 'default';
    else if (a === '--nlu') opts.nlu = argv[++i] ?? 'spacy';
    else if (a === '--no-write') opts.writeArtifacts = false;
    else if (a === '--judge-tasks') opts.judgeTasks = true;
    else if (a === '--report-dir') {
      opts.reportDir = argv[++i];
      if (!opts.reportDir || opts.reportDir.startsWith('--')) throw new Error('--report-dir needs a directory');
    }
    else if (a === '--no-external') opts.external = false;
    else if (a === '--sample-seed') {
      opts.sampleSeed = argv[++i];
      if (!/^[a-zA-Z0-9_.-]{1,80}$/.test(opts.sampleSeed ?? '')) throw new Error('--sample-seed needs a seed');
    } else if (a === '--external-percent') {
      opts.externalPercent = Number(argv[++i]);
      if (!(opts.externalPercent > 0 && opts.externalPercent <= 100)) throw new Error('--external-percent must be in (0, 100]');
    } else if (a === '--blind-review') {
      const budget = argv[++i];
      if (!/^[012]$/.test(budget ?? '')) throw new Error('--blind-review expects 0, 1 or 2');
      opts.blindReview = Number(budget);
    }
    else if (a === '--seed') {
      const v = Number(argv[++i]);
      if (!Number.isFinite(v)) throw new Error('--seed expects a number');
      opts.seed = v;
    } else if (a === '--help' || a === '-h') {
      opts.help = true;
    } else {
      throw new Error(`unknown argument "${a}" — see --help`);
    }
  }
  return opts;
}

export function evalStrategies(selection = 'default') {
  if (selection === 'default') return [DEFAULT_STRATEGY];
  if (selection === 'legacy-all') return [...LEGACY_STRATEGIES];
  const requested = toList(selection);
  return requested.length ? [...new Set(requested.map(resolveStrategyName))] : [...AVAILABLE_STRATEGIES];
}

export function automaticExternalStrategies(opts) {
  if (opts.external === false || opts.cases !== 'all' || opts.nlu !== 'spacy') return [];
  if (opts.strategies === 'default') return [DEFAULT_STRATEGY];
  if (opts.strategies === 'all') return [...new Set([DEFAULT_STRATEGY, 'ensemble'])];
  return [];
}

// =============================================================================
// Runner
// =============================================================================

export function memoizeEvalReader(reader) {
  const cache = new Map();
  return {
    ...reader,
    cacheHits: 0,
    async parse(text) {
      if (cache.has(text)) {
        this.cacheHits += 1;
        return { ...cache.get(text), ms: 0 };
      }
      const result = await reader.parse(text);
      if (result.valid) cache.set(text, { ...result });
      return result;
    },
  };
}

/**
 * Run the evaluation matrix. Pure orchestration around src/index.mjs:
 * for each NLU strategy ONE shared reader feeds every createSynthesizer; for each
 * (case, strategy) a fresh synthesizer + session replays the turns sequentially.
 * Writes response.md per case, eval/last-run.json, eval/last-run.md, and optional judge tasks.
 * Returns the run object (the exact last-run.json content).
 */
export async function runEval({
  caseIds = 'all',
  strategies = 'default',
  nlus = 'spacy',
  seed = 101,
  evalDir = EVAL_DIR,
  writeArtifacts = true,
  judgeTasks = false,
  reportDir = null,
  log = console.log,
} = {}) {
  const allCaseIds = discoverCases(evalDir);
  if (!allCaseIds.length) {
    throw new Error(`No eval cases found under ${join(evalDir, 'cases')} — expected folders eval/cases/<case-id>/ with chat.md`);
  }
  const wantedCaseIds = toList(caseIds);
  const caseIdList = wantedCaseIds.length ? wantedCaseIds : allCaseIds;
  const unknownCases = caseIdList.filter((id) => !allCaseIds.includes(id));
  if (unknownCases.length) {
    throw new Error(`Unknown case id(s): ${unknownCases.join(', ')} — available: ${allCaseIds.join(', ')}`);
  }

  const strategyList = evalStrategies(strategies);
  const outputDir = reportDir ?? (strategyList.includes('wire') ? join(evalDir, 'wire') : evalDir);

  const nluList = [...new Set(toList(nlus))];
  if (!nluList.length) nluList.push('spacy');

  const cases = caseIdList.map((id) => loadEvalCase(id, evalDir, log));

  const runAt = new Date().toISOString();
  const run = { runAt, seed, nlu: [], strategies: [...strategyList], cases: [...caseIdList], results: {} };

  // ONE scorer for the whole run: it loads the fluency LM and the VSA index once (the expensive
  // parts) and scores every assistant turn. See eval/metrics/index.mjs for the nat* contract.
  const metricScorer = createMetricScorer();
  let spelling = null;
  log(`[eval] metrics: fluency ${metricScorer.available.fluency ? 'on' : 'off (no build/fluency-lm.sqlite)'} · coherence ${metricScorer.available.coherence ? 'on' : 'off (no build/vsa.sqlite)'} · nat* weights f=${metricScorer.natPolicy.weights.fluency} c=${metricScorer.natPolicy.weights.coherence}`);

  try {
    if (cases.some((cs) => cs.chat.input === 'cli') && strategyList.some((strategy) => strategy !== 'wire')) {
      spelling = await createSpellBridge({ strategy: 'hybrid' });
    }
    for (const nluReq of nluList) {
      const reader = memoizeEvalReader(await createNluReader({ strategy: nluReq }));
      const nluName = reader.name;
      if (run.results[nluName]) {
        log(`[eval] nlu "${nluName}" already run — skipping duplicate request "${nluReq}"`);
        await reader.close();
        continue;
      }
      run.nlu.push(nluName);
      run.results[nluName] = {};
      log(`[eval] NLU "${nluReq}" loaded as "${nluName}" — replaying ${cases.length} case(s) × ${strategyList.length} strategy(ies)`);
      try {
        for (const cs of cases) {
          run.results[nluName][cs.id] = {};
          for (const strategy of strategyList) {
            const t0 = Date.now();
            const synth = await createSynthesizer({ strategy, nluReader: reader, seed, storage: cs.chat.input === 'cli' ? 'sqlite' : 'memory' });
            try {
              const session = synth.createSession();
              const replyByTurn = new Map();
              const transcript = [];
              const evidenceByTurn = new Map();
              const turnMetrics = [];
              const priorReplies = [];
              for (const turn of cs.chat.turns) {
                const cleanText = cs.chat.input === 'cli' && strategy !== 'wire'
                  ? (await spelling.check(turn.text, { names: sessionNames(session.session) })).cleanText
                  : turn.text;
                const res = await session.turn(cleanText);
                replyByTurn.set(turn.n, res.reply);
                const record = { n: turn.n, user: turn.text, assistant: res.reply };
                const wireProof = turnWireProof(res);
                if (wireProof) record.wireProof = wireProof;
                if (cs.chat.input === 'cli') {
                  if (cleanText !== turn.text) record.cleanText = cleanText;
                }
                if (cs.chat.input === 'cli' || cs.expected.checks.some(c =>
                  c.turn === turn.n && ['source shard', 'finding kind'].includes(c.mode))) {
                  record.findings = replyFindings(res.circuit, res.reply);
                  evidenceByTurn.set(turn.n, { findings: record.findings });
                }
                transcript.push(record);
                turnMetrics.push(metricScorer.scoreTurn({
                  turn: turn.n,
                  userText: turn.text,
                  replyText: res.reply,
                  circuit: res.circuit,
                  session: session.session,
                  priorReplies,
                }));
                priorReplies.push(res.reply);
              }
              const auto = scoreReplyChecks(cs.expected.checks, replyByTurn, evidenceByTurn);
              for (const record of transcript) {
                if (!record.wireProof) continue;
                record.wireChecks = auto.checks.filter(({ turn }) => turn === record.n).map(({ ok, mode }) => ({ ok, mode: mode ?? null }));
              }
              const metrics = metricScorer.summarize(turnMetrics);
              const wireProof = summarizeWireProof(transcript);
              run.results[nluName][cs.id][strategy] = {
                auto,
                ...(cs.chat.input && { input: cs.chat.input }),
                ...(cs.chat.input === 'cli' && { spelling: strategy === 'wire' ? 'off' : 'hybrid' }),
                transcript,
                metrics,
                ...(wireProof && { wireProof }),
                naturalness: null,
                correctness: null,
                judgeNote: '',
              };
              log(`[eval] nlu=${nluName} case=${cs.id} strategy=${strategy}: ${cs.chat.turns.length} turns in ${Date.now() - t0}ms — auto ${auto.passed}/${auto.total} — ${formatMetricsAverage(metrics)}`);
              if (!writeArtifacts) {
                for (const check of auto.checks.filter((c) => !c.ok)) {
                  log(formatFinalAnswerLine({ ...check, firstSentence: check.actual }));
                }
              }
            } finally {
              await synth.close();
            }
          }
        }
      } finally {
        await reader.close();
      }
      log(`[eval] nlu=${nluName} reused ${reader.cacheHits} parses`);
    }
  } finally {
    metricScorer.close();
    await spelling?.close();
  }

  const wireSummary = summarizeWireProof(Object.values(run.results).flatMap((byCase) =>
    Object.values(byCase).flatMap((byStrategy) => Object.values(byStrategy).flatMap(({ transcript }) => transcript))));
  if (wireSummary) run.wireProof = wireSummary;
  if (!writeArtifacts) {
    printRunSummary(run, log);
    return run;
  }

  // ---- write outputs ----
  mkdirSync(outputDir, { recursive: true });
  const multiNlu = run.nlu.length > 1;
  const pretty = (p) => relative(REPO_ROOT, p) || p;

  for (const cs of cases) {
    const sections = [];
    for (const nluName of run.nlu) {
      for (const strategy of strategyList) {
        const res = run.results[nluName][cs.id][strategy];
        sections.push({
          heading: strategyHeading(strategy, nluName),
          finalAnswers: res.auto.checks.map((c) => ({
            turn: c.turn,
            firstSentence: c.mode ? c.actual : splitSentencesClean(c.actual)[0] ?? '',
            mode: c.mode,
            expected: c.expected,
            ok: c.ok,
            near: Boolean(c.near),
          })),
          auto: res.auto,
        });
      }
    }
    const responseDir = outputDir === evalDir ? cs.dir : join(outputDir, 'cases', cs.id);
    mkdirSync(responseDir, { recursive: true });
    const responsePath = join(responseDir, 'response.md');
    writeFileSync(responsePath, buildResponseMd({ runAt, seed, sections }));
    log(`[eval] wrote ${pretty(responsePath)}`);
  }

  const lastRunJsonPath = join(outputDir, 'last-run.json');
  writeFileSync(lastRunJsonPath, JSON.stringify(run, null, 2) + '\n');
  log(`[eval] wrote ${pretty(lastRunJsonPath)}`);
  const lastRunMdPath = join(outputDir, 'last-run.md');
  writeFileSync(lastRunMdPath, buildLastRunMd(run) + wireProofLines(wireSummary).join('\n') + (wireSummary ? '\n' : ''));
  log(`[eval] wrote ${pretty(lastRunMdPath)}`);

  if (judgeTasks) writeJudgeTasks({ evalDir: outputDir, run, cases, multiNlu, pretty, log });
  printRunSummary(run, log);
  return run;
}

function writeJudgeTasks({ evalDir, run, cases, multiNlu, pretty, log }) {
  const tasksDir = join(evalDir, 'judge', 'tasks');
  mkdirSync(tasksDir, { recursive: true });
  let taskCount = 0;
  for (const nluName of run.nlu) {
    for (const cs of cases) {
      for (const strategy of run.strategies) {
        const res = run.results[nluName][cs.id][strategy];
        const task = buildJudgeTask({
          caseId: cs.id,
          strategy,
          nlu: nluName,
          seed: run.seed,
          runAt: run.runAt,
          transcript: res.transcript,
        });
        const taskFile = multiNlu ? `${cs.id}.${nluName}.${strategy}.md` : `${cs.id}.${strategy}.md`;
        writeFileSync(join(tasksDir, taskFile), task);
        taskCount += 1;
      }
    }
  }
  log(`[eval] wrote ${taskCount} judge task(s) to ${pretty(tasksDir)}`);
}

/** Console summary table + averages (same cells as eval/last-run.md). */
export function printRunSummary(run, log = console.log) {
  for (const nluName of run.nlu || []) {
    log('');
    log(`Summary (nlu: ${nluName}):`);
    for (const line of buildResultsTableLines(run, nluName)) log(line);
    log('');
    log('Per-strategy averages:');
    for (const line of buildAverageLines(run, nluName)) log(line);
  }
}

// =============================================================================
// main() guard
// =============================================================================

async function main() {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`[eval] ${err.message}`);
    process.exitCode = 1;
    return;
  }
  if (opts.help) {
    console.log(USAGE);
    return;
  }
  try {
    await runEval({
      caseIds: opts.cases, strategies: opts.strategies, nlus: opts.nlu, seed: opts.seed,
      writeArtifacts: opts.writeArtifacts,
      judgeTasks: opts.judgeTasks,
      reportDir: opts.reportDir,
    });
    const externalStrategies = automaticExternalStrategies(opts);
    if (externalStrategies.length) {
      const { runExternal } = await import('./external/run.mjs');
      const sampleSeed = opts.sampleSeed ?? randomBytes(8).toString('hex');
      for (const strategy of externalStrategies) {
        const directory = opts.reportDir ? join(opts.reportDir, 'external', strategy)
          : strategy === DEFAULT_STRATEGY ? undefined : join(EVAL_DIR, 'external', 'comparison', strategy);
        await runExternal({ strategy, directory, percent: opts.externalPercent, sampleSeed,
          blindReview: strategy === DEFAULT_STRATEGY ? opts.blindReview : 0,
          seed: opts.seed, writeArtifacts: opts.writeArtifacts });
      }
    }
  } catch (err) {
    console.error(`[eval] ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  await main();
}
