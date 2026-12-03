import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compareStageStrategies } from '../../evaluation/compare-strategies.mjs';
import { editQuantitySetStrategies } from '../src/strategies/edit-quantity.mjs';
import { inspectReview, packetStatus } from './gate-review.mjs';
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

function reportReview(packet, bytes, archived) {
  let review;
  try {
    review = JSON.parse(readFileSync(new URL('review-sol.json', transfer), 'utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) review = null;
    else if (error.code !== 'ENOENT') throw error;
  }
  const result = inspectReview(packet, bytes, review);
  const label = archived ? 'Archived review' : 'Saved review';
  if (result.status !== 'valid') {
    console.log(label + ': ' + result.status + ' for packet ' + result.hash);
    return;
  }
  for (const [disposition, ids] of Object.entries(result.byDisposition)) {
    console.log(label + ' ' + disposition + ': ' + ids.length + '/' + packet.cases.length
      + (disposition !== 'approve' && ids.length ? ' (' + ids.join(', ') + ')' : ''));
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
  const actual = JSON.parse(runSet('--review'));
  const savedBytes = readFileSync(new URL('review-packet.json', transfer));
  const saved = JSON.parse(savedBytes);
  const status = packetStatus(actual, saved);
  if (status === 'stale-packet') {
    console.log('Review packet: stale against current gated circuit content');
    process.exitCode = 1;
  } else if (status === 'stale-catalog') {
    console.log('Review packet: 8/8 circuit contents match; stale catalog, zero current approvals');
    reportReview(saved, savedBytes, true);
  } else {
    console.log('Review packet: 8/8 items match current gated outputs and catalog');
    reportReview(saved, savedBytes, false);
  }
}
