import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/runtime/program.mjs';

const source = 'Due to the fact that train 8 is delayed, we will wait until a later time. In order to help, ping Ada. '
  + 'Put the events in order to satisfy the exercise. “Due to the fact that” is quoted.';
const shortened = 'Because train 8 is delayed, we will wait until later. To help, ping Ada. '
  + 'Put the events in order to satisfy the exercise. “Due to the fact that” is quoted.';

test('concision applies only contiguous licensed replacements to the independently admitted passage', async (t) => {
  const app = await createSynthesizer({ storage: 'memory' });
  t.after(() => app.close());
  for (const directive of ['Make this more concise', 'Rewrite this concisely', 'Rewrite this to be more concise']) {
    const input = directive + ': ' + source;
    const result = await app.createSession().turn(input);
    assert.equal(result.meta.status, 'edit_partial', directive);
    assert.equal(result.reply, 'I revised the expressions I could match:\n\n' + shortened);
    const [passage] = result.circuit.byType('turn.passage');
    assert.equal(attrFirst(passage, 'text'), source);
    assert.equal(input.slice(Number(attrFirst(passage, 'start')), Number(attrFirst(passage, 'end'))), source);
    const [goal] = result.circuit.byType('plan.edit_goal');
    assert.equal(attrFirst(goal, 'requirement'), 'concision');
    assert.equal(attrFirst(goal, 'passage'), passage.id);
    const [edited] = result.circuit.byType('tool.edit_result');
    const spans = attrValues(edited, 'span').map(id => result.circuit.get(id));
    assert.equal(spans.length, 3);
    let reconstructed = '';
    let cursor = 0;
    for (const span of spans) {
      const start = Number(attrFirst(span, 'start')), end = Number(attrFirst(span, 'end'));
      const original = attrFirst(span, 'original'), replacement = attrFirst(span, 'replacement');
      assert.equal(attrFirst(span, 'passage'), passage.id);
      assert.equal(source.slice(start, end), original);
      assert.ok(start >= cursor && replacement.length < original.length);
      reconstructed += source.slice(cursor, start) + replacement;
      cursor = end;
    }
    assert.equal(reconstructed + source.slice(cursor), shortened);
  }
});

test('concision leaves opaque and ambiguous wording alone and declines unsupported constraints', async (t) => {
  const app = await createSynthesizer({ storage: 'memory' });
  t.after(() => app.close());
  const unchanged = 'Put the events in order to satisfy the exercise. “Due to the fact that” is quoted.';
  const noEdit = await app.createSession().turn('Make this more concise: ' + unchanged);
  assert.equal(noEdit.meta.status, 'edit_unchanged');
  assert.equal(attrFirst(noEdit.circuit.byType('tool.edit_result')[0], 'text'), unchanged);
  assert.equal(noEdit.circuit.byType('tool.edit_span').length, 0);
  for (const directive of [
    'Make this more concise in 20 words',
    'Make this concise and formal',
    'Rewrite this to be more concise for children',
    'Do not make this more concise',
    'Make this less concise',
  ]) {
    const result = await app.createSession().turn(directive + ': ' + source);
    assert.equal(result.meta.status, 'unsupported', directive);
    assert.equal(result.circuit.byType('tool.edit_scan').length, 0, directive);
  }
});
