import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatSop, parseSop, readVal } from '../kernel/src/sop.mjs';
import { readStageCase, validateExampleReview, writeStageCase } from './markdown.mjs';
import { createStageRunner } from './runner.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const dispositionSlots = new Set(['status', 'result', 'template']);

function observedFrame(fixture, runner) {
  if (fixture.resultPolicy !== 'exploration') throw new Error('Capture requires an exploration case');
  if (fixture.expectation !== 'positive') throw new Error('Capture requires an explicitly positive task');
  const required = parseSop(fixture.required ?? '');
  if (!required.some(({ attrs }) => Object.keys(attrs).some(key => !dispositionSlots.has(key)))) {
    throw new Error('Capture requires independently declared source or content checks');
  }
  const receipt = runner.run(fixture, { captureExecution: true });
  if (!receipt.passed || receipt.criteria.some(item => !['pass', 'not_applicable'].includes(item.status))) {
    throw new Error('Cannot capture a candidate that fails symbolic checks: ' + (receipt.error ?? receipt.id));
  }
  if (receipt.admissibility?.requiredMatched !== true || receipt.status !== 'quiescent'
      || !receipt.execution?.outputs.length || !receipt.subjectiveEligibility?.eligible) {
    throw new Error('Cannot capture an empty or negative candidate: ' + receipt.subjectiveEligibility?.reason);
  }
  return receipt;
}

export function captureObservation(fixture, { runner = createStageRunner() } = {}) {
  const receipt = observedFrame(fixture, runner);
  const sop = formatSop(receipt.execution.outputs);
  return {
    version: 1,
    caseId: fixture.id,
    stage: fixture.stage,
    strategy: receipt.strategy,
    fixtureDigest: digest(writeStageCase({ ...fixture, variants: [] })),
    catalogDigest: receipt.catalogDigest,
    candidateDigest: digest(sop),
    sop,
    criteria: receipt.criteria,
  };
}

export function promoteObservation(fixture, captured, approval, { runner = createStageRunner() } = {}) {
  validateExampleReview(approval);
  const current = captureObservation(fixture, { runner });
  for (const key of ['version', 'caseId', 'stage', 'strategy', 'fixtureDigest', 'catalogDigest', 'candidateDigest', 'sop']) {
    if (captured?.[key] !== current[key]) throw new Error('Captured observation does not match replay: ' + key);
  }
  if (approval.fixtureDigest !== current.fixtureDigest || approval.catalogDigest !== current.catalogDigest
      || approval.candidateDigest !== current.candidateDigest) {
    throw new Error('Approval does not match the observed candidate and its basis');
  }
  if (fixture.variants?.some(variant => variant.review?.candidateDigest === current.candidateDigest)) {
    throw new Error('This candidate is already a reviewed example');
  }
  const proposed = {
    ...fixture,
    variants: [...(fixture.variants ?? []), {
      name: 'Reviewed example ' + current.candidateDigest.slice(0, 12),
      mode: 'exact',
      expected: current.sop,
      review: approval,
    }],
  };
  // Validate portability and ensure promotion does not change the objective verdict.
  const result = runner.run(proposed);
  if (!result.passed || !result.admissibility?.matchedExamples.includes(proposed.variants.at(-1).name)) {
    throw new Error('Observed circuit cannot be promoted as a portable example: ' + (result.error ?? proposed.id));
  }
  return proposed;
}

function runCli(args) {
  const [command, path, candidatePath, reviewPath] = args;
  const capture = command === 'capture' && args.length === 2;
  const promote = command === 'promote' && args.length === 4;
  if (!capture && !promote) {
    throw new Error('Usage: node libs/evaluation/observation.mjs capture CASE | promote CASE CANDIDATE_JSON REVIEW_JSON');
  }
  const text = readFileSync(path, 'utf8');
  const fixture = readStageCase(text);
  if (capture) {
    console.log(JSON.stringify(captureObservation(fixture), null, 2));
    return;
  }
  const proposed = promoteObservation(fixture, JSON.parse(readFileSync(candidatePath, 'utf8')),
    JSON.parse(readFileSync(reviewPath, 'utf8')));
  const temporary = path + '.promote-' + randomUUID();
  try {
    writeFileSync(temporary, writeStageCase(proposed), { flag: 'wx' });
    if (text !== readFileSync(path, 'utf8')) throw new Error('Exploration case changed during promotion');
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
  console.log('Added a reviewed example for ' + fixture.id);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    runCli(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
