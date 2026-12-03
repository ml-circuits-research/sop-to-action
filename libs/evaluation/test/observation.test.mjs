import assert from 'node:assert/strict';
import test from 'node:test';
import { loadStageCases, readStageCase, writeStageCase } from '../markdown.mjs';
import { captureObservation, promoteObservation } from '../observation.mjs';
import { createStageRunner } from '../runner.mjs';

const cases = loadStageCases();
const draft = cases.find(fixture => fixture.id === 'exploration/choose-capital-method/plan_refinement');
const reference = createStageRunner();
const graph = createStageRunner({ stageStrategies: {
  planning: { id: 'planning.test-graph', program: {
    plan_refinement: { ruleWorlds: ['strategy-fixtures/graph-method.sop'] },
  } },
} });

function approval(candidate) {
  return {
    decision: 'approved', reviewer: 'Unit test fixture reviewer', reviewerKind: 'human',
    reviewedAt: '2026-01-01T12:00:00.000Z',
    fixtureDigest: candidate.fixtureDigest, catalogDigest: candidate.catalogDigest, candidateDigest: candidate.candidateDigest,
  };
}

test('an input-first case with no outputs or checks authored can still run, but cannot be captured', () => {
  const inputOnly = { ...draft, required: undefined, expectation: 'unspecified' };
  const markdown = writeStageCase(inputOnly);
  assert.doesNotMatch(markdown, /## (?:Result|Checks)/u);
  const parsed = readStageCase(markdown);
  const outcome = reference.run(parsed);
  assert.equal(outcome.passed, true, outcome.error);
  assert.equal(outcome.admissibility.requiredMatched, null);
  assert.equal(outcome.criteria.find(({ id }) => id === 'output_cardinality').status, 'not_applicable');
  assert.throws(() => captureObservation({ ...parsed, expectation: 'positive' }, { runner: reference }), /source or content checks/u);
});

test('an approved actual output is recorded as an advisory example without precluding a different valid plan', () => {
  const capture = captureObservation(draft, { runner: reference });
  const reviewed = promoteObservation(draft, capture, approval(capture), { runner: reference });
  const parsed = readStageCase(writeStageCase(reviewed));
  assert.equal(parsed.variants[0].review.candidateDigest, capture.candidateDigest);
  assert.equal(parsed.variants[0].expected, capture.sop);
  const original = reference.run(parsed);
  assert.ok(original.passed && original.admissibility.matchedExamples.length === 1);
  const different = graph.run(parsed);
  assert.ok(different.passed, different.error);
  assert.deepEqual(different.admissibility.matchedExamples, []);
  assert.throws(() => promoteObservation(parsed, capture, approval(capture), { runner: reference }), /already a reviewed example/u);
  assert.throws(() => readStageCase(writeStageCase(reviewed).replace('method=$method.lookup', 'method=$method.graph.capital')),
    /does not match approved candidate digest/u);
});

test('promotion rejects changed fixture, candidate, catalog, and unapproved or mismatched review', () => {
  const capture = captureObservation(draft, { runner: reference });
  const reviewed = approval(capture);
  assert.throws(() => promoteObservation({ ...draft, origin: draft.origin + ' updated' }, capture, reviewed, { runner: reference }),
    /does not match replay: fixtureDigest/u);
  assert.throws(() => promoteObservation(draft, { ...capture, sop: capture.sop + '\n# injected annotation' }, reviewed, { runner: reference }),
    /does not match replay: sop/u);
  assert.throws(() => promoteObservation(draft, capture, reviewed, { runner: graph }), /does not match replay: strategy/u);
  assert.throws(() => promoteObservation(draft, { ...capture, catalogDigest: '0'.repeat(64) }, reviewed, { runner: reference }),
    /does not match replay: catalogDigest/u);
  assert.throws(() => promoteObservation(draft, capture, { ...reviewed, candidateDigest: '0'.repeat(64) }, { runner: reference }),
    /Approval does not match/u);
  assert.throws(() => promoteObservation(draft, capture, { ...reviewed, decision: 'rejected' }, { runner: reference }),
    /Invalid approved example review provenance/u);
});

test('capture requires passing applicable meaning checks and rejects negative controls', () => {
  assert.throws(() => captureObservation({ ...draft, required: draft.required.replace('Finland', 'Sweden') }, { runner: reference }),
    /fails symbolic checks/u);
  assert.throws(() => captureObservation({ ...draft, expectation: 'negative' }, { runner: reference }), /explicitly positive/u);
  const negative = cases.find(fixture => fixture.id === 'exploration/competing-historical-views/syntax_to_semantics');
  assert.equal(reference.run(negative).passed, true);
  assert.throws(() => captureObservation(negative, { runner: reference }), /explicitly positive/u);
  assert.throws(() => captureObservation({ ...draft, required: '@step plan.step status=found' }, { runner: reference }),
    /source or content checks/u);
});
