import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeWireDefaults } from '../src/core/wire-context.mjs';
import { parseSop } from '../src/core/sop.mjs';

test('shared stage context preserves addresses, ordered slots and the original input', () => {
  const input = parseSop('@request input.wire\n@policy policy.wire marker="with" member=$one member=$two');
  const snapshot = structuredClone(input);
  const defaults = parseSop('@policy policy.wire member=$one member=$two marker="with"\n@other policy.wire');
  const merged = mergeWireDefaults(input, defaults);
  assert.deepEqual(merged.map(wire => wire.id), ['request', 'policy', 'other']);
  assert.equal(merged[1], input[1]);
  assert.deepEqual(input, snapshot);
  assert.deepEqual(mergeWireDefaults(merged, defaults), merged);
  for (const changed of [
    '@policy another.type marker="with" member=$one member=$two',
    '@policy policy.wire marker="with" member=$two member=$one',
    '@policy policy.wire marker="in" member=$one member=$two',
    '@policy policy.wire marker="with" member=$one',
    '@policy policy.wire marker="with" member=$one member=$two extra=true',
  ]) assert.throws(() => mergeWireDefaults(input, parseSop(changed)), /Conflicting stage context wire policy/u);
  assert.throws(() => mergeWireDefaults([...input, input[0]], []), /Duplicate context wire request/u);
});
