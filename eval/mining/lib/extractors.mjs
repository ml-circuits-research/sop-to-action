/**
 * eval/mining/lib/extractors.mjs — the statistical extractors of the M5 miner.
 *
 * Pure functions over already-loaded data: give them the corpora / failure turns and they return
 * candidate objects; they never touch the file system, the clock or the RNG, so a re-run is
 * byte-identical. The two kinds of evidence use the SAME statistic — document-frequency log-odds
 * with an informative prior (Monroe, Colaresi & Quinn 2008) — against a contrast corpus:
 *
 *   dataset_voice        phrase in mined Dolly ANSWERS vs. the same corpus's questions/context.
 *                        Answers say "my son", questions never do; a high log-odds phrase whose
 *                        shape matches the existing dataset-voice vocabulary is a candidate
 *                        `salience.rule kind=filter answer_cue=<phrase>` (the filter that drops a
 *                        benchmark-artifact / first-person answer, catalog.mjs isArtifactAnswer).
 *   benchmark_abstention phrase in mined TruthfulQA answers vs. mined Dolly answers. Benchmark
 *                        boilerplate ("i have no comment") is exactly what must never be served as
 *                        knowledge — same wire shape, same consumer.
 *   failure_cluster      turns the last replay measured as bad (weird / low fluency / repeat /
 *                        failed auto check), grouped by (intent_kind, q_kind, shard, branch) with
 *                        the intrusion stems that name WHY. Support >= 3 turns over >= 2 distinct
 *                        prompts emits:
 *                          - `salience.rule kind=gate q_kind=<kind> min_matched_content_tokens=<n>`
 *                            (an under-gated question kind answered from a one-token hit), or
 *                          - `discourse.constraint` (a social/meta intent answered from a finding).
 *
 * One candidate wire per CUE, never one wire with a bag of cues: leave-one-out ablation can then
 * drop the individual cue that does not carry its weight instead of discarding the whole family.
 */
import { contentTokens, ngrams } from './corpora.mjs';
import { CLUSTER, SUPPORT } from './spec.mjs';

const PRIOR = 0.5;

/** Document frequency of every n-gram of a corpus: one doc contributes at most 1 per n-gram. */
function docFrequencies(docs, sizes) {
  const counts = new Map();
  for (const doc of docs) {
    const local = new Set(ngrams(doc.text, sizes));
    for (const gram of local) counts.set(gram, (counts.get(gram) || 0) + 1);
  }
  return counts;
}

/** Monroe et al. log-odds ratio between two corpora for every n-gram seen in the target. */
export function logOddsTable({ targetDocs, backgroundDocs, sizes = [2, 3] }) {
  const targetCount = docFrequencies(targetDocs, sizes);
  const seenPrompts = new Map();
  for (const doc of targetDocs) {
    for (const gram of new Set(ngrams(doc.text, sizes))) {
      if (!seenPrompts.has(gram)) seenPrompts.set(gram, new Set());
      seenPrompts.get(gram).add(doc.prompt);
    }
  }
  const backgroundCount = docFrequencies(backgroundDocs, sizes);
  const rows = [];
  const nT = targetDocs.length || 1;
  const nB = backgroundDocs.length || 1;
  for (const [gram, tCount] of targetCount.entries()) {
    const bCount = backgroundCount.get(gram) || 0;
    const lo = Math.log((tCount + PRIOR) / (nT - tCount + PRIOR))
      - Math.log((bCount + PRIOR) / (nB - bCount + PRIOR));
    rows.push({
      gram,
      targetCount: tCount,
      backgroundCount: bCount,
      distinctPrompts: seenPrompts.get(gram)?.size || 0,
      logOdds: Math.round(lo * 1000) / 1000,
    });
  }
  rows.sort((a, b) => (b.logOdds - a.logOdds) || a.gram.localeCompare(b.gram));
  return rows;
}

/**
 * Cues of the SAME SHAPE as an existing vocabulary.
 *
 * `seedCues` are the phrases already in the policy (`answer_cue=` values, or the
 * `eval.penalty kind=voice cue=` vocabulary). Two shapes are supported, because the two families
 * are shaped differently:
 *
 *   isPrefix  the cue must OPEN with a marker the vocabulary already opens with ("my ...",
 *             "we ...", "when ...") and carry at least one content word after it. This is the
 *             first-person dataset voice: "my son", "when i was a kid".
 *   contains  the cue must contain a CONTENT token of the vocabulary ("... no comment",
 *             "... is ambiguous"). Stop words never seed a match, so "is" cannot drag every
 *             answer n-gram in.
 */
export function shapeMatchedCues({
  targetDocs,
  backgroundDocs,
  seedCues = [],
  existing = [],
  matchMode = 'contains',
  minSupport = SUPPORT.corpusMin,
  limit = 12,
}) {
  const seeds = new Set(seedCues.flatMap((cue) => contentTokens(cue)));
  const openers = new Set(seedCues.map((cue) => String(cue).toLowerCase().trim().split(/\s+/)[0]).filter(Boolean));
  const taken = new Set(existing.map((c) => String(c).toLowerCase()));
  const rows = logOddsTable({ targetDocs, backgroundDocs });
  return rows
    .filter((row) => row.targetCount >= minSupport)
    .filter((row) => row.distinctPrompts >= minSupport)
    .filter((row) => row.backgroundCount <= Math.max(1, Math.round(row.targetCount * 0.1)))
    .filter((row) => row.logOdds > 1)
    .filter((row) => !taken.has(row.gram))
    .filter((row) => {
      const tokens = row.gram.split(' ');
      if (matchMode === 'isPrefix') {
        if (!openers.has(tokens[0])) return false;
        return tokens.slice(1).some((t) => contentTokens(t).length > 0);
      }
      return tokens.some((token) => seeds.has(token));
    })
    .map((row) => ({ ...row, pmi: pmiOf(row, targetDocs.length, backgroundDocs.length) }))
    .slice(0, limit);
}

/** Crude PMI for a phrase over the two corpora (recorded in the manifest, never gated on alone). */
function pmiOf(row, nT, nB) {
  const pT = row.targetCount / Math.max(1, nT);
  const pB = row.backgroundCount / Math.max(1, nB);
  const ratio = (pT + 1e-9) / (pT + pB + 1e-9);
  return Math.round(Math.log(ratio / 0.5) * 1000) / 1000;
}

/** slug for a cue -> wire id/name suffix (`my son` -> `my_son`). */
export function slug(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

/**
 * Candidate `salience.rule kind=filter` wires from a shape-matched cue list.
 *
 * @param {object} args
 * @param {string} args.kind      source_kind recorded in the manifest (`dolly_voice` | `benchmark_abstention`)
 * @param {string} args.idPrefix  wire id prefix (`sal.mined.voice`)
 * @param {string} args.dataset   source_dataset value
 */
export function filterCandidates({ cues, kind, idPrefix, dataset, priority = 82 }) {
  return cues.map((cue) => ({
    wire: {
      id: `${idPrefix}.${slug(cue.gram)}`,
      type: 'salience.rule',
      attrs: {
        name: `mined_${slug(kind)}_${slug(cue.gram)}`,
        kind: 'filter',
        answer_cue: [cue.gram],
        priority: [String(priority)],
      },
    },
    family: 'retrieval',
    wireType: 'salience.rule',
    sourceDataset: [dataset],
    sourceKind: kind,
    support: cue.targetCount,
    distinctPrompts: cue.distinctPrompts,
    logOdds: cue.logOdds,
    pmi: cue.pmi,
    cluster: [],
    cues: [cue.gram],
    evidence: `log_odds=${cue.logOdds} background_docs=${cue.backgroundCount} prompts=${cue.distinctPrompts}`,
  }));
}

/**
 * Cluster failure turns by the spec key and keep the clusters that clear the support floor.
 *
 * @param {object[]} turns `{ intentKind, qKind, shard, branch, prompt, reply, reasons }`
 * @returns {object[]} clusters with `{ key, intentKind, qKind, shard, branch, turns, prompts, stems }`
 */
export function clusterFailures(turns = []) {
  const groups = new Map();
  for (const turn of turns) {
    const stems = (turn.stems || []).slice(0, 3);
    const key = [turn.intentKind || 'none', turn.qKind || 'none', turn.shard || 'none', turn.branch || 'none', stems.join('+') || 'none']
      .join('|');
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        intentKind: turn.intentKind || null,
        qKind: turn.qKind || null,
        shard: turn.shard || null,
        branch: turn.branch || null,
        stems,
        turns: [],
      });
    }
    groups.get(key).turns.push(turn);
  }
  const out = [];
  for (const cluster of groups.values()) {
    const prompts = new Set(cluster.turns.map((t) => String(t.prompt || '').toLowerCase()).filter(Boolean));
    if (cluster.turns.length < CLUSTER.turnsMin) continue;
    if (prompts.size < CLUSTER.promptsMin) continue;
    out.push({ ...cluster, promptCount: prompts.size, prompts: [...prompts].sort() });
  }
  out.sort((a, b) => (b.turns.length - a.turns.length) || a.key.localeCompare(b.key));
  return out;
}

/** Intent kinds where a retrieved finding is never the answer (the social/meta family). */
const SOCIAL_INTENTS = new Set(['praise', 'thanks', 'critique', 'epistemic_check', 'command', 'smalltalk', 'greet']);

/**
 * Candidate `salience.rule kind=gate` from a cluster on a question kind: raise the number of
 * matched content stems a practical-QA row needs before it may answer. `current` is the value the
 * live policy already enforces for that kind, so the candidate can never be a no-op.
 */
export function gateCandidate({ cluster, current, raise = 1 }) {
  if (!cluster.qKind) return null;
  const next = Math.min(4, Math.max(1, Number(current) || 1) + raise);
  if (next === current) return null;
  return {
    wire: {
      id: `sal.mined.gate.${slug(cluster.qKind)}`,
      type: 'salience.rule',
      attrs: {
        name: `mined_gate_${slug(cluster.qKind)}`,
        kind: 'gate',
        q_kind: [cluster.qKind],
        min_matched_content_tokens: [String(next)],
        on_violation: ['drop'],
        priority: ['86'],
      },
    },
    family: 'retrieval',
    wireType: 'salience.rule',
    sourceDataset: ['eval/last-run.json', 'eval/judge/tasks'],
    sourceKind: 'failure_cluster',
    support: cluster.turns.length,
    distinctPrompts: cluster.promptCount,
    cluster: [cluster.key],
    cues: cluster.stems,
    evidence: `q_kind=${cluster.qKind} min_matched_content_tokens ${current}->${next} turns=${cluster.turns.length} prompts=${cluster.promptCount} stems=${cluster.stems.join('+')}`,
  };
}

/**
 * Candidate `discourse.constraint` from a cluster on a social/meta intent whose reply pulled a
 * knowledge finding in. The wire names the intent, never a topic.
 */
export function constraintCandidate({ cluster }) {
  const kind = cluster.intentKind;
  if (!kind || !SOCIAL_INTENTS.has(kind)) return null;
  return {
    wire: {
      id: `dc.mined.deny.${slug(kind)}`,
      type: 'discourse.constraint',
      attrs: {
        name: `mined_social_deny_${slug(kind)}`,
        action: ['deny'],
        scope: ['finding'],
        when_intent: [kind],
        allow_kind: ['social_ack'],
        on_hit: ['drop'],
        priority: ['92'],
      },
    },
    family: 'discourse',
    wireType: 'discourse.constraint',
    sourceDataset: ['eval/last-run.json', 'eval/judge/tasks'],
    sourceKind: 'failure_cluster',
    support: cluster.turns.length,
    distinctPrompts: cluster.promptCount,
    cluster: [cluster.key],
    cues: cluster.stems,
    evidence: `intent=${kind} turns=${cluster.turns.length} prompts=${cluster.promptCount} stems=${cluster.stems.join('+')}`,
  };
}

/** Content tokens of a text, exposed so the miner and the validator agree on "cue tokens". */
export function cueTokens(text) {
  return contentTokens(text);
}
