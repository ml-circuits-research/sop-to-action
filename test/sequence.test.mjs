import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/runtime/program.mjs';
import { readPool, sampleCases } from '../eval/external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../eval/external/syntax-snapshot.mjs';

test('the saved WildBench parse computes two adjacent difference rows and conditionally projects a quadratic', async () => {
  const snapshot = loadSyntaxSnapshot(new URL('../eval/snapshots/wildbench-10.brainvss.json', import.meta.url));
  const { cases, manifestDigest } = readPool(snapshot.pool);
  const { pool, percent, sampleSeed, nlu } = snapshot;
  const selected = sampleCases(cases, percent, sampleSeed);
  const nluReader = replaySyntaxReader(snapshot, selected, { pool, manifestDigest, percent, sampleSeed, nlu });
  const synthesizer = await createSynthesizer({ storage: 'memory', nluReader });
  try {
    let verified = 0;
    for (const { id, turns } of selected) {
      const session = synthesizer.createSession();
      for (const [i, text] of turns.entries()) {
        const parsed = await nluReader.parse(text);
        if (!id.endsWith('fac44082')) continue;
        verified++;
        const { circuit, reply } = await session.turn(text, { syntaxSopOverride: parsed.sop ?? '' });
        const [result] = circuit.byType('tool.sequence_result');
        const [invocation] = circuit.byType('tool.sequence');
        assert.ok(invocation);
        assert.equal(attrFirst(result, 'invocation'), invocation.id);
        const start = Number(attrFirst(result, 'span_start'));
        const end = Number(attrFirst(result, 'span_end'));
        assert.equal(text[start], '[');
        assert.equal(text[end - 1], ']');
        if (i < 2) {
          const expected = ['31666, 62896, 94126, 125356, 156586', '31230, 31230, 31230, 31230'][i];
          assert.equal(attrFirst(result, 'values'), expected);
          assert.match(reply, /Assuming the samples are one index step apart/);
          assert.ok(reply.includes(expected));
        } else {
          assert.equal(attrFirst(result, 'formula'), 'a(x) = 15615x² − 15179x + 3681');
          assert.equal(attrFirst(result, 'value'), '639045332641981');
          assert.match(reply, /If the constant second difference continues/);
          assert.match(reply, /formula reproduces every supplied value/);
          assert.match(reply, /639045332641981/);
        }
      }
    }
    nluReader.finish();
    assert.equal(verified, 3);
  } finally {
    await synthesizer.close();
  }
});

// Captured BrainVSS syntax for “Rate of change of [10, 5, -5, 1]”.
// The signed third value reaches syntax as an unsigned nominal.
const rate = `
@x0 syntax.nominal head="Rate"
@x1 syntax.relation marker="of" from=$x0 to=$x2
@x2 syntax.nominal head="change"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="10"
@x6 syntax.nominal head="5"
@x8 syntax.nominal head="5"
@x10 syntax.nominal head="1"
@x5 syntax.relation from=$x2 to=$x6
@x7 syntax.relation from=$x2 to=$x8
@x9 syntax.relation from=$x2 to=$x10
@x11 syntax.clause form=fragment complement=$x0
`;

// Captured BrainVSS syntax for “Percentage change of [10, 5, -5, 1]”.
const percentage = `
@x0 syntax.nominal dependent="Percentage" head="change"
@x1 syntax.relation marker="of" from=$x0 to=$x2
@x2 syntax.nominal head="10"
@x4 syntax.nominal head="5"
@x6 syntax.nominal head="5"
@x8 syntax.nominal head="1"
@x3 syntax.relation from=$x0 to=$x4
@x5 syntax.relation from=$x4 to=$x6
@x7 syntax.relation from=$x4 to=$x8
@x9 syntax.clause form=fragment complement=$x0
`;

// Captured BrainVSS structure for “Find the 10th value of the sequence [1, 4, 9, 16].”
const project = (numbers) => `
@x0 syntax.clause form=imperative verb="Find" complement=$x1
@x1 syntax.nominal dependent="the" dependent="10th" head="value"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal dependent="the" head="sequence"
${numbers.map((number, i) => `@x${i + 5} syntax.nominal head="${number}"`).join('\n')}
@x4 syntax.relation from=$x3 to=$x9
@x9 syntax.coordination conjunct=$x5 conjunct=$x6 conjunct=$x7 conjunct=$x8
`;

test('signed samples, percent changes, unsupported rates, and continuation models stay distinct', async () => {
  const synthesizer = await createSynthesizer({ storage: 'memory', nluReader: { name: 'fixture' } });
  const session = synthesizer.createSession();
  try {
    const run = (text, syntaxSopOverride) => session.turn(text, { syntaxSopOverride });
    const result = async (text, syntax) => (await run(text, syntax)).circuit.byType('tool.sequence_result')[0];
    const signed = await result('Rate of change of [10, 5, -5, 1]', rate);
    assert.equal(attrFirst(signed, 'values'), '−5, −10, 6');
    const percent = await result('Percentage change of [10, 5, -5, 1]', percentage);
    assert.equal(attrFirst(percent, 'values'), '−50%, −200%, −120%');
    const zero = await result('Percentage change of [0, 5, -5, 1]', percentage.replace('head="10"', 'head="0"'));
    assert.equal(attrFirst(zero, 'values'), 'undefined, −200%, −120%');

    for (const text of ['Rate of change of [10, 5, -5, 1] each year',
      'Rate of change of [10, foo, 1]', 'Rate of change of [10, 5] and [−5, 1]',
      'Rate of change of [10, 5,, -5, 1]']) {
      const declined = await result(text, rate);
      assert.equal(attrFirst(declined, 'status'), 'sequence_missing_data');
      assert.equal(attrFirst(declined, 'values'), undefined);
    }

    // Actual reader forms distinguish reporting a calculation from requesting it.
    const declarative = rate.replace('form=fragment complement=$x0', 'form=declarative verb="reported" subject=$x0');
    const mentioned = await run('The rate of change [10, 5, 2] was reported in the article.', declarative);
    assert.equal(mentioned.circuit.byType('plan.sequence_goal').length, 0);
    const preceding = await run('[10, 5, -5, 1] rate of change', rate);
    assert.equal(attrFirst(preceding.circuit.byType('tool.sequence_result')[0], 'values'), undefined);
    const distant = await run('Rate of change for a forecast [10, 5, -5, 1]', rate);
    assert.equal(attrFirst(distant.circuit.byType('tool.sequence_result')[0], 'values'), undefined);

    const extrapolated = await result('Find the 10th value of the sequence [1, 4, 9, 16].', project([1, 4, 9, 16]));
    assert.equal(attrFirst(extrapolated, 'value'), '100');
    const irregular = await result('Find the 10th value of the sequence [1, 2, 5, 12].', project([1, 2, 5, 12]));
    assert.equal(attrFirst(irregular, 'status'), 'sequence_no_model');
    assert.equal(attrFirst(irregular, 'value'), undefined);
  } finally {
    await synthesizer.close();
  }
});
