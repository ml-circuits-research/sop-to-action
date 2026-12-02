import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBlindReview, selectBlindReview } from '../eval/external/blind-review.mjs';
import { summarizeWireProof, turnWireProof, wireProofLines } from '../eval/metrics/wire-proof.mjs';
import { automaticExternalStrategies, evalStrategies, parseCliArgs } from '../eval/run-eval.mjs';
import { Circuit } from '../src/core/circuit.mjs';

test('unfiltered evaluation follows wire and explicitly retains historical choices', () => {
  const defaults = parseCliArgs([]);
  assert.deepEqual(evalStrategies(defaults.strategies), ['wire']);
  assert.deepEqual(automaticExternalStrategies(defaults), ['wire']);
  assert.deepEqual(automaticExternalStrategies(parseCliArgs(['--strategies', 'all'])), ['wire', 'ensemble']);
  assert.equal(evalStrategies('legacy-all').length, 6);
  assert.deepEqual(evalStrategies('6,wire,ensemble'), ['ensemble', 'wire']);
  assert.deepEqual(automaticExternalStrategies(parseCliArgs(['--cases', 'smoke'])), []);
  assert.deepEqual(automaticExternalStrategies(parseCliArgs(['--no-external'])), []);
  assert.equal(parseCliArgs(['--report-dir', 'reports', '--no-write']).writeArtifacts, false);
  assert.throws(() => parseCliArgs(['--blind-review', '3']), /expects 0, 1 or 2/);
});

test('wire evidence has applicability denominators and follows typed stage outputs', () => {
  assert.equal(turnWireProof({ strategy: 'ensemble' }), null);
  const wireProof = turnWireProof({
    meta: {
      engine: 'wire', status: 'answered', wireStages: [
        { name: 'task_plan', proof: {
          status: 'quiescent', firedInputsReady: true, outputsAttributable: true, replayEqual: true,
          counts: { transfers: 1 }, selectedReply: { status: 'missing' },
          outputLineage: { source: { status: 'attributed', wire: 'source', origins: ['payload'], firings: ['1/plan'], graphRules: ['generate-plan'] } },
        } },
        { name: 'publish_reply', proof: {
          status: 'quiescent', firedInputsReady: true, outputsAttributable: true, replayEqual: true,
          counts: { transfers: 1 },
          selectedReply: { status: 'attributed', wire: 'reply1', origins: ['source'], firings: ['1/reply'] },
        } },
      ],
    },
  });
  assert.deepEqual(wireProof.selectedReply.inputs, ['payload']);
  assert.deepEqual(wireProof.selectedReply.hops.map((hop) => hop.stage), ['publish_reply', 'task_plan']);

  const stalled = turnWireProof({ meta: { engine: 'wire', status: 'blocked', wireStages: [
    { name: 'task_plan', proof: {
      status: 'blocked', firedInputsReady: null, outputsAttributable: null, replayEqual: true,
      diagnostics: { noProgress: true }, selectedReply: { status: 'missing' },
    } },
  ] } });
  const summary = summarizeWireProof([{}, { wireProof }, { wireProof: stalled }]);
  assert.equal(summary.wireTurns, 2);
  assert.equal(summary.turns, 3);
  assert.deepEqual(summary.reply, { selected: 1, attributed: 1 });
  assert.deepEqual(summary.stages.task_plan.checks.firedInputsReady, { passed: 1, measured: 1 });
  assert.deepEqual(summary.stages.task_plan.checks.replayEqual, { passed: 2, measured: 2 });
  assert.equal(summary.stages.task_plan.stalled, 1);
  assert.match(wireProofLines(summary).join('\n'), /Wire turns 2\/3/);
});

test('passing fallback checks remain separate from delivered task results', () => {
  const circuit = Circuit.fromSop(`
@f solve.finding kind=direct_fact text="A grounded result"
@m discourse.move move=answer_primary order=1 finding=$f
@reply1 chat.reply text="A grounded result." moves=$m
  `);
  const answered = turnWireProof({ circuit, reply: 'A grounded result.', meta: { engine: 'wire', status: 'answered' } });
  const unsupported = turnWireProof({ circuit, reply: 'A grounded result.', meta: { engine: 'wire', status: 'unsupported' } });
  const report = summarizeWireProof([
    { wireProof: answered, wireChecks: [{ mode: 'contains', ok: true }] },
    { wireProof: unsupported, wireChecks: [{ mode: 'excludes', ok: true }, { mode: 'max sentences', ok: true },
      { mode: 'finding kind', ok: false }, { mode: 'longer than turn', ok: null }] },
  ]);
  assert.deepEqual(report.taskDelivery, { passed: 1, measured: 2 });
  assert.deepEqual(report.checksByOutcome.unsupported, {
    negative: { passed: 1, measured: 1, unscored: 0 },
    shape: { passed: 1, measured: 1, unscored: 1 },
    positive: { passed: 0, measured: 1, unscored: 0 },
  });
  assert.match(wireProofLines(report).join('\n'), /Task results delivered on 1\/2/);
});

test('optional blind review is capped, deterministic with seed, and hides selection and engine metadata', () => {
  const result = (answer, mismatches) => ({
    transcript: [{ user: 'A request.', assistant: answer,
      checks: Array.from({ length: mismatches }, () => ({ ok: false })), signals: [] }],
  });
  const run = { sampleSeed: 'wire-11', strategy: 'wire', cases: ['id-a', 'id-b', 'id-c'],
    results: { 'id-a': result('One.', 0), 'id-b': result('Two.', 1), 'id-c': result('Three.', 2) } };
  assert.deepEqual(selectBlindReview(run), []);
  assert.throws(() => selectBlindReview(run, 3), /budget/);
  const picks = selectBlindReview(run, 2);
  assert.equal(picks.length, 2);
  assert.notEqual(picks[0].id, picks[1].id);
  assert.equal(picks[0].reason, 'seeded_sample');
  assert.equal(picks[1].reason, 'anomaly_review');
  assert.deepEqual(picks, selectBlindReview({ ...run, cases: [...run.cases].reverse() }, 2));
  const task = buildBlindReview({ ...run, blindReview: picks });
  assert.match(task, /## Case 1/);
  assert.match(task, /> A request\./);
  assert.doesNotMatch(task, /id-[abc]|wire-11|anomaly_review|seeded_sample|Evaluate each/);
});
