import assert from 'node:assert/strict';
import test from 'node:test';
import { loadStageCases } from '../markdown.mjs';
import { createStageRunner } from '../runner.mjs';

const fixtures = new Map(loadStageCases().map(fixture => [fixture.id, fixture]));
const find = id => fixtures.get(id);
const statuses = result => Object.fromEntries(result.criteria.map(({ id, status }) => [id, status]));

test('criterion receipts distinguish input failure, wrong expected reference, and unreached execution', () => {
  const runner = createStageRunner();
  const reply = find('realization/render-found/harbor');
  const badInput = runner.run({ ...reply, input: reply.input + '\n@bad missing.schema' });
  assert.equal(statuses(badInput).stage_setup, 'pass');
  assert.equal(statuses(badInput).input_schema, 'fail');
  assert.equal(statuses(badInput).result_declarations, 'not_reached');
  assert.equal(statuses(badInput).stage_execution, 'not_reached');
  assert.equal(badInput.subjectiveEligibility.eligible, false);
  const variant = reply.variants[0];
  const badReference = runner.run({
    ...reply, variants: [{ ...variant, expected: variant.expected.replace('source=$result', 'source=$absent') }],
  });
  assert.equal(statuses(badReference).result_slot_schema, 'pass');
  assert.equal(statuses(badReference).result_reference_schema, 'fail');
  assert.equal(statuses(badReference).stage_execution, 'not_reached');
});

test('nonempty successful reply, expected interruption, and deliberate refusal have separate review eligibility', () => {
  const runner = createStageRunner();
  const ready = runner.run(find('realization/render-found/harbor'));
  const refusal = runner.run(find('realization/render-unsupported/greenhouse'));
  const interruption = runner.run(find('realization/render-with-empty-text/harbor'));
  const refusalRender = runner.run(find('result_to_reply/select-missing/museum'));
  for (const result of [ready, refusal, interruption, refusalRender]) {
    assert.equal(result.passed, true, result.error);
    assert.equal(result.criteria.length, 18);
    assert.ok(result.criteria.every(({ status }) => ['pass', 'not_applicable'].includes(status)));
    assert.equal(result.execution, undefined);
  }
  assert.deepEqual(ready.subjectiveEligibility, { eligible: true, reason: 'symbolic_checks_passed' });
  assert.deepEqual(refusal.subjectiveEligibility, { eligible: false, reason: 'explicit_negative_output' });
  assert.deepEqual(interruption.subjectiveEligibility, { eligible: false, reason: 'expected_interruption' });
  assert.deepEqual(refusalRender.subjectiveEligibility, { eligible: false, reason: 'explicit_negative_output' });
  const wrongStatus = runner.run({ ...find('realization/render-found/harbor'), status: 'contract' });
  assert.equal(statuses(wrongStatus).actual_output_schema, 'pass');
  assert.equal(statuses(wrongStatus).stage_status, 'fail');
  assert.equal(statuses(wrongStatus).output_cardinality, 'not_reached');
});

test('internal custody and open Result patterns publish observed, distinct criteria', () => {
  const runner = createStageRunner();
  const extraction = runner.run(find('tool_execution/extract-source-losslessness/extract_limit'));
  assert.equal(statuses(extraction).internal_declarations, 'pass');
  assert.equal(statuses(extraction).internal_custody, 'pass');
  const capital = find('plan_refinement/strategy-equivalence/closed-capital-goal');
  const admitted = runner.run(capital);
  assert.equal(statuses(admitted).output_bindings, 'not_applicable');
  assert.equal(statuses(admitted).required_pattern, 'pass');
  assert.equal(statuses(admitted).forbidden_pattern, 'pass');
  assert.deepEqual(admitted.subjectiveEligibility, { eligible: false, reason: 'declared_forbidden_control' });
  const forbidden = runner.run({ ...capital, forbidden: '@bad plan.step goal=$goal method=$method.lookup' });
  assert.equal(statuses(forbidden).required_pattern, 'pass');
  assert.equal(statuses(forbidden).forbidden_pattern, 'fail');
  assert.equal(forbidden.criteria.find(({ id }) => id === 'forbidden_pattern').evidence.witnesses.length, 1);
});
