import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst as a, attrValues as values } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { inspectSource } from './source-proof.mjs';

const text = 'Count “dot” in “dot”.';
const occurrences = [...text.matchAll(/“([^”]*)”/gu)].map(match => ({
  text: match[1], start: match.index + 1, end: match.index + 1 + match[1].length,
}));
const expected = {
  operation: 'count', source: 'dot', needle: 'dot', result: '1',
  sourceSpan: occurrences[1], needleSpan: occurrences[0],
};

test('the source oracle rejects same-value role swaps, stale tape, and missing native receipts', async () => {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'source-oracle-mutation' } });
  try {
    const { circuit, reply } = await app.createSession().turn(text, { syntaxSopOverride: '' });
    assert.equal(reply, expected.result);
    const [goal] = circuit.byType('plan.text_goal');
    assert.ok(goal && !a(goal, 'syntax'));
    const inspect = input => inspectSource({ turns: [text], expected }, input, input.get(goal.id), { a, values });
    const original = inspect(circuit);
    const proof = original.applications.find(application => application.exact);
    assert.ok(proof);
    const scan = original.scans.find(candidate => candidate.id === proof.scan);
    const application = circuit.get(proof.id);
    const [region] = proof.roles.map(id => circuit.get(id));
    const tapeItem = circuit.get(scan.items[0].id);
    const mutate = (id, attrs) => new Circuit(circuit.wires.flatMap(wire => wire.id !== id ? [wire]
      : attrs ? [{ ...wire, attrs: { ...wire.attrs, ...attrs } }] : []));
    for (const changed of [
      mutate(application.id, { first: application.attrs.second, second: application.attrs.first }),
      mutate(region.id, { start: [String(Number(a(region, 'start')) + 1)] }),
      mutate(tapeItem.id, { gap: ['" "'] }),
      mutate(scan.receipt),
      mutate(proof.rechecks[0].receipt),
      mutate(proof.rechecks[0].id),
    ]) {
      assert.equal(inspect(changed).applications.some(application => application.exact), false);
    }
    assert.deepEqual(inspect(circuit), original);
  } finally {
    await app.close();
  }
});

test('the same source task keeps independent provenance with aligned syntax', async () => {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'source-oracle-aligned' } });
  try {
    const syntax = [
      '@action syntax.clause form=imperative verb="Count" complement=$needle',
      '@needle syntax.nominal head="dot"',
      '@marker syntax.relation marker="in" from=$action to=$body',
      '@body syntax.nominal head="dot"',
    ].join('\n');
    const { circuit, reply } = await app.createSession().turn(text, { syntaxSopOverride: syntax });
    const [goal] = circuit.byType('plan.text_goal');
    const evidence = inspectSource({ turns: [text], expected }, circuit, goal, { a, values });
    assert.equal(reply, expected.result);
    const source = evidence.applications.find(application => application.exact);
    assert.ok(source);
    assert.ok(evidence.scans.find(scan => scan.id === source.scan).occurrenceCount > 0);
  } finally {
    await app.close();
  }
});
