import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRng } from '../core/rng.mjs';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { splitSentencesClean } from '../nlu/reader.mjs';
import { createMetricScorer } from '../../eval/metrics/index.mjs';
import { realizeReply, replyText } from './common-reply.mjs';

const MEMBERS_FILE = fileURLToPath(new URL('../../knowledge/rules/ensemble/members.sop', import.meta.url));
const POLICY_FILE = fileURLToPath(new URL('../../knowledge/rules/ensemble/policy.sop', import.meta.url));
const ENSEMBLE_SCHEMA = fileURLToPath(new URL('../../schemas/w.s2a.ensemble.schema.sop', import.meta.url));

/** The `param.<name>` slots of a policy wire, keyed by `<name>` (numbers stay strings here). */
function paramSlots(wire) {
  const out = {};
  for (const [key, tokens] of Object.entries(wire.attrs || {})) {
    if (!key.startsWith('param.') || !tokens?.length) continue;
    out[key.slice('param.'.length)] = tokens[0];
  }
  return out;
}

function number(value, fallback = null) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function validateWires(wires, schemaFile) {
  if (!existsSync(schemaFile)) return;
  const check = new SchemaValidator([schemaFile]).validate(wires, { strictUnknownTypes: true });
  if (!check.ok) throw new Error(`Invalid ensemble data: ${JSON.stringify(check.violations.slice(0, 3))}`);
}

/**
 * The member strategies, READ FROM `knowledge/rules/ensemble/members.sop`. The strategy holds no
 * member list of its own: adding, disabling or re-prioritising an engine is a data edit. The wires
 * are schema-checked on load, so `strategy=ensemble` (a member containing itself) is rejected there.
 */
export function loadMembers(file = MEMBERS_FILE, schemaFile = ENSEMBLE_SCHEMA) {
  const wires = parseSop(readFileSync(file, 'utf8'));
  validateWires(wires, schemaFile);
  const members = [];
  for (const wire of wires) {
    if (wire.type !== 'ensemble.member') continue;
    const strategy = attrFirst(wire, 'strategy');
    if (!strategy) continue;
    members.push({
      id: wire.id,
      strategy,
      priority: number(attrFirst(wire, 'priority', 50), 50),
      enabled: attrFirst(wire, 'enabled', 'true') !== 'false',
      note: attrFirst(wire, 'note', ''),
    });
  }
  // A stable, declarative order: priority first, then the wire id, so two runs of the same data
  // always run the members in the same sequence (the seeded pick depends on it).
  members.sort((a, b) => (b.priority - a.priority) || a.strategy.localeCompare(b.strategy));
  return members;
}

/** The selection rules, READ FROM `knowledge/rules/ensemble/policy.sop` (weights, cues, reasons). */
export function loadPolicies(file = POLICY_FILE, schemaFile = ENSEMBLE_SCHEMA) {
  const wires = parseSop(readFileSync(file, 'utf8'));
  validateWires(wires, schemaFile);
  const policies = [];
  for (const wire of wires) {
    if (wire.type !== 'ensemble.policy') continue;
    policies.push({
      id: wire.id,
      name: attrFirst(wire, 'name', wire.id),
      kind: attrFirst(wire, 'kind'),
      whenCue: attrValues(wire, 'when.cue'),
      whenPlan: attrValues(wire, 'when.plan'),
      reason: attrFirst(wire, 'reason', null),
      params: paramSlots(wire),
    });
  }
  return policies;
}

/**
 * The policies that apply to this turn: those with no activation slot, plus those whose `when.cue`
 * fired or whose `when.plan` matches the state of the shared plan (`blocked` / `ready`).
 */
export function activePolicies(policies, cueValues, planState = null) {
  return policies.filter((policy) => {
    const cueOk = !policy.whenCue.length || policy.whenCue.some((cue) => cueValues.has(cue));
    const planOk = !policy.whenPlan?.length || (planState !== null && policy.whenPlan.includes(planState));
    return cueOk && planOk;
  });
}

/**
 * The state of the turn's plan, read from the SHARED circuit before any member forked from it —
 * the plan is computed once (src/index.mjs planTurnShared), so its verdict is the turn's verdict,
 * never a per-candidate judgement. `blocked` when the goal layer marked the goal blocked or
 * published a `plan.gap`; `ready` when the goal layer planned a satisfiable goal; null when no
 * goal layer ran for this turn.
 */
export function planStateOf(circuit) {
  if (!circuit) return null;
  const gaps = planGapsOf(circuit);
  const goals = circuit.activeByType ? circuit.activeByType('plan.goal') : circuit.byType('plan.goal');
  if (gaps.length) return 'blocked';
  if (goals.some((goal) => attrFirst(goal, 'status', '') === 'blocked')) return 'blocked';
  return goals.length ? 'ready' : null;
}

/** The gap wires of the plan, with the enumeration each one obliges a reply to realize. */
export function planGapsOf(circuit) {
  if (!circuit) return [];
  const wires = circuit.activeByType ? circuit.activeByType('plan.gap') : circuit.byType('plan.gap');
  return wires.map((wire) => ({
    requires: attrValues(wire, 'requires'),
    capability: attrFirst(wire, 'capability', ''),
    alternatives: attrValues(wire, 'alternatives'),
    nearest: attrValues(wire, 'nearest'),
  }));
}

/** The word set of a reply, case-folded: the exact test the enumeration compliance uses. */
function wordSet(text) {
  return new Set(String(text ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
}

/** How many of the gap's own `alternatives` this reply names, case-folded word by word. */
function enumeratedCount(words, gap) {
  return new Set(gap.alternatives
    .flatMap((alternative) => String(alternative).toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
    .filter((word) => words.has(word))).size;
}

/**
 * Does the reply realize the plan's gap? Every gap obliges the same thing: name the capability the
 * plan found no op for, and enumerate at least `minItems` of the `alternatives` the registry scan
 * derived. Exact word containment over the gap wire's OWN data — no similarity, no guess.
 */
function realizesGaps(text, gaps, minItems) {
  if (!gaps.length) return false;
  const words = wordSet(text);
  return gaps.every((gap) => {
    const capability = String(gap.capability || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const names = !capability.length || capability.every((word) => words.has(word));
    return names && enumeratedCount(words, gap) >= Math.max(1, minItems);
  });
}

/** The `lex.cue` values the shared grounding bound for the turn (the policy activation signal). */
function turnCueValues(circuits) {
  const values = new Set();
  for (const circuit of circuits) {
    if (!circuit) continue;
    for (const wire of circuit.byType('lex.cue')) {
      const value = attrFirst(wire, 'value', '');
      if (value) values.add(value);
      const token = attrFirst(wire, 'token', '');
      if (token) values.add(token);
    }
    if (values.size) break;
  }
  return values;
}

function countWords(text) {
  return String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
}

function reasonOf(policy) {
  if (!policy) return null;
  return policy.reason || policy.name || policy.kind || null;
}

function compareDesc(a, b) {
  const left = Number.isFinite(a) ? a : null;
  const right = Number.isFinite(b) ? b : null;
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return right - left;
}

/**
 * Rank the candidate replies and pick a winner. Pure and deterministic: the only randomness is the
 * per-candidate `tie` key the caller drew from its seeded rng.
 *
 * A candidate is `{ strategy, priority, text, metrics }` where `metrics` is the eval metric record
 * (`flu`, `coh`, `weird`, `repeat`) or null. The criteria are the ACTIVE policy wires, in the order
 * the docs of `policy.sop` state: blocked-plan disclosure, strict compliance, brevity compliance,
 * composite score, member priority, seeded tie. Every threshold and every reason code comes from
 * the policy data.
 *
 * Compliance outranks naturalness on purpose: when the turn constrains the shape of the answer
 * ("answer with a single word"), a reply that obeys the constraint must win even if a padded reply
 * scores better on fluency/coherence. The same order governs a BLOCKED plan (`planGaps`): the
 * candidate that discloses the missing capability and realizes the enumeration wins, so the picker
 * can never reward the best-written dodge. Without that order the constraint would only be a nudge.
 *
 * Returns `{ winner, ranking, reason }`; `reason` is the code of the criterion that actually
 * separated the winner from the runner-up (the code the 💭 line reports).
 */
export function rankCandidates({ candidates = [], policies = [], tieRng = null, planGaps = [] } = {}) {
  const scoring = policies.find((p) => p.kind === 'scoring') || null;
  const strict = policies.find((p) => p.kind === 'strict') || null;
  const blocked = policies.find((p) => p.kind === 'blocked') || null;
  const short = policies.find((p) => p.kind === 'short') || null;
  const priorityPolicy = policies.find((p) => p.kind === 'priority') || null;
  const tiePolicy = policies.find((p) => p.kind === 'tie_break') || null;

  const scored = candidates.map((candidate) => {
    const sentences = splitSentencesClean(candidate.text);
    const words = countWords(candidate.text);
    const firstWords = countWords(sentences[0] || '');
    const metrics = candidate.metrics || null;

    let quality = null;
    if (scoring && metrics) {
      const params = scoring.params;
      const terms = [];
      const add = (value, weight) => {
        const w = number(weight);
        if (!Number.isFinite(value) || !Number.isFinite(w)) return;
        terms.push(w * value);
      };
      add(metrics.flu, params['weight.fluency']);
      add(metrics.coh, params['weight.coherence']);
      const penalise = (flag, key) => {
        const penalty = number(params[key]);
        if (!flag || !Number.isFinite(penalty)) return;
        terms.push(-penalty);
      };
      penalise(metrics.weird, 'penalty.weird');
      penalise(metrics.repeat, 'penalty.repeat');
      // Padding is a cost of its own: every sentence beyond `free_sentences` is subtracted, so two
      // candidates with the same measured naturalness resolve towards the shorter reply.
      const sentencePenalty = number(params['penalty.sentence'], 0);
      const freeSentences = number(params['free_sentences'], 0);
      if (sentencePenalty > 0 && sentences.length > freeSentences) {
        terms.push(-sentencePenalty * (sentences.length - freeSentences));
      }
      if (terms.length) quality = terms.reduce((sum, term) => sum + term, 0);
    }

    let strictScore = null;
    let strictOk = null;
    if (strict) {
      const params = strict.params;
      const maxSentences = number(params.max_sentences, 1);
      const maxFirstWords = number(params.max_first_words, 3);
      strictOk = sentences.length <= maxSentences && firstWords <= maxFirstWords ? 1 : 0;
      strictScore = strictOk ? number(params.reward, 0) : -number(params.penalty, 0);
    }

    let shortScore = null;
    let shortOk = null;
    if (short) {
      const params = short.params;
      const maxSentences = number(params.max_sentences, 2);
      const maxWords = number(params.max_words, 12);
      shortOk = sentences.length <= maxSentences && words <= maxWords ? 1 : 0;
      shortScore = (shortOk ? number(params.reward, 0) : -number(params.penalty, 0))
        - number(params.word_weight, 0) * words;
    }

    // Blocked-plan compliance: does this candidate realize the enumeration the plan published?
    // Judged on the gap wire's own data, so it is as deterministic as the strict test.
    let blockedScore = null;
    let blockedOk = null;
    if (blocked) {
      const params = blocked.params;
      blockedOk = realizesGaps(candidate.text, planGaps, number(params.min_items, 1)) ? 1 : 0;
      blockedScore = blockedOk ? number(params.reward, 0) : -number(params.penalty, 0);
    }

    return {
      ...candidate,
      sentenceCount: sentences.length,
      wordCount: words,
      firstSentenceWords: firstWords,
      quality,
      blockedScore,
      blockedOk,
      strictScore,
      strictOk,
      shortScore,
      shortOk,
      tie: tieRng ? tieRng.next() : 0,
    };
  });

  const criteria = [
    { key: 'blockedScore', reason: reasonOf(blocked) },
    { key: 'strictScore', reason: reasonOf(strict) },
    { key: 'shortScore', reason: reasonOf(short) },
    { key: 'quality', reason: reasonOf(scoring) },
    { key: 'priority', reason: reasonOf(priorityPolicy) },
    { key: 'tie', reason: reasonOf(tiePolicy) },
  ].filter((criterion) => criterion.reason !== null);


  const ranking = [...scored].sort((left, right) => {
    for (const criterion of criteria) {
      const diff = compareDesc(left[criterion.key], right[criterion.key]);
      if (diff !== 0) return diff;
    }
    return 0;
  });

  let decisive = null;
  if (ranking.length > 1) {
    for (const criterion of criteria) {
      if (compareDesc(ranking[0][criterion.key], ranking[1][criterion.key]) !== 0) {
        decisive = criterion.reason;
        break;
      }
    }
  }
  const fallbackReason = reasonOf(blocked) || reasonOf(scoring) || reasonOf(priorityPolicy)
    || reasonOf(strict) || null;

  return { winner: ranking[0] || null, ranking, reason: decisive || fallbackReason };
}

/** One metric scorer per process: it loads the fluency LM + the VSA index, which is expensive. */
let sharedScorer = null;
function defaultScorer() {
  if (!sharedScorer) sharedScorer = createMetricScorer();
  return sharedScorer;
}

/**
 * Strategy 6: `ensemble`.
 *
 * The turn is formalized ONCE (the host's `soplang-nlu` circuit) and every enrolled member strategy
 * runs on that same formalization, each in its own session seat so one member's learnings cannot
 * leak into another's candidate. The ensemble composes no text and plans no move: each candidate is
 * the member's own `chat.reply` output, and the winner's circuit is returned verbatim.
 *
 * Selection is data (knowledge/rules/ensemble/members.sop + policy.sop): the members and their
 * priority order, the composite-score weights, the strict-answer and brevity rules, and the reason
 * codes all come from those wires. The score itself reuses the no-LLM metrics of `eval/metrics`
 * (`createMetricScorer`), so the same numbers that judge the system also rank its candidates.
 */
export class EnsembleStrategy {
  constructor({
    membersFile = MEMBERS_FILE,
    policyFile = POLICY_FILE,
    schemaFile = ENSEMBLE_SCHEMA,
    engineFor = null,
    scorerFactory = null,
  } = {}) {
    this.name = 'ensemble';
    this.engineFor = engineFor;
    this.scorerFactory = scorerFactory || defaultScorer;
    this.members = loadMembers(membersFile, schemaFile);
    this.policies = loadPolicies(policyFile, schemaFile);
    this.scorer = null;
  }

  /** Every enrolled member, in the declarative priority order (the schema rejects self-membership). */
  memberNames() {
    return this.members.filter((member) => member.enabled).map((member) => member.strategy);
  }

  async run(initialCircuit, ctx) {
    const started = performance.now();
    if (!this.engineFor) {
      throw new Error('ensemble: the host must inject a strategy factory (engineFor)');
    }

    const members = this.members.filter((member) => member.enabled && member.strategy !== this.name);
    const candidates = [];
    // The PLAN was computed once, on this circuit, before the members forked (src/index.mjs
    // planTurnShared). Read its verdict here — never per candidate — so the compliance criterion
    // judges every member against the SAME plan: did this reply realize the gap the plan published?
    const planGaps = planGapsOf(initialCircuit);
    const planState = planStateOf(initialCircuit);

    // --- 1. Every member, sequentially, on the ONE shared formalization ---------------------
    for (const member of members) {
      // Each member gets its own seat: a clone of the session, so the candidates are independent
      // and only the winner's learnings are committed to the live session below.
      const seat = structuredClone(ctx.session);
      const memberCtx = { ...ctx, traceScope: member.strategy, session: seat, rng: createRng(ctx.rng.int(0x7fffffff)) };
      // Each member gets its own fork of the ONE formalization: a member may rewrite the circuit in
      // place (the decision table does), and its copy must never reach another candidate.
      const memberInput = initialCircuit.fork();
      ctx.trace?.capture('strategy input', member.strategy, memberInput);
      const memberStart = performance.now();
      let result = null;
      let error = null;
      try {
        result = await this.engineFor(member.strategy).run(memberInput, memberCtx);
      } catch (err) {
        error = err?.message || String(err);
      }
      const circuit = result?.circuit || memberInput;
      ctx.trace?.capture(error ? 'member failed' : 'member output', member.strategy, circuit);
      candidates.push({
        strategy: member.strategy,
        priority: member.priority,
        circuit,
        session: seat,
        text: circuit ? replyText(circuit) : '',
        ms: performance.now() - memberStart,
        error,
      });
    }
    const membersMs = performance.now() - started;

    // --- 2. Score the candidates with the no-LLM metrics (reused, not reimplemented) --------
    const scoreStart = performance.now();
    const priorReplies = (ctx.session?.history || []).map((turn) => turn.replyText).filter(Boolean);
    let scorer = null;
    try {
      scorer = this.scorer || (this.scorer = this.scorerFactory());
    } catch {
      scorer = null;
    }
    for (const candidate of candidates) {
      candidate.metrics = null;
      if (!candidate.text || !candidate.circuit || !scorer?.scoreTurn) continue;
      try {
        const metrics = scorer.scoreTurn({
          userText: ctx.text || '',
          replyText: candidate.text,
          circuit: candidate.circuit,
          session: candidate.session,
          priorReplies,
        });
        candidate.metrics = {
          flu: metrics.flu,
          coh: metrics.coh,
          weird: metrics.weird,
          repeat: metrics.repeat,
        };
      } catch {
        candidate.metrics = null;
      }
    }
    const scoreMs = performance.now() - scoreStart;

    // --- 3. The policy decides (cues from the grounded formalization, rules from the data) ---
    const cueValues = turnCueValues(candidates.map((candidate) => candidate.circuit));
    const policies = activePolicies(this.policies, cueValues, planState);
    const tieRng = createRng(ctx.rng.int(0x7fffffff));
    const withText = candidates.filter((candidate) => candidate.circuit && String(candidate.text).trim());
    const pool = withText.length ? withText : candidates.filter((candidate) => candidate.circuit);
    const { winner, ranking, reason } = rankCandidates({ candidates: pool, policies, tieRng, planGaps });

    const ms = performance.now() - started;
    const ensembleMeta = {
      members: candidates.map((candidate) => ({
        strategy: candidate.strategy,
        priority: candidate.priority,
        ms: Number(candidate.ms.toFixed(1)),
        text: candidate.text,
        metrics: candidate.metrics,
        quality: ranking.find((entry) => entry.strategy === candidate.strategy)?.quality ?? null,
        complies: ranking.find((entry) => entry.strategy === candidate.strategy)?.blockedOk ?? null,
        error: candidate.error,
      })),
      membersMs: Number(membersMs.toFixed(1)),
      scoreMs: Number(scoreMs.toFixed(1)),
      ms: Number(ms.toFixed(1)),
      activePolicies: policies.map((policy) => policy.name),
      plan: { state: planState, gaps: planGaps.map((gap) => gap.capability) },
      pick: winner
        ? { strategy: winner.strategy, reason, quality: winner.quality, sentences: winner.sentenceCount }
        : null,
    };

    // --- 4. Hand the winner over verbatim ------------------------------------------------
    if (!winner) {
      // Every member failed: fall back to the ONE common chat tool on the shared formalization.
      const circuit = initialCircuit.fork();
      await realizeReply(circuit, ctx, 5);
      circuit.recordTrace({ wave: 5, phase: 'ensemble', pick: null, reason: 'fallback', ms });
      return { circuit, waves: 5, meta: { strategy: 'ensemble', ensemble: ensembleMeta } };
    }

    // The winning candidate's seat becomes the live session: the winner's learnings, openers and
    // delivered sentences are the turn's effects; the losers' are discarded.
    Object.assign(ctx.session, winner.session);

    winner.circuit.recordTrace({
      wave: 5,
      phase: 'ensemble',
      pick: winner.strategy,
      reason,
      quality: winner.quality,
      membersMs,
      scoreMs,
      candidates: candidates.length,
    });

    return {
      circuit: winner.circuit,
      waves: 5,
      meta: {
        strategy: 'ensemble',
        pick: winner.strategy,
        reason,
        ensemble: ensembleMeta,
      },
    };
  }
}
