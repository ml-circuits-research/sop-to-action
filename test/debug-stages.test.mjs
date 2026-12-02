import test from 'node:test';
import assert from 'node:assert/strict';
import { createSynthesizer } from '../src/index.mjs';
import { parseSop, attrFirst } from '../src/core/sop.mjs';
import { formatDebug } from '../demo-chat/debug.mjs';

test('debug retains the executed plan and each candidate tool circuit before mutation', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', strategy: 'ensemble' });
  try {
    const text = 'Extract the dates: The fair opens on June 10, 2020.';
    const plain = await synth.createSession().turn(text);
    const traced = await synth.createSession().turn(text, { captureStages: true });
    assert.equal(plain.stages, undefined);
    assert.equal(traced.reply, plain.reply);
    assert.equal(traced.meta.ensemble.pick.strategy, plain.meta.ensemble.pick.strategy);
    assert.equal(traced.stages[0].sop, traced.nlu.sop);
    assert.equal(traced.stages.at(-1).sop, traced.circuit.toSop());
    assert.ok(traced.stages.some(f => f.scope === 'shared' && f.stage === 'after goal.synthesize'
      && parseSop(f.sop).some(w => w.type === 'plan.goal')));
    for (const { strategy } of traced.meta.ensemble.members) {
      const frames = traced.stages.filter(f => f.scope === strategy);
      const before = frames.find(f => f.stage.startsWith('before text.extract @'));
      const after = frames.find(f => f.stage.startsWith('after text.extract @'));
      const extracted = w => w.type === 'solve.finding' && attrFirst(w, 'kind') === 'extracted_item';
      assert.ok(before && after, strategy);
      assert.ok(!parseSop(before.sop).some(extracted), strategy);
      assert.ok(parseSop(after.sop).some(extracted), strategy);
      assert.equal(formatDebug(traced, String(traced.stages.indexOf(after) + 1)).at(-1), after.sop.trimEnd());
    }
    assert.match(formatDebug(traced).join('\n'), /@reply1 chat\.reply/);
    assert.ok(formatDebug(traced, 'list').every(line => !line.startsWith('@')));
    assert.match(formatDebug(traced, '99999')[0], /Unknown stage/);
  } finally {
    await synth.close();
  }
});
