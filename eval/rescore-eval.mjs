#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  discoverCases, EVAL_DIR, loadEvalCase, printRunSummary, scoreReplyChecks,
} from './run-eval.mjs';
import { summarizeWireProof, wireProofLines, withWireChecks } from './metrics/wire-proof.mjs';

function matchesConversation(transcript, turns) {
  return Array.isArray(transcript) && transcript.length === turns.length
    && turns.every(({ n, text }, i) => transcript[i]?.n === n && transcript[i]?.user === text);
}

/** Compare saved replies against the current case checks without replaying a turn. */
export function rescoreRun(saved, { evalDir = EVAL_DIR, log = console.log } = {}) {
  const definitions = new Set(discoverCases(evalDir));
  const cases = new Map(saved.cases.map((id) => [id, definitions.has(id) ? loadEvalCase(id, evalDir, log) : null]));
  const run = { ...saved, results: {} };
  delete run.wireProof;
  const verifiedTranscripts = [];
  const coverage = { full: 0, legacy: 0, changed: 0, unavailable: 0 };
  const issues = [];
  for (const nlu of saved.nlu) {
    run.results[nlu] = {};
    for (const [id, testCase] of cases) {
      const strategies = {};
      run.results[nlu][id] = strategies;
      for (const strategy of saved.strategies) {
        const result = saved.results?.[nlu]?.[id]?.[strategy];
        const label = `${nlu} / ${id} / ${strategy}`;
        if (!testCase || !result) {
          coverage.unavailable += 1;
          issues.push(`${label}: ${testCase ? 'saved result missing' : 'current case missing'}`);
          if (testCase) strategies[strategy] = { auto: scoreReplyChecks(testCase.expected.checks, new Map()) };
          continue;
        }
        const replies = new Map();
        const hasTranscript = Object.hasOwn(result, 'transcript');
        if ((result.input ?? undefined) !== testCase.chat.input) {
          coverage.changed += 1;
          issues.push(`${label}: saved input profile differs from chat.md; replay required`);
          strategies[strategy] = { auto: scoreReplyChecks(testCase.expected.checks, replies) };
          continue;
        }
        if (hasTranscript && !matchesConversation(result.transcript, testCase.chat.turns)) {
          coverage.changed += 1;
          issues.push(`${label}: saved conversation differs from chat.md; replay required`);
          strategies[strategy] = { auto: scoreReplyChecks(testCase.expected.checks, replies) };
          continue;
        }
        if (hasTranscript) {
          coverage.full += 1;
          for (const turn of result.transcript) replies.set(turn.n, turn.assistant);
        } else {
          coverage.legacy += 1;
          for (const check of result.auto?.checks ?? []) {
            if (typeof check.actual === 'string') replies.set(check.turn, check.actual);
          }
        }
        const evidence = new Map((result.transcript ?? []).map(({ n, findings, sources }) => [n, { findings, sources }]));
        const auto = scoreReplyChecks(testCase.expected.checks, replies, evidence);
        const missing = auto.checks.filter((check) => check.ok === null);
        const missingReplies = [...new Set(missing.filter((check) => check.actual === null).map((check) => check.turn))];
        const missingEvidence = [...new Set(missing.filter((check) => check.actual !== null).map((check) => check.turn))];
        if (missingReplies.length) issues.push(`${label}: no saved reply for turn(s) ${missingReplies.join(', ')}`);
        if (missingEvidence.length) issues.push(`${label}: no saved reply evidence for turn(s) ${missingEvidence.join(', ')}`);
        const slot = { ...result, auto };
        delete slot.wireProof;
        if (hasTranscript) {
          slot.transcript = withWireChecks(result.transcript, auto.checks);
          const proof = summarizeWireProof(slot.transcript);
          if (proof) slot.wireProof = proof;
          verifiedTranscripts.push(...slot.transcript);
        }
        strategies[strategy] = slot;
      }
    }
  }
  const proof = summarizeWireProof(verifiedTranscripts);
  if (proof) run.wireProof = proof;
  return { run, coverage, issues };
}

const USAGE = 'Usage: node eval/rescore-eval.mjs [--legacy | --run path]\nDefault: eval/wire/last-run.json. --legacy selects eval/last-run.json.';

export function parseRescoreArgs(args, evalDir = EVAL_DIR) {
  let selection;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') return { help: true };
    if (selection) throw new Error(USAGE);
    if (arg === '--legacy') selection = { runPath: join(evalDir, 'last-run.json'), label: 'historical legacy' };
    else if (arg === '--run' && args[i + 1] && !args[i + 1].startsWith('--')) {
      selection = { runPath: args[++i], label: 'explicit saved' };
    } else throw new Error(USAGE);
  }
  return selection ?? { runPath: join(evalDir, 'wire', 'last-run.json'), label: 'current wire' };
}

function main(args) {
  const { runPath, label, help } = parseRescoreArgs(args);
  if (help) {
    console.log(USAGE);
    return;
  }
  const saved = JSON.parse(readFileSync(runPath, 'utf8'));
  const { run, coverage, issues } = rescoreRun(saved);
  console.log(`[rescore] ${label} report ${runPath} · saved ${saved.runAt} · ${coverage.full} verified conversation(s) · ${coverage.legacy} legacy result(s) · ${coverage.changed} changed · ${coverage.unavailable} unavailable`);
  if (coverage.legacy) console.log('[rescore] Legacy coverage is limited to previously checked turns. Their conversation context cannot be verified.');
  for (const issue of issues) console.log(`[rescore] ${issue}`);
  console.log('[rescore] Auto checks use current case definitions. Naturalness and prior judge scores are saved values.');
  printRunSummary(run);
  if (run.wireProof) {
    console.log('\nWire evidence is from verified saved executions. Answer checks below use the current case definitions.');
    for (const line of wireProofLines(run.wireProof)) console.log(line);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`[rescore] ${error.message}`);
    process.exitCode = 1;
  }
}
