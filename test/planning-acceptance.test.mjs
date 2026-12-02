import assert from 'node:assert/strict';
import test from 'node:test';
import { cases, runPlanningAcceptance, scorePlanningTurn } from '../eval/diagnostics/planning-acceptance.mjs';
import { createSynthesizer } from '../src/index.mjs';

test('public wire planning delivers the independent ordered and desired-result artifacts', async () => {
  const observations = await runPlanningAcceptance();
  assert.deepEqual(observations.map(({ id }) => id), cases.map(({ id }) => id));
  for (const [index, observed] of observations.entries()) {
    const spec = cases[index];
    assert.equal(observed.classification, 'pass', `${spec.id}: ${observed.path.reason}`);
    assert.equal(observed.reply, spec.expected);
    assert.deepEqual(
      observed.path.effects.map(({ requirement }) => requirement).filter(Boolean),
      spec.steps.map(({ tag }) => tag),
    );
  }
});

test('planning acceptance rejects misleading overlap, extra filler and reordered lines', async () => {
  const spec = cases[1];
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory', seed: 101 });
  try {
    const turn = await synth.createSession().turn(`${spec.request}: ${spec.payload}`, { strategyOverride: 'wire' });
    assert.equal(scorePlanningTurn(spec, turn).classification, 'pass');
    for (const reply of [
      'Booking and tickets both mention dates in 2031.',
      `${spec.expected}\nThe hall is upstairs.`,
      '1. Tickets close on March 12, 2031.\n2. Booking opens on February 8, 2031.',
    ]) {
      const score = scorePlanningTurn(spec, { ...turn, reply });
      assert.equal(score.classification, 'incorrect-artifact', reply);
      assert.equal(score.artifactMatches, false);
    }
    const unsupported = scorePlanningTurn(spec, {
      ...turn, reply: spec.expected, meta: { ...turn.meta, status: 'unsupported' },
    });
    assert.equal(unsupported.classification, 'unsupported');
    assert.equal(unsupported.artifactMatches, true);
    assert.equal(unsupported.path.ok, false);
  } finally {
    await synth.close();
  }
});

test('correct text and visible plan rows cannot replace a witnessed publication or upstream effect', async () => {
  const spec = cases[0];
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory', seed: 101 });
  try {
    const turn = await synth.createSession().turn(`${spec.request}: ${spec.payload}`, { strategyOverride: 'wire' });
    const good = scorePlanningTurn(spec, turn);
    assert.equal(good.classification, 'pass', good.path.reason);

    for (const id of [good.path.reply, good.path.effects[0].artifact]) {
      const meta = structuredClone(turn.meta);
      const writer = meta.wireStages.flatMap((stage) => stage.waves)
        .flatMap((wave) => wave.firings)
        .findLast(({ receipt }) => receipt?.attrs?.writes?.includes(id));
      writer.receipt.attrs.writes = writer.receipt.attrs.writes.filter((wire) => wire !== id);
      const bad = scorePlanningTurn(spec, { ...turn, meta });
      assert.equal(bad.classification, 'unwitnessed-path', id);
      assert.equal(bad.artifactMatches, true);
      assert.equal(bad.path.ok, false);
    }
  } finally {
    await synth.close();
  }
});

test('planning acceptance forwards the selected brainVSS reader to the public synthesizer', async () => {
  let closed = false;
  const observations = await runPlanningAcceptance({
    reader: 'brainvss',
    create: async (options) => {
      assert.equal(options.nluStrategy, 'brainvss');
      return {
        nluEngine: 'brainvss',
        createSession: () => ({
          turn: async (_prompt, options) => {
            assert.equal(options.strategyOverride, 'wire');
            return { reply: 'Unsupported.', meta: { status: 'unsupported' } };
          },
        }),
        close: async () => { closed = true; },
      };
    },
  });
  assert.equal(observations.length, cases.length);
  assert.ok(observations.every(({ reader }) => reader === 'brainvss'));
  assert.equal(closed, true);
});
