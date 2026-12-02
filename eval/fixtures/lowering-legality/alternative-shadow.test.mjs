import assert from 'node:assert/strict';
import test from 'node:test';
import { runConstructedPriorityControl } from './alternative-shadow.mjs';

test('both lookups execute when both records exist, and only the literal result can be consumed', async () => {
  const row = await runConstructedPriorityControl();
  assert.deepEqual(row.probes, { exact: { status: 'found', wave: 1 }, fallback: { status: 'found', wave: 1 } });
  assert.equal(row.reply, 'The literal record wins.');
  assert.equal(row.lowering, true);
  assert.equal(row.consumer.verified, true);
  assert.deepEqual(row.mutants.find(mutation => mutation.id === 'swap-consumer'), {
    id: 'swap-consumer', boundary: 'selection', expected: false, baseline: true, accepted: false,
  });
  assert.ok(row.mutants.every(mutation => mutation.baseline && !mutation.accepted));
});
