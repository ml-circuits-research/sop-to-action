/**
 * eval/mining/lib/spec.mjs — the numbers the M5 loop is measured against, in ONE place.
 *
 * Every constant here is either (a) a threshold the task spec / design doc names explicitly, or
 * (b) a pointer at the policy data that already owns it. Nothing here decides BEHAVIOR: the
 * runtime stays data-driven (salience/constraint/preference wires); these are measurement
 * thresholds for the six acceptance gates, so a reviewer reads one file to audit the loop.
 *
 *   spec §4 gate 3   substantive-answer rate >= baseline - 0.02, clarify/abstain <= baseline + 0.02
 *   spec §4 gate 4   weird_turns (coh < 4.0) must not rise; a pass needs weird to DROP or nat* +0.15
 *   spec §4 gate 5   support >= 5 (or >= 3 distinct failure prompts); zero entity leakage
 *   task spec §3     failure clusters: coh < 4.0, flu < 5.5, repeat=true, auto=FAIL, support >= 3
 *                    turns across >= 2 distinct prompts
 *
 * `coh < 4.0` is the same cut the coherence metric publishes as `param.weird_coh_max=0.40` in
 * knowledge/rules/eval/metrics-coherence.sop (the 0-10 coh scale), so `weirdTurn` below reads the
 * score and the metric's own policy agree by construction. `flu < 5.5` has no policy row yet, so
 * it is spelled here and documented as a spec number rather than invented per call site.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';

export const PROBE_DIR = fileURLToPath(new URL('../probe', import.meta.url));
export const PROBES_PATH = fileURLToPath(new URL('../probe/probes.jsonl', import.meta.url));
export const BASELINE_DIR = fileURLToPath(new URL('../baselines', import.meta.url));
export const RUNS_DIR = fileURLToPath(new URL('../runs', import.meta.url));
export const CANDIDATES_ROOT = fileURLToPath(new URL('../../../knowledge/rules/candidates', import.meta.url));
export const REJECTED_HASHES = fileURLToPath(new URL('../../../knowledge/rules/candidates/rejected-hashes.txt', import.meta.url));
export const MINING_SCHEMA = fileURLToPath(new URL('../../../schemas/w.s2a.mining.schema.sop', import.meta.url));
export const COHERENCE_POLICY = fileURLToPath(new URL('../../../knowledge/rules/eval/metrics-coherence.sop', import.meta.url));

/** Failure-turn cut for clustering (task spec §3). `coh` is the metric's own `weird` flag. */
export const FAILURE = { cohMax: 4.0, fluMax: 5.5 };

/** Gate 3 / gate 4 tolerances (spec §4). */
export const TOLERANCE = { substantiveSlack: 0.02, natGain: 0.15 };

/** Gate 5 support floor (spec §4). */
export const SUPPORT = { corpusMin: 5, failurePromptMin: 3 };

/** Cluster support floor for emitting a failure-cluster candidate (task spec §3). */
export const CLUSTER = { turnsMin: 3, promptsMin: 2 };

/**
 * Discourse moves that are NOT an answer: a clarifying question, a refusal, an
 * already-covered pointer, an honest unknown. `substantive` = the reply is not one of these.
 * The vocabulary is the `move=` value stored on `discourse.move` wires (data, written by
 * chat.reply from knowledge/rules/discourse/patterns.sop) — this set only CLASSIFIES replies for
 * measurement, it never changes what the runtime emits.
 */
export const NON_ANSWER_MOVES = new Set([
  'clarify',
  'final_unknown',
  'decline',
  'decline_command',
  'already_covered',
]);

/** The 150 answerable probes = the Dolly bucket-0 and TruthfulQA claim slices (spec §4 gate 3). */
export const ANSWERABLE_KINDS = new Set(['answerable', 'claim']);

/** Read `param.weird_coh_max` from the coherence policy, so `weird` and this file agree. */
export function weirdCohMax() {
  try {
    const wires = parseSop(readFileSync(COHERENCE_POLICY, 'utf8'));
    const policy = wires.find((w) => w.type === 'eval.metric_policy' && attrFirst(w, 'kind') === 'coherence');
    const value = policy ? Number(attrFirst(policy, 'param.weird_coh_max')) : NaN;
    return Number.isFinite(value) ? value * 10 : FAILURE.cohMax;
  } catch {
    return FAILURE.cohMax;
  }
}

export function isWeirdTurn(turn) {
  if (turn?.weird === true) return true;
  return Number.isFinite(turn?.coh) && turn.coh < weirdCohMax();
}

export function isFailureTurn(turn) {
  if (!turn) return false;
  if (isWeirdTurn(turn)) return true;
  if (Number.isFinite(turn.flu) && turn.flu < FAILURE.fluMax) return true;
  if (turn.repeat === true) return true;
  return turn.autoOk === false;
}
