import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst as a, attrValues as values } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { inspectIr } from './ir.mjs';

const text = 'What is 42 / (9 - 2)? Answer with only the number.';
const syntax = [
  '@request syntax.clause form=interrogative verb="is" subject=$question complement=$expression',
  '@question syntax.nominal head="What"',
  '@expression syntax.nominal head="42 / (9 - 2)"',
  '@present syntax.clause form=imperative verb="Answer"',
  '@with syntax.relation marker="with" from=$present to=$shape',
  '@shape syntax.nominal head="number" dependent="only" dependent="the"',
].join('\n');

test('the arithmetic oracle preserves exact token intervals, ordered AST edges, and native authority', async () => {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'aligned-oracle-control' } });
  try {
    const { circuit, reply } = await app.createSession().turn(text, { syntaxSopOverride: syntax });
    const [goal] = circuit.byType('plan.arithmetic_goal');
    const expression = circuit.get(a(goal, 'source'));
    const inspect = input => inspectIr({ turns: [text] }, input, expression, goal, { a, values });
    const [original] = inspect(circuit).filter(result => result.ownsChosenGoal);
    assert.equal(reply, '6');
    assert.ok(original?.exact);
    const [unplanned] = inspectIr({ turns: [text] }, circuit, undefined, undefined, { a, values });
    assert.equal(unplanned.id, original.id);
    assert.equal(unplanned.exactSeal, true);
    assert.equal(unplanned.ownsChosenGoal, false);
    const root = circuit.get(original.root);
    const operator = circuit.get(a(root, 'operator'));
    const mapping = circuit.byType('ground.expression_operation').find(wire => a(wire, 'operator') === operator.id);
    const token = circuit.get(a(root, 'token'));
    function copy(id, patch) {
      return new Circuit(circuit.wires.flatMap(wire => wire.id === id
        ? patch ? [{ ...wire, attrs: { ...wire.attrs, ...patch } }] : []
        : [wire]));
    }
    for (const [label, altered] of [
      ['shuffled operands', copy(root.id, { left: root.attrs.right, right: root.attrs.left })],
      ['shifted token extent', copy(token.id, { start: [String(Number(a(token, 'start')) + 1)] })],
      ['crossed operation mapping', copy(mapping.id, { primitive: ['add'] })],
      ['missing native receipt', copy(original.receipt, null)],
      ['wrong sealed expression', copy(original.seal, { request: goal.attrs.parse })],
    ]) {
      assert.ok(!inspect(altered).some(result => result.exact), label);
      assert.deepEqual(inspect(circuit).find(result => result.id === original.id), original, label);
    }
  } finally {
    await app.close();
  }
});
