/**
 * eval/mining/lib/probe-runner.mjs — the ONE no-LLM measurement used by every mining gate.
 *
 * Three measurements, all replaying the real pipeline through `createSynthesizer` and scoring with
 * the M4 metric facade (`eval/metrics/index.mjs`) — no LLM anywhere, no judge, no network:
 *
 *   measureProbes  the 200 LOCKED held-out probes (eval/mining/probe/probes.jsonl). Each probe is
 *                  one fresh session, so a probe can never be "memorized" by session state.
 *                  Gate 3 reads `substantiveRate`/`clarifyRate` on the 150 answerable probes,
 *                  gate 4 reads `weirdTurns`/`natAuto`/`repeatRate`.
 *   measureCases   every eval case, replayed exactly like eval/run-eval.mjs (sequential turns in
 *                  ONE session per case × strategy, `checkFinalAnswer` on the auto checks) — but
 *                  WITHOUT writing response.md / last-run.json / judge tasks, so validation can
 *                  measure a staged batch without touching tracked eval artifacts.
 *   measureIntent  eval/intent/cases replayed structurally (kind + arg subset), the same checks
 *                  eval/intent/run-intent-eval.mjs runs; again without writing reports.
 *
 * Everything returns plain JSON: the caller (tools/validate-candidates.mjs) does the gate logic
 * and the baselines are stored as this object, so a baseline and a live measurement are compared
 * field by field.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSynthesizer } from '../../../src/index.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { attrFirst } from '../../../src/core/sop.mjs';
import { contentTokens } from '../../../src/vsa/hdc.mjs';
import { createMetricScorer } from '../../metrics/index.mjs';
import {
  checkFinalAnswer,
  discoverCases,
  parseChatMd,
  parseExpectedMd,
} from '../../run-eval.mjs';
import {
  checkIntentExpectation,
  loadIntentCases,
  readIntents,
} from '../../intent/run-intent-eval.mjs';
import { ANSWERABLE_KINDS, NON_ANSWER_MOVES, PROBES_PATH, isWeirdTurn } from './spec.mjs';

/** The eval root, and the case folder under it (`discoverCases` takes the ROOT, not the folder). */
export const EVAL_DIR = fileURLToPath(new URL('../..', import.meta.url));
export const CASES_DIR = fileURLToPath(new URL('../../cases', import.meta.url));

function round(x, digits = 3) {
  if (!Number.isFinite(x)) return null;
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

function mean(values) {
  const finite = values.filter((v) => Number.isFinite(v));
  return finite.length ? finite.reduce((a, b) => a + b, 0) / finite.length : null;
}

function rate(n, d) {
  return d ? round(n / d, 4) : 0;
}

/** The probes, parsed from the locked JSONL. */
export function loadProbes(path = PROBES_PATH) {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
}

/**
 * Classify one probe reply from the wires the turn published.
 *
 * `moves` are the `discourse.move` wires chat.reply planned: a `clarify` / `decline` /
 * `final_unknown` / `already_covered` move IS the reply, and none of them answers the question —
 * that is exactly the cowardice gate 3 forbids growing. Anything else (a token answer, a fact, a
 * social ack) is substantive. `grounded` is a deliberately crude no-LLM answerability proxy: the
 * reply shares at least one content token with the probe's expected answer.
 */
export function classifyReply({ replyText = '', circuit = null, expect = '' } = {}) {
  const moves = circuit && typeof circuit.byType === 'function'
    ? circuit.byType('discourse.move').map((w) => String(attrFirst(w, 'move', ''))).filter(Boolean)
    : [];
  const nonAnswerMoves = moves.filter((m) => NON_ANSWER_MOVES.has(m));
  const replyTokens = new Set(contentTokens(replyText));
  const expectTokens = contentTokens(expect);
  const grounded = expectTokens.some((t) => replyTokens.has(t));
  return {
    moves,
    nonAnswerMoves,
    substantive: Boolean(replyText && replyText.trim()) && nonAnswerMoves.length === 0,
    clarify: nonAnswerMoves.some((m) => m === 'clarify'),
    abstain: nonAnswerMoves.some((m) => m === 'final_unknown' || m === 'decline' || m === 'decline_command'),
    grounded,
  };
}

/**
 * Run every probe once through a fresh session and score it.
 *
 * @returns {{ records: object[], summary: object }}
 */
export async function measureProbes({
  probes = loadProbes(),
  strategy = 'decision-table',
  nlu = 'spacy',
  seed = 101,
  scorer = null,
  log = () => {},
} = {}) {
  if (!probes.length) throw new Error(`No probes at ${PROBES_PATH} — run tools/build-probes.mjs`);
  const reader = await createNluReader({ strategy: nlu });
  const metric = scorer || createMetricScorer();
  const synth = await createSynthesizer({ strategy, nluReader: reader, seed });
  const records = [];
  try {
    for (const probe of probes) {
      const session = synth.createSession();
      const res = await session.turn(probe.text);
      const scored = metric.scoreTurn({
        turn: records.length + 1,
        userText: probe.text,
        replyText: res.reply,
        circuit: res.circuit,
        session: session.session,
        priorReplies: [],
      });
      const cls = classifyReply({ replyText: res.reply, circuit: res.circuit, expect: probe.expect || '' });
      records.push({
        id: probe.id,
        kind: probe.kind,
        subtype: probe.subtype,
        text: probe.text,
        reply: res.reply,
        ...cls,
        flu: scored.flu,
        coh: scored.coh,
        natAuto: scored.natAuto,
        weird: isWeirdTurn(scored),
        repeat: scored.repeat === true,
        flags: scored.flags || [],
      });
      log(`[probe] ${probe.id} ${cls.substantive ? 'answer' : `non-answer(${cls.nonAnswerMoves.join(',')})`} — ${res.reply.slice(0, 70)}`);
    }
  } finally {
    if (typeof synth.close === 'function') await synth.close();
    if (typeof reader.close === 'function') await reader.close();
    if (!scorer && typeof metric.close === 'function') metric.close();
  }
  return { records, summary: summarizeProbes(records) };
}

/** Aggregate probe records into the numbers gates 3 and 4 compare. */
export function summarizeProbes(records = []) {
  const answerable = records.filter((r) => ANSWERABLE_KINDS.has(r.kind));
  const byKind = {};
  for (const r of records) {
    const slot = byKind[r.kind] || { total: 0, substantive: 0, clarify: 0, abstain: 0, weird: 0, grounded: 0 };
    slot.total += 1;
    if (r.substantive) slot.substantive += 1;
    if (r.clarify) slot.clarify += 1;
    if (r.abstain) slot.abstain += 1;
    if (r.weird) slot.weird += 1;
    if (r.grounded) slot.grounded += 1;
    byKind[r.kind] = slot;
  }
  return {
    total: records.length,
    answerableTotal: answerable.length,
    substantiveRate: rate(answerable.filter((r) => r.substantive).length, answerable.length),
    clarifyRate: rate(answerable.filter((r) => r.clarify).length, answerable.length),
    abstainRate: rate(answerable.filter((r) => r.abstain).length, answerable.length),
    groundedRate: rate(answerable.filter((r) => r.grounded).length, answerable.length),
    weirdTurns: records.filter((r) => r.weird).length,
    repeatRate: rate(records.filter((r) => r.repeat).length, records.length),
    natAuto: round(mean(records.map((r) => r.natAuto)), 2),
    fluency: round(mean(records.map((r) => r.flu)), 2),
    coherence: round(mean(records.map((r) => r.coh)), 2),
    byKind,
  };
}

/**
 * Replay the eval cases exactly like eval/run-eval.mjs and return the auto-check and metric
 * results, WITHOUT writing any tracked artifact.
 *
 * @returns {{ cases: object, summary: object }} cases[caseId][strategy] = { passed, total, checks, metrics }
 */
export async function measureCases({
  caseIds = 'all',
  strategies = ['decision-table'],
  nlu = 'spacy',
  seed = 101,
  scorer = null,
  log = () => {},
} = {}) {
  const available = discoverCases(EVAL_DIR);
  const wanted = Array.isArray(caseIds) ? caseIds : String(caseIds).split(',').map((s) => s.trim()).filter(Boolean);
  const ids = !wanted.length || wanted.includes('all') ? available : wanted;
  const missing = ids.filter((id) => !available.includes(id));
  if (missing.length) throw new Error(`Unknown eval case(s): ${missing.join(', ')}`);
  const reader = await createNluReader({ strategy: nlu });
  const metric = scorer || createMetricScorer();
  const out = {};
  const turnRecords = [];
  try {
    for (const id of ids) {
      const dir = `${CASES_DIR}/${id}`;
      const chat = parseChatMd(readFileSync(`${dir}/chat.md`, 'utf8'));
      const expectedPath = `${dir}/expected.md`;
      const expected = existsSync(expectedPath)
        ? parseExpectedMd(readFileSync(expectedPath, 'utf8'))
        : { checks: [], judgeHints: [] };
      out[id] = {};
      for (const strategy of strategies) {
        const synth = await createSynthesizer({ strategy, nluReader: reader, seed });
        try {
          const session = synth.createSession();
          const replies = new Map();
          const turns = [];
          const priorReplies = [];
          for (const turn of chat.turns) {
            const res = await session.turn(turn.text);
            replies.set(turn.n, res.reply);
            const intents = readIntents(res.circuit);
            const question = intents.find((x) => x.kind === 'ask_question') || intents.find((x) => x.args?.['arg.q_kind']);
            turns.push({
              ...metric.scoreTurn({
                turn: turn.n,
                userText: turn.text,
                replyText: res.reply,
                circuit: res.circuit,
                session: session.session,
                priorReplies,
              }),
              // The failure-cluster miner groups by (intent_kind, q_kind): record what the turn
              // actually declared, so the miner never has to re-replay a case to learn it.
              userText: turn.text,
              intents: intents.map((x) => x.kind),
              qKind: question?.args?.['arg.q_kind'] || null,
            });
            priorReplies.push(res.reply);
          }
          const checks = expected.checks.map((ch) => {
            const actual = replies.get(ch.turn) || '';
            const verdict = checkFinalAnswer(actual, ch);
            return { turn: ch.turn, expected: ch.expected, actual, ok: verdict.ok };
          });
          const metrics = metric.summarize(turns);
          out[id][strategy] = {
            passed: checks.filter((c) => c.ok).length,
            total: checks.length,
            failedTurns: checks.filter((c) => !c.ok).map((c) => c.turn),
            checks,
            metrics,
          };
          for (const t of metrics.turns) {
            turnRecords.push({ caseId: id, strategy, ...t, reply: replies.get(t.turn) || '' });
          }
          log(`[cases] ${id}/${strategy}: auto ${out[id][strategy].passed}/${checks.length} · nat* ${metrics.natAuto} · weird ${metrics.weirdTurns}/${metrics.totalTurns}`);
        } finally {
          if (typeof synth.close === 'function') await synth.close();
        }
      }
    }
  } finally {
    if (typeof reader.close === 'function') await reader.close();
    if (!scorer && typeof metric.close === 'function') metric.close();
  }
  return { cases: out, turns: turnRecords, summary: summarizeCases(out, turnRecords) };
}

/** Auto-pass totals per case plus the run-level metric aggregates gate 2/4 compare. */
export function summarizeCases(cases = {}, turns = []) {
  const perCase = {};
  let passed = 0;
  let total = 0;
  for (const [caseId, byStrategy] of Object.entries(cases)) {
    perCase[caseId] = {};
    for (const [strategy, slot] of Object.entries(byStrategy)) {
      perCase[caseId][strategy] = { passed: slot.passed, total: slot.total };
      passed += slot.passed;
      total += slot.total;
    }
  }
  return {
    autoPassed: passed,
    autoTotal: total,
    autoRate: rate(passed, total),
    perCase,
    weirdTurns: turns.filter((t) => isWeirdTurn(t)).length,
    totalTurns: turns.length,
    repeatRate: rate(turns.filter((t) => t.repeat).length, turns.length),
    natAuto: round(mean(turns.map((t) => t.natAuto)), 2),
    fluency: round(mean(turns.map((t) => t.flu)), 2),
    coherence: round(mean(turns.map((t) => t.coh)), 2),
  };
}

/**
 * Replay the golden intent cases structurally (kind + `arg.*` subset), no reply text, no LLM and
 * no report files.
 *
 * @returns {{ groups: object[], passed: number, total: number, rate: number }}
 */
export async function measureIntent({
  strategy = 'decision-table',
  nlu = 'spacy',
  seed = 101,
  groups = null,
  log = () => {},
} = {}) {
  const cases = loadIntentCases({ groups });
  if (!cases.length) throw new Error('No intent cases under eval/intent/cases');
  const synth = await createSynthesizer({ strategy, storage: 'memory', nluStrategy: nlu, seed });
  const out = [];
  let passed = 0;
  let total = 0;
  try {
    for (const c of cases) {
      const checks = [];
      let groupPassed = 0;
      for (const u of c.utterances) {
        const session = synth.createSession();
        const res = await session.turn(u.text);
        const expectedList = c.expected.get(u.n) ?? [];
        const verdict = checkIntentExpectation(expectedList, readIntents(res.circuit));
        if (verdict.ok) groupPassed += 1;
        checks.push({ turn: u.n, text: u.text, ok: verdict.ok, note: verdict.note });
      }
      out.push({ id: c.caseId, passed: groupPassed, total: checks.length, failures: checks.filter((x) => !x.ok) });
      passed += groupPassed;
      total += checks.length;
      log(`[intent] ${c.caseId}: ${groupPassed}/${checks.length}`);
    }
  } finally {
    if (typeof synth.close === 'function') await synth.close();
  }
  return { groups: out, passed, total, rate: rate(passed, total) };
}
