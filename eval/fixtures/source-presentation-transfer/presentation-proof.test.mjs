import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst as a, attrValues as values } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { inspectSource } from '../source-region-transfer/source-proof.mjs';
import { inspectPresentation, inspectSourceProjection } from './presentation-proof.mjs';

const text = 'Count “q” in “qqq”. Reply with only the number.';
const [needleSpan, sourceSpan] = [...text.matchAll(/“([^”]*)”/gu)].map(match => ({
  text: match[1], start: match.index + 1, end: match.index + match[0].length - 1,
}));
const row = {
  turns: [text], format: 'result-only',
  expected: { operation: 'count', source: 'qqq', needle: 'q', result: '3', sourceSpan, needleSpan },
};

test('source projection audits closed source content, the outer suffix, and the native result', async () => {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'presentation-oracle' } });
  try {
    const { circuit, reply } = await app.createSession().turn(text, { syntaxSopOverride: '' });
    assert.equal(reply, '3');
    const [goal] = circuit.byType('plan.text_goal');
    const [step] = circuit.byType('plan.text_step');
    const [result] = circuit.byType('tool.text_result');
    const [chat] = circuit.byType('chat.reply');
    const renderReceipt = circuit.byType('exec.receipt').find(wire =>
      a(wire, 'scope') === 'realization' && values(wire, 'writes').includes(chat.id));
    function inspect(input) {
      const selectedGoal = input.get(goal.id);
      const source = inspectSource(row, input, selectedGoal, { a, values });
      const scope = inspectPresentation(row, input, selectedGoal, source, { a, values });
      return { scope, output: inspectSourceProjection(input, scope, {
        a, values, goal: selectedGoal, step: input.get(step.id), exactResult: input.get(result.id),
        delivered: new Set([result.id]), renderReceipt: input.get(renderReceipt.id), chat: input.get(chat.id),
      }) };
    }
    const original = inspect(circuit);
    const [scope] = original.scope.scopes;
    const [projection] = original.output.projections;
    assert.equal(scope.exact, true);
    assert.equal(original.output.verifiedDelivery, true);
    const modify = (id, attrs) => new Circuit(circuit.wires.flatMap(wire => wire.id !== id ? [wire]
      : attrs ? [{ ...wire, attrs: { ...wire.attrs, ...attrs } }] : []));
    for (const changed of [
      modify(scope.obligation, { item: circuit.get(scope.obligation).attrs.item.slice(1) }),
      modify(goal.id, { source_first: goal.attrs.source_second, source_second: goal.attrs.source_first }),
      modify(projection.invocation, { count: ['2'] }),
      modify(projection.invocation, { unit: ['word'] }),
      modify(projection.id, { value: ['"4"'] }),
      modify(projection.receipt),
      modify(scope.seal),
    ]) {
      assert.equal(inspect(changed).output.verifiedDelivery, false);
    }
    assert.deepEqual(inspect(circuit), original);
  } finally {
    await app.close();
  }
});

test('a verified incompatible shape keeps the exact content out of the reply', async () => {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'presentation-mismatch-oracle' } });
  try {
    const text = 'Repeat “stone yard”. Reply with one word.';
    const sourceText = 'stone yard';
    const start = text.indexOf(sourceText);
    const expected = { operation: 'repeat', source: sourceText, result: sourceText,
      sourceSpan: { text: sourceText, start, end: start + sourceText.length } };
    const row = { turns: [text], format: 'one-word', expected };
    const { circuit, meta, reply } = await app.createSession().turn(text, { syntaxSopOverride: '' });
    assert.equal(meta.status, 'answer_format_unmet');
    assert.notEqual(reply, sourceText);
    const [goal] = circuit.byType('plan.text_goal');
    const [step] = circuit.byType('plan.text_step');
    const [value] = circuit.byType('tool.text_result');
    const [chat] = circuit.byType('chat.reply');
    const renderReceipt = circuit.byType('exec.receipt').find(wire =>
      a(wire, 'scope') === 'realization' && values(wire, 'writes').includes(chat.id));
    assert.equal(a(value, 'value'), sourceText);
    const source = inspectSource(row, circuit, goal, { a, values });
    const content = inspectPresentation(row, circuit, goal, source, { a, values });
    const inspect = (delivered, publicReply = chat) => inspectSourceProjection(circuit, content, {
      a, values, goal, step, exactResult: value, delivered, renderReceipt, chat: publicReply,
    });
    assert.equal(inspect(new Set()).verifiedMismatch, true);
    assert.equal(inspect(new Set([value.id])).verifiedMismatch, false);
    const splicedReply = { ...chat, attrs: { ...chat.attrs, text: [JSON.stringify('Result: ' + sourceText)] } };
    assert.equal(inspect(new Set(), splicedReply).verifiedMismatch, false);
  } finally {
    await app.close();
  }
});
