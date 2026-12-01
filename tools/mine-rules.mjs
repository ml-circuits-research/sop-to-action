#!/usr/bin/env node
/**
 * tools/mine-rules.mjs — step 1 of the M5 loop: MINE → stage. No LLM, deterministic, no writes
 * outside `knowledge/rules/candidates/<run-id>/`.
 *
 * What it does, in order:
 *
 *   1. loads the local corpora with the SAME split rule the probe builder used
 *      (`.cache/datasets/databricks-dolly-15k.jsonl` buckets 1..9, TruthfulQA's mined 80%), so the
 *      200 held-out probes are structurally invisible to the miner — gate 3/4 measure on them;
 *   2. reads the live policy vocabulary (`answer_cue=` filters, the `eval.penalty kind=voice` cue
 *      list) and mines MORE cues of the same shape with document-frequency log-odds;
 *   3. collects the system's own failure turns (recorded `eval/last-run.json` + judge transcripts,
 *      refreshed by one no-write replay of the eval cases so intent_kind/q_kind are current) and
 *      clusters them by `intent|q_kind|shard|branch|stems`;
 *   4. writes ONE candidate per cue/target into the run folder, plus `manifest.sop` holding a
 *      `mining.run` header and one `mining.proposal` per candidate.
 *
 * Idempotent per run-id: same `--run-id` + same inputs = byte-identical files (the run's
 * `created_at` is reused when the folder already exists). Nothing here promotes: promotion is
 * `tools/validate-candidates.mjs`'s job, and only after the six gates.
 *
 * Usage:
 *   node tools/mine-rules.mjs                       # today's run-id, replay the eval cases
 *   node tools/mine-rules.mjs --run-id m5-manual-1 --no-replay
 *   node tools/mine-rules.mjs --seed 101 --strategies decision-table --max-candidates 8
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { KnowledgeCatalog } from '../src/knowledge/catalog.mjs';
import {
  DOLLY_PATH,
  REPO_ROOT,
  TRUTHFUL_PATH,
  loadDollyRows,
  loadSocialUtterances,
  loadTruthfulRows,
  truthfulHoldoutRows,
} from '../eval/mining/lib/corpora.mjs';
import { measureCases } from '../eval/mining/lib/probe-runner.mjs';
import {
  clusterFailures,
  constraintCandidate,
  cueTokens,
  filterCandidates,
  gateCandidate,
  shapeMatchedCues,
} from '../eval/mining/lib/extractors.mjs';
import { collectRecordedTurns, failureReasons, intrusionStems } from '../eval/mining/lib/transcripts.mjs';
import { canonicalHash, findEntityLeaks, formatBlock } from '../eval/mining/lib/wires.mjs';
import { CANDIDATES_ROOT, MINING_SCHEMA, SUPPORT } from '../eval/mining/lib/spec.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';

const USAGE = `Usage: node tools/mine-rules.mjs [--run-id <id>] [--seed N] [--strategies all|csv]
                                [--nlu spacy|hmm-rules|rvss] [--no-replay] [--max-candidates N]

  --run-id          candidate folder name (default: m5-<UTC yyyy-mm-dd>)
  --seed            replay seed (default: 101)
  --strategies      eval strategies replayed for failure clusters (default: all)
  --nlu             NLU strategy for that replay (default: spacy)
  --no-replay       cluster only the RECORDED eval/last-run.json + judge transcripts
  --max-candidates  cap on failure-cluster candidates (default: 10)

Writes knowledge/rules/candidates/<run-id>/{*-candidates.sop,manifest.sop}. Never promotes,
never edits a live policy file, never reads the held-out probe set.`;

const SALIENCE_DATA = join(REPO_ROOT, 'knowledge/rules/retrieval/salience.sop');
const COHERENCE_DATA = join(REPO_ROOT, 'knowledge/rules/eval/metrics-coherence.sop');
const DOLLY_SOURCE = 'dolly-15k/buckets-1..9';
const TRUTHFUL_SOURCE = 'truthfulqa/mined-80pct';

function parseArgs(argv) {
  const opts = {
    runId: `m5-${new Date().toISOString().slice(0, 10)}`,
    seed: 101,
    strategies: 'all',
    nlu: 'spacy',
    replay: true,
    maxCandidates: 10,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--run-id') opts.runId = String(argv[++i] || '').trim();
    else if (arg === '--seed') opts.seed = Number(argv[++i]);
    else if (arg === '--strategies') opts.strategies = String(argv[++i] || 'all');
    else if (arg === '--nlu') opts.nlu = String(argv[++i] || 'spacy');
    else if (arg === '--no-replay') opts.replay = false;
    else if (arg === '--max-candidates') opts.maxCandidates = Number(argv[++i]);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!/^[A-Za-z][A-Za-z0-9._-]*$/.test(opts.runId)) throw new Error(`Invalid --run-id "${opts.runId}"`);
  return opts;
}

/** Existing cue vocabulary: what the live policy already filters on. */
function loadPolicyVocabulary() {
  const salience = existsSync(SALIENCE_DATA) ? parseSop(readFileSync(SALIENCE_DATA, 'utf8')) : [];
  const answerCues = salience
    .filter((w) => w.type === 'salience.rule' && attrFirst(w, 'kind') === 'filter')
    .flatMap((w) => attrValues(w, 'answer_cue').map((v) => String(v).toLowerCase()));
  const coherence = existsSync(COHERENCE_DATA) ? parseSop(readFileSync(COHERENCE_DATA, 'utf8')) : [];
  const voiceCues = coherence
    .filter((w) => w.type === 'eval.penalty' && attrFirst(w, 'kind') === 'voice')
    .flatMap((w) => attrValues(w, 'cue').map((v) => String(v).toLowerCase()));
  return { answerCues, voiceCues };
}

/** Corpus slices: the miner may only see what the probe builder did NOT hold out. */
function loadCorpora() {
  const dolly = loadDollyRows().filter((row) => row.bucket !== 0);
  const truthful = truthfulHoldoutRows(loadTruthfulRows()).mined;
  const social = loadSocialUtterances();
  return { dolly, truthful, social };
}

/**
 * Failure turns: recorded evidence joined with one fresh, write-free replay.
 *
 * The replay exists for TWO attributes the recorded run does not store — the turn's intent kinds
 * and its q_kind — and to keep the metrics current while other workers change the pipeline. The
 * recorded run stays in the manifest as provenance (its turn counts are reported next to the
 * replayed ones), so a reviewer can see both.
 */
async function collectFailureTurns(opts, log) {
  const recorded = collectRecordedTurns();
  const recordedFailures = recorded.filter((t) => failureReasons(t).length > 0);
  let replayed = [];
  let replaySummary = null;
  if (opts.replay) {
    const strategies = opts.strategies === 'all' ? undefined : String(opts.strategies).split(',');
    const measured = await measureCases({ strategies, nlu: opts.nlu, seed: opts.seed, log: () => {} });
    replaySummary = measured.summary;
    for (const [caseId, byStrategy] of Object.entries(measured.cases)) {
      for (const [strategy, slot] of Object.entries(byStrategy)) {
        const failedTurns = new Set(slot.failedTurns || []);
        for (const turn of slot.metrics.turns) {
          const record = {
            caseId,
            strategy,
            nlu: opts.nlu,
            turn: turn.turn,
            user: turn.userText || '',
            reply: turn.reply || '',
            flu: turn.flu,
            coh: turn.coh,
            natAuto: turn.natAuto,
            weird: turn.weird === true,
            repeat: turn.repeat === true,
            flags: turn.flags || [],
            intents: turn.intents || [],
            qKind: turn.qKind || null,
            autoOk: failedTurns.has(turn.turn) ? false : true,
          };
          if (failureReasons(record).length) replayed.push(record);
        }
      }
    }
    log(`[mine] replayed eval cases: ${replaySummary.totalTurns} turns, ${replayed.length} failure turns`);
  }
  const base = replayed.length ? replayed : recordedFailures;
  const turns = base.map((t) => {
    const intents = t.intents || [];
    const intentKind = intents.find((k) => !['smalltalk'].includes(k)) || intents[0] || 'none';
    return {
      ...t,
      intentKind,
      qKind: t.qKind || null,
      shard: `case:${t.caseId}`,
      branch: t.strategy,
      prompt: t.user || '',
      stems: intrusionStems(t.reply, t.user),
      structural: t.weird === true || t.repeat === true || t.autoOk === false,
    };
  });
  return { turns, recorded, recordedFailures, replaySummary };
}

/** Entity vocabulary of gate 5: everything the knowledge worlds declare. */
function entityVocabulary() {
  try {
    const catalog = new KnowledgeCatalog({});
    return [...catalog.entities.keys()];
  } catch (err) {
    process.stderr.write(`[mine] WARNING: catalog unavailable (${err.message}) — gate 5 entity scan will be empty\n`);
    return [];
  }
}

/**
 * Turn the extracted evidence into candidate objects, drop the ones that cannot pass gate 5 on
 * their face (entity leak, insufficient support) and sort deterministically.
 */
function buildCandidates({ corpora, policy, clusters, entities, opts, log }) {
  const dollyAnswers = corpora.dolly.map((row) => ({ text: row.response, prompt: row.instruction }));
  const dollyPrompts = corpora.dolly.map((row) => ({ text: `${row.instruction} ${row.context}`, prompt: row.instruction }));
  const truthfulAnswers = corpora.truthful.map((row) => ({ text: row.bestAnswer, prompt: row.question }));
  const existingCues = [...policy.answerCues, ...policy.voiceCues];

  const voiceCues = shapeMatchedCues({
    targetDocs: dollyAnswers,
    backgroundDocs: dollyPrompts,
    seedCues: policy.voiceCues.length ? policy.voiceCues : policy.answerCues,
    existing: existingCues,
    matchMode: 'isPrefix',
    limit: 8,
  });
  log(`[mine] dataset-voice cues: ${voiceCues.length}`);

  const abstentionCues = shapeMatchedCues({
    targetDocs: truthfulAnswers,
    backgroundDocs: dollyAnswers,
    seedCues: policy.answerCues,
    existing: existingCues,
    matchMode: 'contains',
    limit: 6,
  });
  log(`[mine] benchmark-abstention cues: ${abstentionCues.length}`);

  const candidates = [
    ...filterCandidates({ cues: voiceCues, kind: 'dolly_voice', idPrefix: 'sal.mined.voice', dataset: DOLLY_SOURCE, priority: 82 }),
    ...filterCandidates({ cues: abstentionCues, kind: 'benchmark_abstention', idPrefix: 'sal.mined.abstain', dataset: TRUTHFUL_SOURCE, priority: 81 }),
  ];

  const rated = clusters
    .map((cluster) => ({ cluster, rank: (cluster.turns.filter((t) => t.structural).length * 100) + cluster.turns.length }))
    .sort((a, b) => (b.rank - a.rank) || a.cluster.key.localeCompare(b.cluster.key))
    .slice(0, opts.maxCandidates);
  for (const { cluster } of rated) {
    const gate = gateCandidate({ cluster, current: Number(currentGate(cluster.qKind)) });
    if (gate) candidates.push(gate);
    const constraint = constraintCandidate({ cluster });
    if (constraint) candidates.push(constraint);
  }
  log(`[mine] failure-cluster candidates: ${candidates.length - voiceCues.length - abstentionCues.length}`);

  const kept = [];
  for (const candidate of candidates) {
    const cueText = (candidate.cues || []).join(' ');
    const leaks = findEntityLeaks([cueText, ...(candidate.wire.attrs.answer_cue || [])], entities);
    candidate.entityLeaks = leaks;
    if (leaks.length) {
      log(`[mine] pre-rejected ${candidate.wire.id}: entity leak (${leaks.join(', ')})`);
      candidate.preRejected = 'gate5_generality';
      candidate.reason = `cue names catalog entities: ${leaks.join(', ')}`;
      continue;
    }
    if (candidate.support < SUPPORT.corpusMin && candidate.distinctPrompts < SUPPORT.failurePromptMin) {
      log(`[mine] pre-rejected ${candidate.wire.id}: support ${candidate.support} < ${SUPPORT.corpusMin}`);
      candidate.preRejected = 'gate5_generality';
      candidate.reason = `support ${candidate.support} < ${SUPPORT.corpusMin} and prompts ${candidate.distinctPrompts} < ${SUPPORT.failurePromptMin}`;
      continue;
    }
    candidate.wireSha256 = canonicalHash(candidate.wire);
    kept.push(candidate);
  }
  // Two clusters can name the SAME wire (every `smalltalk` failure cluster maps to one deny rule).
  // Keep one wire and merge the provenance: support/prompts take the max, the cluster keys union.
  const merged = new Map();
  for (const candidate of kept) {
    const id = candidate.wire.id;
    const prior = merged.get(id);
    if (!prior) {
      merged.set(id, { ...candidate, cluster: [...(candidate.cluster || [])] });
      continue;
    }
    prior.support = Math.max(prior.support, candidate.support);
    prior.distinctPrompts = Math.max(prior.distinctPrompts, candidate.distinctPrompts);
    prior.cluster = [...new Set([...(prior.cluster || []), ...(candidate.cluster || [])])].sort();
    prior.evidence = `${prior.evidence}; merged: ${candidate.evidence}`;
    log(`[mine] merged duplicate candidate ${id} (support ${candidate.support} ≤ ${prior.support})`);
  }
  const deduped = [...merged.values()];
  deduped.sort((a, b) => a.wire.id.localeCompare(b.wire.id));
  return { kept: deduped, rejected: candidates.filter((c) => c.preRejected), voiceCues, abstentionCues };
}

/** The live `min_matched_content_tokens` for a q_kind (so a mined gate can never be a no-op). */
function currentGate(qKind) {
  try {
    const wires = parseSop(readFileSync(SALIENCE_DATA, 'utf8'));
    let best = null;
    for (const w of wires) {
      if (w.type !== 'salience.rule' || attrFirst(w, 'kind') !== 'gate') continue;
      const value = attrFirst(w, 'min_matched_content_tokens');
      if (value === undefined) continue;
      const kinds = attrValues(w, 'q_kind').map(String);
      if (kinds.length && qKind && !kinds.includes(qKind)) continue;
      const priority = Number(attrFirst(w, 'priority', 50));
      if (!best || priority > best.priority) best = { priority, value: Number(value) };
    }
    return best ? best.value : null;
  } catch {
    return null;
  }
}

/** First value of a candidate attribute, whether stored plain or as a list. */
function attr(wire, key) {
  const raw = wire.attrs?.[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === undefined ? undefined : String(value);
}

/** File a candidate belongs to inside the run folder. */
function fileFor(candidate) {
  if (candidate.wireType === 'discourse.constraint') return 'discourse-candidates.sop';
  if (attr(candidate.wire, 'kind') === 'filter') return 'retrieval-filter-candidates.sop';
  return 'retrieval-gate-candidates.sop';
}

function manifestWire({ runId, seed, createdAt, sources, candidates, status = 'staged' }) {
  const header = {
    id: `mining.run.${runId}`,
    type: 'mining.run',
    attrs: {
      run_id: [runId],
      seed: [String(seed)],
      created_at: [createdAt],
      tool: ['mine-rules.mjs'],
      source: sources,
      candidate: [String(candidates.length)],
      status: [status],
    },
  };
  const proposals = candidates.map((candidate) => ({
    id: `mp.${candidate.wire.id}`,
    type: 'mining.proposal',
    attrs: {
      wire_id: [candidate.wire.id],
      run_id: [runId],
      target_file: [''],
      wire_type: [candidate.wireType],
      source_dataset: candidate.sourceDataset,
      source_kind: [candidate.sourceKind],
      support: [String(candidate.support)],
      distinct_prompts: [String(candidate.distinctPrompts)],
      ...(Number.isFinite(candidate.logOdds) ? { log_odds: [String(candidate.logOdds)] } : {}),
      ...(Number.isFinite(candidate.pmi) ? { pmi: [String(candidate.pmi)] } : {}),
      ...(candidate.cluster?.length ? { cluster: candidate.cluster } : {}),
      ...(candidate.entityLeaks?.length ? { entity_leak: candidate.entityLeaks } : {}),
      wire_sha256: [candidate.wireSha256],
      status: ['staged'],
      gate: ['gate1_schema'],
      reason: ['staged by mine-rules.mjs — awaiting the six gates in tools/validate-candidates.mjs'],
    },
  }));
  return [header, ...proposals];
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE);
    return;
  }
  const log = (line) => process.stdout.write(`${line}\n`);
  const runDir = join(CANDIDATES_ROOT, opts.runId);
  const manifestPath = join(runDir, 'manifest.sop');

  const corpora = loadCorpora();
  log(`[mine] corpora: dolly ${corpora.dolly.length} mined rows · truthfulqa ${corpora.truthful.length} mined rows · social ${corpora.social.length} utterances`);
  const policy = loadPolicyVocabulary();
  log(`[mine] live vocabulary: ${policy.answerCues.length} answer_cue · ${policy.voiceCues.length} dataset-voice cues`);

  const failure = await collectFailureTurns(opts, log);
  const clusters = clusterFailures(failure.turns);
  log(`[mine] failure turns: ${failure.turns.length} (recorded ${failure.recordedFailures.length}) → ${clusters.length} cluster(s) over the support floor`);

  const entities = entityVocabulary();
  const { kept, rejected } = buildCandidates({ corpora, policy, clusters, entities, opts, log });

  if (!kept.length) {
    log('[mine] no candidate survived the pre-checks — nothing staged (a VALID outcome)');
  }

  // Idempotency: reuse the previous created_at when the run folder already exists.
  let createdAt = new Date().toISOString();
  if (existsSync(manifestPath)) {
    const previous = parseSop(readFileSync(manifestPath, 'utf8')).find((w) => w.type === 'mining.run');
    const prior = previous ? attrFirst(previous, 'created_at') : null;
    if (prior) createdAt = String(prior);
  }

  const sources = [
    '.cache/datasets/databricks-dolly-15k.jsonl',
    '.cache/datasets/TruthfulQA.csv',
    'eval/last-run.json',
    'eval/judge/tasks',
  ];
  if (opts.replay) sources.push('eval/cases (replay: intent kinds + current metrics)');

  const files = new Map();
  for (const candidate of kept) {
    const name = fileFor(candidate);
    if (!files.has(name)) files.set(name, []);
    files.get(name).push(candidate);
  }
  mkdirSync(runDir, { recursive: true });
  for (const [name, list] of files) {
    const header = [
      `# Mined candidate wires — run ${opts.runId} (staged, NOT active).`,
      `# ${list.length} candidate(s) in this file; provenance in manifest.sop; decision in decision.md after validation.`,
      '# Each wire is a candidate for knowledge/rules/<family>/mined.sop — it becomes live only if',
      '# tools/validate-candidates.mjs passes it through all six gates.',
    ];
    writeFileSync(join(runDir, name), formatBlock(header, list.map((c) => c.wire)));
  }
  const manifest = manifestWire({ runId: opts.runId, seed: opts.seed, createdAt, sources, candidates: kept });
  const manifestText = formatBlock(
    [
      `# Mined run ${opts.runId} — the audit trail of ONE mining run (schema: schemas/w.s2a.mining.schema.sop).`,
      '# One mining.run header + one mining.proposal per staged candidate wire.',
      '# Gate/status are re-written by tools/validate-candidates.mjs after validation; while staged the',
      '# gate names the NEXT gate to pass. Deterministic: same run-id + same inputs = same bytes.',
    ],
    manifest,
  );
  // Validate what will actually be on disk (parsed raw tokens), not the in-memory objects.
  const schemaFiles = existsSync(MINING_SCHEMA) ? [MINING_SCHEMA] : [];
  if (schemaFiles.length) {
    const check = new SchemaValidator(schemaFiles).validate(parseSop(manifestText), { strictUnknownTypes: true });
    if (!check.ok) throw new Error(`mined manifest violates its own schema: ${JSON.stringify(check.violations.slice(0, 3))}`);
  }
  writeFileSync(manifestPath, manifestText);

  log('');
  log(`staged ${kept.length} candidate(s) → ${runDir}`);
  for (const c of kept) {
    log(`  ${c.wire.id.padEnd(40)} ${String(c.wireType).padEnd(20)} support=${String(c.support).padStart(3)} prompts=${String(c.distinctPrompts).padStart(3)} ${c.sourceKind}`);
  }
  for (const c of rejected) {
    log(`  ${c.wire.id.padEnd(40)} DROPPED (${c.preRejected}: ${c.reason})`);
  }
  if (!failure.turns.length) log('[mine] WARNING: no failure turns found — failure-cluster extractors were idle');
  log(`\nnext: node tools/validate-candidates.mjs --run-id ${opts.runId}`);
}

main().catch((err) => {
  process.stderr.write(`${err?.stack || err}\n`);
  process.exitCode = 1;
});
