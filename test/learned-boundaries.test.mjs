import test from 'node:test';
import assert from 'node:assert/strict';
import { runLearnedBoundaries } from '../eval/diagnostics/learned-boundaries.mjs';
import { Circuit } from '../src/core/circuit.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { compileWireTurn } from '../src/strategies/wire.mjs';

test('two observed boundary repairs execute through normal public wire sessions and frozen replay', async () => {
  const { syntax, plan, combined } = await runLearnedBoundaries();
  assert.deepEqual(syntax.heldout, { total: 5, baselinePass: 3, candidatePass: 5 });
  assert.deepEqual(plan.heldout, { total: 5, baselinePass: 3, candidatePass: 5 });
  assert.deepEqual(syntax.samples, { trainingPositive: 2, trainingNegative: 4, heldoutPositive: 2, heldoutNegative: 3 });
  assert.deepEqual(plan.samples, { trainingPositive: 2, trainingNegative: 3, heldoutPositive: 2, heldoutNegative: 3 });
  assert.match(syntax.sop, /count\.negation=0/);
  assert.match(syntax.sop, /head=\\"this\\"/);
  assert.match(plan.sop, /outline_contract/);

  for (const [boundary, consumer] of [[syntax, 'wire.request.current'], [plan, 'wire.provider.reject']]) {
    for (const { id, label, baseline, candidate, frozenReplayEqual, programChanged, schemaValid } of boundary.cases) {
      assert.ok(frozenReplayEqual && programChanged && schemaValid, id);
      assert.equal(candidate.firstFailure, null, id);
      assert.equal(candidate.writes.length, Number(label === 'positive'), id);
      if (label === 'positive') {
        assert.equal(baseline.firstFailure, boundary.stage, id);
        assert.ok(candidate.writes[0].downstreamRules.includes(consumer), id);
        assert.equal(candidate.artifact, 'pass', id);
      } else {
        assert.equal(candidate.status, baseline.status, id);
        assert.equal(candidate.reply, baseline.reply, id);
      }
    }
  }

  assert.deepEqual(combined.map(({ label, firstFailure, status }) => [label, firstFailure, status]), [
    ['baseline', 'syntax_to_request', 'unsupported'],
    ['syntax-only', 'request_to_plan', 'ambiguous_request'],
    ['plan-only', 'syntax_to_request', 'unsupported'],
    ['both', null, 'answered'],
  ]);
  assert.equal(combined[3].reply, '- Alma opened the library.\n- Noor counted the books.');
  assert.deepEqual(combined.map(({ jobs }) => jobs), [0, 0, 0, 1]);
  assert.equal(combined[3].writes.length, 2);
  assert.equal(combined[3].artifact, 'pass');
});

test('stage overlays are instance-local and replay checks the overlay fingerprint', async () => {
  const stage = 'syntax_to_request';
  const additions = { [stage]: '@test.addition graph.rule when="wire.header text=Unused" emit="wire.ambiguity reason=actions"' };
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  const amended = await createSynthesizer({ nluStrategy: 'hmm-rules', wireStageRulesSop: additions });
  try {
    const input = 'Outline this: The fox moved.';
    const changed = await amended.createSession().turn(input);
    const ordinary = await synth.createSession().turn(input, { captureStages: true });
    const observed = ordinary.meta.wireStages.find(({ name }) => name === stage).program;
    const custom = changed.meta.wireStages.find(({ name }) => name === stage).program;
    assert.deepEqual(custom.ruleWorlds.filter(({ path }) => path.startsWith('overlay:')).map(({ path }) => path), [`overlay:${stage}`]);
    assert.ok(observed.ruleWorlds.every(({ path }) => !path.startsWith('overlay:')));
    assert.equal(changed.reply, ordinary.reply);
    const frame = ordinary.stages.find((entry) => entry.stage.startsWith(`${stage} input`));
    const frozen = Circuit.fromSop(frame.sop);
    const run = compileWireTurn(additions);
    assert.throws(() => run(frozen, { fromStage: stage, expectedPrograms: { [stage]: observed.fingerprint } }), /Wire program changed/);
    assert.throws(() => compileWireTurn({ invocation_to_result: additions[stage] }), /Invalid graph rule overlay/);
    const disallowed = { [stage]: '@test.invalid graph.rule when="wire.header" emit="chat.reply text=Invalid"' };
    assert.throws(() => compileWireTurn(disallowed), /undeclared write type chat.reply/);
  } finally {
    await amended.close();
    await synth.close();
  }
});
