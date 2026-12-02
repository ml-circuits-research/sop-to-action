import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSop } from '../src/core/sop.mjs';
import { executeWaves, replayWaves } from '../src/core/wave-executor.mjs';

const readers = parseSop('@left test.read\n@right test.read');
const [fact] = parseSop('@source data.record value="shared"');

test('independent reads publish a canonical source once and replay the same circuit', () => {
  const registry = new Map([['test.read', { execute: () => ({ publish: [fact] }) }]]);
  for (const input of [readers, [fact, ...readers], [...readers].reverse()]) {
    const run = executeWaves(input, registry);
    assert.equal(run.status, 'quiescent');
    assert.deepEqual(run.wires.filter(({ id }) => id === fact.id), [fact]);
    assert.deepEqual(replayWaves(input, run.waves), run.wires);
  }
});

test('inconsistent observations and exclusive writes still interrupt the full wave', () => {
  const [different] = parseSop('@source data.record value="changed"');
  for (const other of [{ publish: [different] }, { add: [fact] }]) {
    const registry = new Map([['test.read', { execute: (_, node) => node.id === 'left' ? { publish: [fact] } : other }]]);
    const run = executeWaves(readers, registry, { captureInterruptions: true });
    assert.equal(run.status, 'conflict');
    assert.equal(run.diagnostics.conflict.target, fact.id);
    assert.deepEqual(run.wires, readers);
  }
});
