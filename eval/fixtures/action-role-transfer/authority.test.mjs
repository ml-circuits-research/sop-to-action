import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst as a, attrValues as values } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { inspectAuthority } from './authority.mjs';

const fixtures = [
  {
    prompt: 'Subtract 6 from 22.',
    syntax: [
      '@action syntax.clause form=imperative verb="Subtract" complement=$object',
      '@object syntax.nominal head="6"',
      '@marker syntax.relation marker="from" from=$action to=$base',
      '@base syntax.nominal head="22"',
    ],
    expected: { family: 'arithmetic', operation: 'subtract', arguments: { left: '22', right: '6' } },
    reply: '16',
  },
  {
    prompt: 'Count “ax” in “axaxax”.',
    syntax: [
      '@action syntax.clause form=imperative verb="Count" complement=$object',
      '@object syntax.nominal head="ax"',
      '@marker syntax.relation marker="in" from=$action to=$base',
      '@base syntax.nominal head="axaxax"',
    ],
    expected: { family: 'text', operation: 'count', arguments: { source: 'axaxax', needle: 'ax' } },
    reply: '3',
  },
];

test('action ownership oracle rejects crossed ports, stale slices, and missing verifier receipts', async () => {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'aligned-mutation-control' } });
  try {
    for (const { prompt, syntax, expected, reply: wanted } of fixtures) {
      const { circuit, reply } = await app.createSession().turn(prompt, { syntaxSopOverride: syntax.join('\n') });
      assert.equal(reply, wanted, expected.family);
      const [goal] = circuit.byType(expected.family === 'arithmetic' ? 'plan.arithmetic_goal' : 'plan.text_goal');
      const includeNativeAnchors = circuit.byType('tool.action_source_anchor').length > 0;
      const inspect = input => inspectAuthority({ turns: [prompt], expected }, input, input.get(goal.id),
        { a, values, includeNativeAnchors });
      const original = inspect(circuit).find(authority => authority.exact);
      assert.ok(original, expected.family);
      const authority = circuit.get(original.id);
      const source = circuit.get(original.ports[0]);
      function edit(id, patch) {
        return new Circuit(circuit.wires.flatMap(wire => wire.id !== id ? [wire]
          : patch ? [{ ...wire, attrs: { ...wire.attrs, ...patch } }] : []));
      }
      const recheck = original.replays[0];
      const [sealedInput] = circuit.byType('ground.application_verified');
      const [anchorProof] = circuit.byType('ground.application_anchor_proof');
      const anchor = circuit.get(a(anchorProof, 'origin'));
      for (const [label, altered] of [
        ['crossed roles', edit(authority.id, { first: authority.attrs.second, second: authority.attrs.first })],
        ['stale source slice', edit(source.id, { start: [String(Number(a(source, 'start')) + 1)] })],
        ['stale whole-turn seal', edit(sealedInput.id, { input_text: ['"Changed input."'] })],
        ['stale owner field seal', edit(anchorProof.id, { owner_value: ['"changed"'] })],
        ['changed original lexical occurrence', edit(anchor.id, { occurrence: ['2'] })],
        ['missing native receipt', edit(original.nativeReceipt, null)],
        ['missing independent recheck receipt', edit(recheck.receipt, null)],
      ]) {
        assert.ok(!inspect(altered).some(candidate => candidate.exact), label);
      }
      assert.deepEqual(inspect(circuit).find(candidate => candidate.exact), original);
    }
  } finally {
    await app.close();
  }
});
