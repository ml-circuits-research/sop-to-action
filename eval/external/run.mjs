import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createSpellBridge } from '../../demo-chat/spell-bridge.mjs';
import { DEFAULT_STRATEGY, createSynthesizer, resolveStrategyName } from '../../src/index.mjs';
import { sessionNames } from '../../src/core/session-identity.mjs';
import { createMetricScorer } from '../metrics/index.mjs';
import { summarizeWireProof, turnWireProof, wireProofLines } from '../metrics/wire-proof.mjs';
import { evaluateExternalTurn } from './indicators.mjs';
import { digest, readPool, sampleCases } from './sample.mjs';
import { buildBlindReview, selectBlindReview } from './blind-review.mjs';

const ROOT = fileURLToPath(new URL('./', import.meta.url));
const USAGE = 'node eval/external/run.mjs [--pool wildchat-1m|wildbench-100] [--percent 1] [--sample-seed TEXT] [--seed 101] [--strategy wire|ensemble] [--nlu spacy] [--report-dir DIR] [--blind-review 0|1|2] [--no-write] (default strategy: wire)';

function tally(turns) {
  const checks = {};
  const signals = {};
  let measuredTurns = 0;
  for (const turn of turns) {
    if (turn.checks.some(c => typeof c.ok === 'boolean')) measuredTurns++;
    for (const { name, ok } of turn.checks) {
      const cell = checks[name] ??= { passed: 0, scored: 0, unscored: 0 };
      if (typeof ok === 'boolean') { cell.scored++; cell.passed += Number(ok); }
      else cell.unscored++;
    }
    for (const signal of new Set(turn.signals)) signals[signal] = (signals[signal] || 0) + 1;
  }
  return { turns: turns.length, measuredTurns, checks, signals };
}

function report(run) {
  const { summary: s, metrics: m } = run;
  const lines = ['# External conversation evaluation', '',
    `Pool ${run.pool} · ${run.cases.length}/${run.poolSize} conversations · ${s.turns} user turns · ${run.nlu} · ${run.strategy} · spell ${run.spelling}`,
    '', `Sample seed \`${run.sampleSeed}\` · chat seed ${run.seed} · ${run.runAt}. Replay with \`node eval/external/run.mjs --pool ${run.pool} --percent ${run.percent} --sample-seed ${run.sampleSeed} --seed ${run.seed} --strategy ${run.strategy} --nlu ${run.nlu}\`.`,
    '', `Measured at least one explicit requirement in **${s.measuredTurns}/${s.turns} turns**. The other turns have no verifiable requirement in the local checker. The corpus has no general correctness score.`,
    '', '| Requirement | Passed | Scored | Unscored |','|---|---:|---:|---:|'];
  for (const [name,c] of Object.entries(s.checks).sort()) lines.push(`| ${name} | ${c.passed} | ${c.scored} | ${c.unscored} |`);
  lines.push('', `Local naturalness proxy ${m.natAuto ?? '—'}/10, fluency ${m.fluency ?? '—'}/10, coherence ${m.coherence ?? '—'}/10. Repetition ${m.repeatCount}/${s.turns}, fluency anomalies ${m.weirdTurns}/${s.turns}.`,
    '', '| Observable response signal | Turns |','|---|---:|');
  for (const [name,n] of Object.entries(s.signals).sort()) lines.push(`| ${name} | ${n} |`);
  lines.push('', '| Source category | Conversations | Turns | Turns with a scored requirement |','|---|---:|---:|---:|');
  for (const [cat,c] of Object.entries(run.categories).sort()) lines.push(`| ${cat} | ${c.conversations} | ${c.turns} | ${c.measuredTurns} |`);
  lines.push(...wireProofLines(run.wireProof));
  if (run.blindReview?.length) lines.push('', `Optional blind review: ${run.blindReview.length} cases in ${run.blindReviewFile}. The selection is recorded in the run data. No review was performed by the runner.`);
  lines.push('', 'The compressed JSON includes the original user turns, delivered replies, source IDs, checks, and turn metrics. Source rubrics, where available, belong to the original dataset and are never supplied to the chat. Naturalness and topical similarity do not establish that a task was completed.', '');
  return lines.join('\n');
}

export async function runExternal({ pool = 'wildchat-1m', percent = pool === 'wildbench-100' ? 100 : 1,
  sampleSeed = randomBytes(8).toString('hex'), seed = 101, strategy = DEFAULT_STRATEGY, nlu = 'spacy',
  writeArtifacts = true, directory = null, blindReview = 0, log = console.log } = {}) {
  strategy = resolveStrategyName(strategy);
  directory ??= strategy === 'wire' ? join(ROOT, 'wire') : ROOT;
  if (!Number.isSafeInteger(seed)) throw new Error('Invalid chat seed');
  if (!Number.isInteger(blindReview) || blindReview < 0 || blindReview > 2) throw new Error('Blind review budget must be 0, 1 or 2');
  if (!/^[a-zA-Z0-9_.-]{1,80}$/.test(sampleSeed)) throw new Error('Use a 1–80 character alphanumeric sample seed (dash, dot, underscore allowed)');
  const { cases, manifestDigest } = readPool(pool);
  const selected = sampleCases(cases, percent, sampleSeed);
  const run = { runAt: new Date().toISOString(), pool, manifestDigest, poolSize: cases.length,
    spelling: strategy === 'wire' ? 'off' : 'hybrid',
    percent, sampleSeed, seed, strategy, nlu, cases: selected.map(item => item.id), results: {} };
  log(`[external] ${selected.length}/${cases.length} ${pool} conversations · sample seed ${sampleSeed}`);
  const scorer = createMetricScorer();
  let synth, spell;
  try {
    synth = await createSynthesizer({ strategy, nluStrategy: nlu, seed, storage: 'sqlite' });
    run.nlu = synth.nluEngine;
    spell = await createSpellBridge({ strategy: run.spelling });
    const measured = [];
    for (const item of selected) {
      // Isolate dialogue and choice of wording from sample order.
      const sessionSeed = parseInt(digest(seed + '\0' + item.id).slice(0, 8), 16);
      const session = synth.createSession({ sessionSeed });
      const transcript = [];
      const metrics = [];
      for (const user of item.turns) {
        const { cleanText } = await spell.check(user, { names: sessionNames(session.session) });
        const res = await session.turn(cleanText);
        const indicators = evaluateExternalTurn({ user, reply: res.reply, circuit: res.circuit, history: transcript });
        metrics.push(scorer.scoreTurn({ turn: transcript.length + 1, userText: user, replyText: res.reply,
          circuit: res.circuit, session: session.session, priorReplies: transcript.map(t => t.assistant) }));
        const wireProof = turnWireProof(res);
        transcript.push({ n: transcript.length + 1, user, ...(cleanText === user ? {} : {cleanText}),
          assistant: res.reply, ...indicators, ...(wireProof && { wireProof }) });
      }
      run.results[item.id] = { category: item.category, sessionSeed, transcript, metrics: scorer.summarize(metrics) };
      measured.push(...metrics);
    }
    const { turns, ...totals } = scorer.summarize(measured);
    run.metrics = totals;
  } finally {
    try { await spell?.close(); } finally { try { await synth?.close(); } finally { scorer.close(); } }
  }
  const rows = Object.values(run.results);
  const transcript = rows.flatMap(row => row.transcript);
  run.summary = tally(transcript);
  const wireProof = summarizeWireProof(transcript);
  if (wireProof) run.wireProof = wireProof;
  if (blindReview) {
    run.blindReview = selectBlindReview(run, blindReview);
    run.blindReviewFile = `blind-review.${digest(pool + '\0' + sampleSeed).slice(0, 12)}.md`;
  }
  run.categories = {};
  for (const category of new Set(rows.map(row => row.category))) {
    const matching = rows.filter(row => row.category === category);
    const { turns, measuredTurns } = tally(matching.flatMap(row => row.transcript));
    run.categories[category] = { conversations: matching.length, turns, measuredTurns };
  }
  if (writeArtifacts) {
    mkdirSync(directory, { recursive: true });
    const tmp = mkdtempSync(join(directory, '.report-'));
    try {
      const stem = pool + '.last-run';
      writeFileSync(join(tmp, stem + '.json.gz'), gzipSync(JSON.stringify(run) + '\n'));
      writeFileSync(join(tmp, stem + '.md'), report(run));
      for (const ext of ['.json.gz','.md']) renameSync(join(tmp, stem + ext), join(directory, stem + ext));
      if (run.blindReview?.length) writeFileSync(join(directory, run.blindReviewFile), buildBlindReview(run));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  log(`[external] ${run.summary.turns} replies · ${run.summary.measuredTurns} with explicit checks · nat* ${run.metrics.natAuto}`);
  return run;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) console.log(USAGE);
  else {
    const opts = {};
    for (let i = 0; i < args.length; i++) {
      const key = args[i];
      if (key === '--no-write') opts.writeArtifacts = false;
      else if (key === '--report-dir' && args[i+1] && !args[i+1].startsWith('--')) opts.directory = args[++i];
      else if (key === '--blind-review' && /^[012]$/.test(args[i+1] ?? '')) opts.blindReview = Number(args[++i]);
      else if (['--pool','--percent','--sample-seed','--seed','--strategy','--nlu'].includes(key) && args[i+1] && !args[i+1].startsWith('--')) {
        opts[key === '--sample-seed' ? 'sampleSeed' : key.slice(2)] = ['--percent','--seed'].includes(key) ? Number(args[++i]) : args[++i];
      } else throw new Error(USAGE);
    }
    await runExternal(opts);
  }
}
