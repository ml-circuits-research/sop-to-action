import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseSop } from '../../kernel/src/sop.mjs';
import { loadStageCases } from '../markdown.mjs';
import { runStageCorpus } from '../run.mjs';
import { buildReviewManifest, reviewCandidate, selectStageSample, summarizeCriteria } from '../report.mjs';

const caseFor = (stage, family, index) => ({ id: [stage, family, index].join('/'), stage, family });
const ids = fixtures => fixtures.map(({ id }) => id);

test('sampling is stable across inventory ordering, diverse, and capped independently per stage', () => {
  const stages = ['realization', 'plan_refinement'];
  const fixtures = stages.flatMap(stage => ['factual', 'editing', 'calculation'].flatMap(family =>
    Array.from({ length: 8 }, (_, index) => caseFor(stage, family, index))));
  const chosen = selectStageSample(fixtures, 5, 'fixed-a');
  assert.deepEqual(ids(chosen), ids(selectStageSample([...fixtures].reverse(), 5, 'fixed-a')));
  assert.notDeepEqual(ids(chosen), ids(selectStageSample(fixtures, 5, 'fixed-b')));
  assert.equal(new Set(ids(chosen)).size, 10);
  for (const stage of stages) {
    const sample = chosen.filter(fixture => fixture.stage === stage);
    assert.equal(sample.length, 5);
    assert.equal(new Set(sample.slice(0, 3).map(({ family }) => family)).size, 3);
  }
  assert.equal(selectStageSample(fixtures, 100).length, fixtures.length);
});

test('per-stage criterion results retain failed, nonapplicable, and unreached denominators', () => {
  const result = summarizeCriteria(['pass', 'fail', 'not_applicable', 'not_reached'].map(status => ({
    stage: 'plan_refinement', criteria: [{ id: 'fixture', status }],
  })).concat({
    stage: 'realization', criteria: [{ id: 'fixture', status: 'pass' }],
  }));
  assert.deepEqual(result.get('plan_refinement'), [
    { id: 'fixture', pass: 1, fail: 1, not_applicable: 1, not_reached: 1, applicable: 2, total: 4 },
  ]);
  assert.deepEqual(result.get('realization'), [
    { id: 'fixture', pass: 1, fail: 0, not_applicable: 0, not_reached: 0, applicable: 1, total: 1 },
  ]);
});

const fixture = { ...caseFor('realization', 'factual', 1), context: '@fixture turn.context number=1', input: '@turn turn.input text="request"' };
const success = {
  passed: true,
  status: 'quiescent',
  expectedStatus: 'quiescent',
  family: fixture.family,
  subjectiveEligibility: { eligible: true, reason: 'positive' },
  execution: {
    outputs: parseSop('@actual chat.reply source=$turn text="Actual rendered reply"'),
    internal: parseSop('@private turn.input text="Internal evidence"'),
  },
  criteria: [{ id: 'fixture', status: 'pass' }, { id: 'constraint', status: 'not_applicable' }],
};

test('review manifests are seeded, bounded, and include actual public SOP only', () => {
  const candidate = reviewCandidate(fixture, success);
  assert.match(candidate.actual_sop, /Actual rendered reply/u);
  assert.doesNotMatch(candidate.actual_sop, /Internal evidence/u);
  assert.equal(candidate.context_sop, fixture.context);
  assert.equal(candidate.request_sop, fixture.input);
  const candidates = [...Array.from({ length: 8 }, (_, index) => ({ ...candidate, case_id: 'other/' + index })), candidate];
  const first = buildReviewManifest([success], candidates, 3, 'sample-review');
  assert.equal(first.reason, 'ready_for_optional_review');
  assert.equal(first.selected, 3);
  assert.deepEqual(first, buildReviewManifest([success], [...candidates].reverse(), 3, 'sample-review'));
  assert.notDeepEqual(first.entries, buildReviewManifest([success], candidates, 3, 'other-seed').entries);
});

test('negative controls stay out and one failed or unreached criterion suppresses the whole review', () => {
  const candidate = reviewCandidate(fixture, success);
  const noOutput = { ...success, execution: { outputs: [] } };
  const contract = { ...success, status: 'contract', expectedStatus: 'contract' };
  const negative = { ...success, subjectiveEligibility: { eligible: false, reason: 'expected refusal' } };
  const failed = { ...success, passed: false, criteria: [{ id: 'fixture', status: 'fail' }] };
  const earlyExit = { ...success, criteria: [{ id: 'fixture', status: 'not_reached' }] };
  assert.equal(reviewCandidate({ ...fixture, forbidden: '@bad chat.reply result=found' }, success), null);
  for (const result of [noOutput, contract, negative, failed, earlyExit]) {
    assert.equal(reviewCandidate(fixture, result), null);
  }
  assert.equal(buildReviewManifest([success, negative, contract], [candidate], 4).selected, 1);
  for (const result of [failed, earlyExit]) {
    const blocked = buildReviewManifest([success, result], [candidate], 4);
    assert.equal(blocked.reason, 'symbolic_checks_not_cleared');
    assert.deepEqual(blocked.entries, []);
  }
});

test('CLI supports seeded stage sampling and timing in the same run', () => {
  const script = fileURLToPath(new URL('../run.mjs', import.meta.url));
  const stdout = execFileSync(process.execPath,
    [script, '--stage', 'syntax_to_semantics', '--sample', '2', '--seed', 'cli-test', '--timing'], { encoding: 'utf8' });
  const report = JSON.parse(stdout);
  assert.equal(report.selection.mode, 'seeded-per-stage');
  assert.equal(report.selection.perStage, 2);
  assert.equal(report.selection.seed, 'cli-test');
  assert.equal(report.passed, 2);
  assert.equal(report.stages.length, 1);
  assert.equal(report.stages[0].stage, 'syntax_to_semantics');
  assert.equal(report.timing.compiledContexts, 1);
  assert.equal(report.timing.cacheHits, 1);
});


test('actual mixed stage receipts queue a verified reply and suppress the queue on a wrong expectation', () => {
  const cases = loadStageCases();
  const positive = cases.find(fixture => fixture.id === 'benchmark/estonia-capital/realization');
  const negative = cases.find(fixture => fixture.id === 'syntax_to_semantics/historical-witness/competing-view-cannot-resolve-possessor');
  const ready = runStageCorpus([positive, negative], { reviewLimit: 3, seed: 'actual' });
  assert.equal(ready.passed, 2);
  assert.equal(ready.reviewManifest.selected, 1);
  assert.equal(ready.reviewManifest.entries[0].case_id, positive.id);
  assert.match(ready.reviewManifest.entries[0].actual_sop, /The capital of Estonia is Tallinn/u);
  assert.ok(ready.cases.every(receipt => !Object.hasOwn(receipt, 'execution')));

  const incorrect = { ...negative, required: negative.required.replace('token="its"', 'token="her"') };
  const blocked = runStageCorpus([positive, incorrect], { reviewLimit: 3, seed: 'actual' });
  assert.equal(blocked.failed, 1);
  assert.equal(blocked.reviewManifest.reason, 'symbolic_checks_not_cleared');
  assert.equal(blocked.reviewManifest.selected, 0);
  assert.ok(blocked.cases[1].criteria.some(criterion => criterion.status === 'fail'));
});
