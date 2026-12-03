import assert from 'node:assert/strict';
import test from 'node:test';
import { cases } from '../../../eval/stages/cases.mjs';
import { runStageCase, runStageCorpus } from '../../../eval/stages/run.mjs';

test('the deterministic corpus passes at every production wire boundary', () => {
  const report = runStageCorpus();
  assert.deepEqual(report.cases.filter((result) => !result.passed).map(({ error }) => error), []);
  assert.equal(report.passed, 1_546);
  assert.deepEqual(report.cases.map(({ id }) => id), cases.map(({ id }) => id));
  assert.equal(new Set(cases.map(({ id }) => id)).size, cases.length);
  assert.deepEqual(report.stages.map(({ stage }) => stage).sort(), [
    'effect_verification',
    'expression_analysis',
    'expression_validation',
    'plan_refinement',
    'plan_to_tool',
    'realization',
    'result_to_reply',
    'session_export',
    'source_analysis',
    'syntax_to_plan',
    'syntax_to_semantics',
    'tool_execution',
  ]);
  assert.deepEqual(runStageCorpus(), report);
});

test('the corpus rejects a wrong semantic attribute or input reference and identifies the case', () => {
  const fixture = {
    id: 'mismatched-lowering',
    stage: 'plan_to_tool',
    input: [
      '@clause syntax.clause form=interrogative verb="is"',
      '@goal plan.goal source=$clause label="Alder Station" relation=description',
      '@method plan.method operation=lookup limit=5',
      '@step plan.step goal=$goal method=$method operation=lookup label="Alder Station" relation=description limit=5',
    ].join('\n'),
    expected: '@invocation tool.lookup input=$step',
  };
  const valid = runStageCase(fixture);
  assert.equal(valid.passed, true, valid.error);

  const report = runStageCorpus([{ ...fixture, expected: '@invocation tool.lookup input=$goal' }]);
  assert.equal(report.failed, 1);
  assert.match(report.cases[0].error, /^mismatched-lowering: Expected outputs:/u);
  assert.equal(runStageCase({ ...fixture, expected: '@invocation tool.lookup input=step' }).passed, false);
});

test('the corpus compares evidence links through expected output aliases', () => {
  const fixture = cases.find(({ id }) => id === 'tool_execution/duplicate-value-distinct-sources/harbor');
  assert.ok(fixture);
  const expected = fixture.expected
    .replace(/([@$])record\.a\b/gu, '$1first')
    .replace(/([@$])record\.b\b/gu, '$1second');
  const valid = runStageCase({ ...fixture, expected });
  assert.equal(valid.passed, true, valid.error);

  const swapped = runStageCase({
    ...fixture,
    expected: expected.replace('evidence=$first evidence=$second', 'evidence=$second evidence=$first'),
  });
  assert.equal(swapped.passed, false);
  assert.match(swapped.error, /Expected outputs:/u);
});

test('compatibility receipts retain captured contract diagnostics and declared internal references', () => {
  const blank = cases.find(({ id }) => id === 'realization/render-with-empty-text/harbor');
  const plain = runStageCase(blank);
  const { execution, defaultIds, ...captured } = runStageCase(blank, { captureExecution: true });
  assert.deepEqual(captured, plain);
  assert.equal(plain.passed, true, plain.error);
  assert.equal(plain.status, 'contract');
  assert.equal(execution.status, 'contract');
  assert.ok(Array.isArray(defaultIds));

  const selector = cases.find(({ id }) => id === 'tool_execution/extract-source-losslessness/extract_limit');
  assert.deepEqual(selector.internal, { 'call.select': 'tool.select_extract' });
  const accepted = runStageCase(selector);
  assert.equal(accepted.passed, true, accepted.error);
  const missingDeclaration = runStageCase({ ...selector, internal: undefined });
  assert.equal(missingDeclaration.passed, false);
  assert.match(missingDeclaration.error, /Expected outputs:[\s\S]*dangling-ref/u);
});
