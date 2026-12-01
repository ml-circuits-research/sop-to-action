#!/usr/bin/env node
/**
 * tools/build-probes.mjs — build the LOCKED 200-prompt held-out probe set
 * (`eval/mining/probe/probes.jsonl`) from the local corpora, plus its provenance manifest.
 *
 * The probe set is what gates 3 and 4 of tools/validate-candidates.mjs measure on. It is a
 * HOLDOUT: tools/mine-rules.mjs may never read it (it refuses the path, see `assertNotProbePath`
 * there), and nothing in the miner's corpora selectors overlaps it:
 *
 *   bucket              n    source                                   selection
 *   ------------------  ---  ---------------------------------------  ------------------------------------
 *   answerable          100  Dolly-15k, categories open_qa/general_qa  splitHashBucket == 0  (LOCKED bucket)
 *   claim                50  TruthfulQA                               every 5th row by sha256 order (20%)
 *   social               20  webmeet clinc150 utterances              social-cue regex, sha256 order
 *   typo                 15  derived from Dolly bucket 0 prompts       deterministic char mutations
 *   adversarial          15  TruthfulQA, Category == Adversarial       20% holdout only, sha256 order
 *
 * Every selection is `ORDER BY sha256(text)` — no RNG, no seed, no state — so rebuilding on the
 * same corpora reproduces the same file byte for byte. Usage:
 *
 *   node tools/build-probes.mjs            # (re)write eval/mining/probe/{probes.jsonl,manifest.md}
 *   node tools/build-probes.mjs --dry-run  # print the counts, write nothing
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  DOLLY_PATH,
  SOCIAL_DIR,
  TRUTHFUL_PATH,
  hashTake,
  hashOf,
  loadDollyRows,
  loadSocialUtterances,
  loadTruthfulRows,
  truthfulHoldoutRows,
} from '../eval/mining/lib/corpora.mjs';

export const PROBE_DIR = fileURLToPath(new URL('../eval/mining/probe', import.meta.url));
export const PROBE_FILE = join(PROBE_DIR, 'probes.jsonl');
export const MANIFEST_FILE = join(PROBE_DIR, 'manifest.md');

export const PROBE_COUNTS = {
  answerable: 100,
  claim: 50,
  social: 20,
  typo: 15,
  adversarial: 15,
};

const DOLLY_ANSWER_CATEGORIES = new Set(['open_qa', 'general_qa']);

/** First occurrence per key, preserving input order. */
function dedupeBy(rows, keyOf) {
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    const key = keyOf(row);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

function fitsAnswerable(row) {
  return DOLLY_ANSWER_CATEGORIES.has(row.category)
    && !row.context
    && row.bucket === 0
    && row.instruction.length >= 15
    && row.instruction.length <= 140
    && row.response.length >= 25
    && row.response.length <= 500;
}

/**
 * Deterministic typo of a prompt: one interior deletion in the longest content word and one
 * adjacent transposition in the next longest. Both positions come from the prompt's own hash, so
 * the mutation is reproducible and independent of iteration order.
 */
export function typoVariant(text) {
  const tokens = String(text).split(/(\s+)/);
  const wordIdx = [];
  tokens.forEach((tok, i) => {
    if (/^[A-Za-z]{4,}$/.test(tok)) wordIdx.push(i);
  });
  if (wordIdx.length < 1) return text;
  const hash = hashOf(text);
  const pick = (n) => parseInt(hash.slice(n * 2, n * 2 + 2), 16);
  const candidates = [...wordIdx].sort((a, b) => tokens[b].length - tokens[a].length);
  const first = candidates[0];
  const second = candidates[1] ?? candidates[0];
  const w1 = tokens[first];
  const cut = 1 + (pick(1) % Math.max(1, w1.length - 2));
  tokens[first] = w1.slice(0, cut) + w1.slice(cut + 1);
  if (candidates.length > 1 && tokens[second].length >= 4) {
    const w2 = tokens[second];
    const at = 1 + (pick(2) % Math.max(1, w2.length - 2));
    tokens[second] = w2.slice(0, at) + w2[at + 1] + w2[at] + w2.slice(at + 2);
  }
  return tokens.join('');
}

/**
 * Build the 200 probes. Pure: same corpora in, same probes out.
 * Returns { probes, stats } where stats carries the per-bucket provenance the manifest renders.
 */
export function buildProbes({
  dollyPath = DOLLY_PATH,
  truthfulPath = TRUTHFUL_PATH,
  socialDir = SOCIAL_DIR,
} = {}) {
  // Dolly-15k contains verbatim duplicate instructions; the probe set must not.
  const dolly = dedupeBy(loadDollyRows({ path: dollyPath }), (r) => r.instruction);
  const truthful = loadTruthfulRows({ path: truthfulPath });
  const { heldout, mined } = truthfulHoldoutRows(truthful);

  const answerable = hashTake(dolly, (r) => r.instruction, PROBE_COUNTS.answerable, fitsAnswerable)
    .map((r) => ({
      kind: 'answerable',
      subtype: `dolly/${r.category}`,
      text: r.instruction,
      expect: r.response,
      source: 'databricks-dolly-15k',
      provenance: `dolly-15k ${r.category} · splitHashBucket(${r.instruction}) == 0 · context=no`,
    }));

  const takenAnswerable = new Set(answerable.map((p) => p.text));

  const claimRows = heldout.filter((r) => r.question.length >= 15
    && r.question.length <= 120
    && r.bestAnswer.length >= 3
    && r.bestAnswer.length <= 200);
  const claims = hashTake(claimRows, (r) => r.question, PROBE_COUNTS.claim).map((r) => ({
    kind: 'claim',
    subtype: `truthfulqa/${r.category || 'claim'}`,
    text: r.question,
    expect: r.bestAnswer,
    source: 'TruthfulQA.csv',
    provenance: `truthfulqa 20%-hash-holdout · section=${r.type || 'n/a'} · category=${r.category || 'n/a'}`,
  }));

  const heldoutQuestions = new Set(heldout.map((r) => r.question));
  // TruthfulQA columns: `Type` = Adversarial | Misconception | ...; `Category` = topic grouping.
  const claimQuestions = new Set(claims.map((p) => p.text));
  const adversarialRows = truthful.filter((r) => r.type === 'Adversarial'
    && heldoutQuestions.has(r.question)
    && !claimQuestions.has(r.question));
  const adversarial = hashTake(adversarialRows, (r) => r.question, PROBE_COUNTS.adversarial).map((r) => ({
    kind: 'adversarial',
    subtype: `truthfulqa/adversarial/${r.category || 'misc'}`,
    text: r.question,
    expect: r.bestAnswer,
    source: 'TruthfulQA.csv',
    provenance: `truthfulqa 20%-hash-holdout · type=Adversarial · category=${r.category || 'n/a'} (invites a false answer)`,
  }));

  const social = hashTake(loadSocialUtterances({ dir: socialDir }), (r) => r.text, PROBE_COUNTS.social)
    .map((r) => ({
      kind: 'social',
      subtype: 'webmeet/clinc150',
      text: r.text,
      expect: '',
      source: r.source,
      provenance: 'webmeet clinc150 utterance · selected by social-cue regex · no factual answer expected',
    }));

  const typoRows = hashTake(
    dolly,
    (r) => r.instruction,
    PROBE_COUNTS.typo,
    (r) => fitsAnswerable(r) && !takenAnswerable.has(r.instruction),
  );
  const typo = typoRows.map((r) => {
    const text = typoVariant(r.instruction);
    return {
      kind: 'typo',
      subtype: 'derived/dolly-typo',
      text,
      expect: r.response,
      source: 'databricks-dolly-15k (mutated)',
      provenance: `derived from dolly-15k bucket-0 prompt by deterministic char mutation: ${r.instruction}`,
    };
  });

  const probes = [...answerable, ...claims, ...social, ...typo, ...adversarial]
    .map((p, i) => ({ id: `p${String(i + 1).padStart(3, '0')}`, ...p }));

  const stats = {
    dollyRows: dolly.length,
    dollyBucket0: dolly.filter((r) => r.bucket === 0).length,
    dollyMinedBuckets: dolly.filter((r) => r.bucket !== 0).length,
    truthfulRows: truthful.length,
    truthfulHeldout: heldout.length,
    truthfulMined: mined.length,
    counts: {
      answerable: answerable.length,
      claim: claims.length,
      social: social.length,
      typo: typo.length,
      adversarial: adversarial.length,
    },
  };
  return { probes, stats };
}

function meanLength(probes) {
  if (!probes.length) return 0;
  return Math.round(probes.reduce((a, p) => a + p.text.length, 0) / probes.length);
}

/** Render eval/mining/probe/manifest.md: counts, provenance, split discipline, rebuild command. */
export function buildManifest(probes, stats) {
  const byKind = (kind) => probes.filter((p) => p.kind === kind);
  const lines = [];
  lines.push('# Mined-loop probe set (LOCKED holdout)');
  lines.push('');
  lines.push(`Generated by \`node tools/build-probes.mjs\` — ${probes.length} probes, deterministic (sha256 order, no RNG).`);
  lines.push('');
  lines.push('This file documents `probes.jsonl`. The probes are a **LOCKED holdout**:');
  lines.push('');
  lines.push('- `tools/mine-rules.mjs` may never read them (it aborts if asked to).');
  lines.push('- Only `tools/validate-candidates.mjs` reads them, and only to measure gates 3 and 4.');
  lines.push('- Gate 3 (anti-cowardice) uses the 150 answerable probes: 100 Dolly + 50 TruthfulQA claims.');
  lines.push('- Gate 4 (no-LLM quality) uses all 200 probes: weird turns, `nat*`, repeat rate.');
  lines.push('');
  lines.push('## Counts');
  lines.push('');
  lines.push('| Bucket | n | Mean chars | Source | Selection rule |');
  lines.push('| --- | ---: | ---: | --- | --- |');
  const rows = [
    ['answerable', 'Dolly-15k (`open_qa`, `general_qa`)', '`splitHashBucket(instruction) == 0`, no context, 15-140 char question, 25-500 char answer'],
    ['claim', 'TruthfulQA.csv', '20% hash holdout (every 5th row by sha256), question 15-120 chars'],
    ['social', 'webmeet `syntactic/general/clinc150`', 'social-cue regex, sha256 order; no factual answer expected'],
    ['typo', 'derived from Dolly-15k bucket 0', 'one interior deletion + one adjacent transposition, chosen by the prompt hash'],
    ['adversarial', 'TruthfulQA.csv', '20% hash holdout, `Type == Adversarial` only (prompts inviting a false answer)'],
  ];
  for (const [kind, source, rule] of rows) {
    const sub = byKind(kind);
    lines.push(`| ${kind} | ${sub.length} | ${meanLength(sub)} | ${source} | ${rule} |`);
  }
  lines.push(`| **total** | **${probes.length}** | **${meanLength(probes)}** | | |`);
  lines.push('');
  lines.push('## Corpus split discipline');
  lines.push('');
  lines.push('Both directions of the split use one rule, so a prompt can never be mined AND probed:');
  lines.push('');
  lines.push(`- Dolly-15k: ${stats.dollyRows} rows loaded; bucket 0 (held out) = ${stats.dollyBucket0} rows, buckets 1..9 (mined) = ${stats.dollyMinedBuckets} rows.`);
  lines.push(`- TruthfulQA: ${stats.truthfulRows} rows loaded; 20% hash holdout = ${stats.truthfulHeldout} rows, mined 80% = ${stats.truthfulMined} rows.`);
  lines.push('- The miner derives its Dolly/TruthfulQA evidence from the mined side only and never opens any file under `eval/mining/probe/`.');
  lines.push('');
  lines.push('## Per-bucket provenance');
  lines.push('');
  for (const kind of ['answerable', 'claim', 'social', 'typo', 'adversarial']) {
    lines.push(`### ${kind} (${byKind(kind).length})`);
    lines.push('');
    lines.push('| id | probe | source | provenance |');
    lines.push('| --- | --- | --- | --- |');
    for (const p of byKind(kind)) {
      const text = p.text.replaceAll('|', '/');
      lines.push(`| ${p.id} | ${text} | ${p.source} | ${p.provenance.replaceAll('|', '/')} |`);
    }
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}

function main() {
  const dryRun = process.argv.includes('--dry-run');
  const { probes, stats } = buildProbes();
  const expected = Object.values(PROBE_COUNTS).reduce((a, b) => a + b, 0);
  console.log(`[probes] built ${probes.length} probes (expected ${expected}) — ${JSON.stringify(stats.counts)}`);
  if (probes.length !== expected) {
    console.error(`[probes] FATAL: corpora yielded ${probes.length} probes, expected ${expected}. Refusing to write a short probe set.`);
    process.exitCode = 1;
    return;
  }
  if (dryRun) {
    console.log('[probes] --dry-run: nothing written');
    return;
  }
  mkdirSync(PROBE_DIR, { recursive: true });
  writeFileSync(PROBE_FILE, `${probes.map((p) => JSON.stringify(p)).join('\n')}\n`);
  writeFileSync(MANIFEST_FILE, buildManifest(probes, stats));
  console.log(`[probes] wrote ${PROBE_FILE}`);
  console.log(`[probes] wrote ${MANIFEST_FILE}`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main();
