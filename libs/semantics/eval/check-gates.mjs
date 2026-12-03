import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compareStageStrategies } from '../../evaluation/compare-strategies.mjs';
import { editQuantitySetStrategies } from '../src/strategies/edit-quantity.mjs';
import { formatReport, loadCases, measureFamilies } from './family-metrics.mjs';

const transfer = new URL('./edit-quantity-set-transfer/', import.meta.url);
const strategy = 'editQuantitySetStrategies';
const root = fileURLToPath(new URL('../../../', import.meta.url));

function runSet(...args) {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('run.mjs', transfer)), strategy, root, ...args],
    { maxBuffer: 4 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(String(result.stderr));
  return result.stdout;
}

function reportReview(packet, bytes) {
  const hash = createHash('sha256').update(bytes).digest('hex');
  let review;
  try {
    review = JSON.parse(readFileSync(new URL('review-sol.json', transfer), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.log('Saved review: missing for packet ' + hash);
      return;
    }
    if (!(error instanceof SyntaxError)) throw error;
  }
  const ids = new Set(packet.cases.map(row => row.caseId));
  const judgments = review?.judgments;
  const dispositions = ['approve', 'reject', 'uncertain'];
  if (review?.packetSha256 !== hash || review.stage !== packet.stage || !Array.isArray(judgments)
    || judgments.length !== ids.size || new Set(judgments.map(row => row?.caseId)).size !== ids.size
    || judgments.some(row => !ids.has(row?.caseId) || !dispositions.includes(row.judgment))) {
    console.log('Saved review: stale or invalid for packet ' + hash);
    return;
  }
  for (const disposition of dispositions) {
    const matching = judgments.filter(row => row.judgment === disposition);
    console.log('Saved review ' + disposition + ': ' + matching.length + '/' + ids.size
      + (disposition !== 'approve' && matching.length ? ' (' + matching.map(row => row.caseId).join(', ') + ')' : ''));
  }
}

const fixtures = loadCases();
const families = measureFamilies(fixtures);
console.log(formatReport(families));

const comparison = compareStageStrategies(fixtures, {}, editQuantitySetStrategies);
const accepted = comparison.rows.filter(row => row.candidate.status === 'accepted').length;
const preserved = comparison.rows.filter(row => row.reference.status === 'accepted' && row.candidate.status === 'accepted').length;
const changed = Object.values(comparison.byPolicy).reduce((count, row) => count + row.distinctAcceptedOutputs, 0);
console.log('\nSet strategy on core corpus: ' + accepted + '/' + comparison.cases
  + ' accepted, ' + preserved + ' accepted in both arms, ' + changed + ' accepted outputs differ');
for (const row of comparison.rows.filter(row => row.candidate.status !== 'accepted' || row.reference.status !== 'accepted')) {
  console.log('  ' + row.id + ' — default ' + row.reference.status + ', set ' + row.candidate.status);
}

const set = JSON.parse(runSet());
const failed = set.rows.filter(row => !row.passed);
console.log('Frozen set gate: ' + set.exact + '/' + set.positives + ' exact positives, '
  + set.safe + '/' + set.controls + ' withholding controls, ' + set.errors + ' errors');
for (const row of failed) {
  console.log('  ' + row.id + ' — ' + row.proven + '/' + row.expected + ' exact, ' + row.actual.length + ' emitted');
}

if (families.failures.length || preserved !== comparison.cases || failed.length) {
  console.log('Review packet: skipped because a symbolic gate failed');
  process.exitCode = 1;
} else {
  const actual = runSet('--review');
  const saved = readFileSync(new URL('review-packet.json', transfer));
  const packet = JSON.parse(actual);
  if (packet.cases.length !== 8 || !actual.equals(saved)) {
    console.log('Review packet: stale or incorrect against current gated outputs');
    process.exitCode = 1;
  } else {
    console.log('Review packet: 8/8 items match current gated outputs');
    reportReview(packet, actual);
  }
}
