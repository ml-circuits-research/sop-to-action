import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst as a, attrValues as values } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { inspectLiteralProof } from './literal-proof.mjs';

const fixtures = [
  {
    prompt: 'Count “ha” in “haha later”.',
    operation: 'count',
    source: 'haha later',
    needle: 'ha',
    reply: '2',
    syntax: [
      '@action syntax.clause form=imperative verb="Count" complement=$needle modifier="later"',
      '@needle syntax.nominal head="ha"',
      '@in syntax.relation marker="in" from=$action to=$source',
      '@source syntax.nominal head="haha"',
    ],
  },
  {
    prompt: 'Repeat: “porch now.”',
    operation: 'repeat',
    source: 'porch now.',
    reply: 'porch now.',
    syntax: [
      '@action syntax.clause form=imperative verb="Repeat" complement=$source modifier="now"',
      '@source syntax.nominal head="porch"',
    ],
  },
];

test('the literal oracle requires exact quoted positions, intact field ownership, and independent receipts', async () => {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'literal-proof-fixtures' } });
  try {
    for (const { prompt, operation, source, needle, reply: expectedReply, syntax } of fixtures) {
      const [first, second] = [...prompt.matchAll(/“([^”]*)”/gu)];
      const span = match => ({ start: match.index + 1, end: match.index + match[0].length - 1 });
      const expected = {
        operation, source, needle, sourceSpans: [span(second ?? first)], needleSpans: second ? [span(first)] : undefined,
      };
      const turn = await app.createSession().turn(prompt, { syntaxSopOverride: syntax.join('\n') });
      assert.equal(turn.reply, expectedReply);
      const { circuit } = turn;
      const [goal] = circuit.byType('plan.text_goal');
      const inspect = input => inspectLiteralProof({ turns: [prompt], expected }, input, input.get(goal.id), { a, values });
      const good = inspect(circuit).find(proof => proof.exact);
      assert.ok(good, operation);
      const sourcePort = circuit.get(good.ports[0].id);
      const supporting = values(sourcePort, 'support');
      assert.ok(supporting.length);
      const supportSpan = circuit.get(supporting[0]);
      const nativeSnapshot = circuit.byType('tool.action_source_anchor').find(wire =>
        a(wire, 'layout') === good.layout && a(wire, 'origin') === supportSpan.id);
      const owner = circuit.get(a(supportSpan, 'source'));
      const field = a(supportSpan, 'field');
      const mutate = (id, attrs) => new Circuit(circuit.wires.flatMap(wire => wire.id !== id ? [wire]
        : attrs ? [{ ...wire, attrs: { ...wire.attrs, ...attrs } }] : []));
      const broken = [
        mutate(sourcePort.id, { start: [String(Number(a(sourcePort, 'start')) + 1)] }),
        mutate(sourcePort.id, { support: [] }),
        mutate(nativeSnapshot.id, { owner_value: ['"unowned"'] }),
        mutate(owner.id, { [field]: ['"unowned"'] }),
        mutate(good.primary),
        mutate(good.rechecks[0].receipt),
        mutate(good.literalClosures[0]),
      ];
      for (const changed of broken) {
        assert.equal(inspect(changed).some(proof => proof.exact), false);
      }
      assert.deepEqual(inspect(circuit).find(proof => proof.exact), good);
    }
  } finally {
    await app.close();
  }
});
