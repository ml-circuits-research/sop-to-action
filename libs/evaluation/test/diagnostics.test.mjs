import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeDiagnostics } from '../diagnostics.mjs';
import { loadStageCases } from '../markdown.mjs';
import { runStageCorpus } from '../run.mjs';

test('diagnostic groups sort by shared failed check and family with separate empty control denominators', () => {
  const base = { stage: 'plan_refinement', family: 'quantity', status: 'quiescent' };
  const failing = { ...base, passed: false, outputCount: 1,
    criteria: [{ id: 'output_bindings', status: 'fail', reason: 'Role mismatch\nFull payload', evidence: { role: 'source' } }] };
  const pairs = [
    [{ expected: '@step plan.step' }, { ...failing, id: 'mismatch-b' }],
    [{ expected: '@step plan.step' }, { ...failing, id: 'mismatch-a' }],
    [{ expected: '' }, { ...base, id: 'negative-empty', passed: true, outputCount: 0 }],
    [{ resultPolicy: 'exploration', expectation: 'positive' }, {
      ...base, id: 'exploration-refusal', family: 'subject', passed: true, outputCount: 1,
      subjectiveEligibility: { reason: 'explicit_negative_output', evidence: { outcomes: [{ status: 'missing' }] } },
    }],
    [{ resultPolicy: 'exploration', expectation: 'positive' }, {
      ...base, id: 'exploration-found', family: 'subject', passed: true, outputCount: 1,
      subjectiveEligibility: { reason: 'symbolic_checks_passed' },
    }],
    [{ resultPolicy: 'exploration', expectation: 'negative' }, {
      ...base, id: 'exploration-negative-empty', passed: true, outputCount: 0,
      subjectiveEligibility: { reason: 'empty_output' },
    }],
  ];
  const group = entries => summarizeDiagnostics(entries.map(([fixture]) => fixture), entries.map(([, receipt]) => receipt));
  const actual = group(pairs);
  assert.deepEqual(actual, group([...pairs].reverse()));
  assert.deepEqual(actual.denominators, {
    selected: 6, symbolicFailures: 2, positiveExplorationObservations: 1,
    declaredEmptyControls: 1, passingEmptyControls: 1, emptyNegativeExplorationObservations: 1,
    exploration: { positive: 2, negative: 1, unspecified: 0 },
  });
  const [failure, exploration] = actual.groups;
  assert.equal(failure.check, 'output_bindings');
  assert.equal(failure.families[0].selected, 4);
  assert.deepEqual(failure.families[0].caseIds, ['mismatch-a', 'mismatch-b']);
  assert.equal(failure.families[0].evidence[0].reason, 'Role mismatch');
  assert.equal(exploration.check, 'negative_output');
  assert.equal(exploration.families[0].positiveExploration, 2);
  assert.deepEqual(exploration.families[0].evidence[0].evidence, { outcomes: [{ status: 'missing' }] });
  assert.deepEqual(actual.emptyControls.map(({ check }) => check), ['authored_empty', 'negative_exploration_empty']);
});

test('positive exploration of a real refusal remains symbolic success and reports the observed result status', () => {
  const seed = loadStageCases().find(fixture => fixture.id === 'realization/render-unsupported/greenhouse');
  const report = runStageCorpus([{ ...seed, variants: [], resultPolicy: 'exploration', expectation: 'positive' }]);
  assert.equal(report.passed, 1);
  assert.equal(report.failed, 0);
  const [group] = report.diagnostics.groups;
  assert.equal(group.check, 'negative_output');
  assert.equal(group.stage, 'realization');
  const [observed] = group.families[0].evidence[0].evidence.outcomes;
  assert.deepEqual([observed.type, observed.slot, observed.status], ['chat.reply', 'result', 'unsupported']);
});

test('a positive exploration guard can coexist with an optional review candidate before promotion', () => {
  const seed = loadStageCases().find(fixture => fixture.id === 'realization/render-found/harbor');
  const { variants, ...base } = seed;
  const report = runStageCorpus([{
    ...base, resultPolicy: 'exploration', expectation: 'positive', forbidden: '@wrong chat.reply result=unsupported',
  }], { reviewLimit: 1 });
  assert.equal(report.passed, 1);
  assert.equal(report.patternVariants, 0);
  assert.equal(report.reviewManifest.selected, 1);
  assert.equal(report.cases[0].admissibility.requiredMatched, null);
  assert.equal(report.diagnostics.denominators.positiveExplorationObservations, 0);
});
