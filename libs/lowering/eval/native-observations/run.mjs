import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { attrFirst as field } from '../../../kernel/src/sop.mjs';
import { lowerNativeRefinement } from '../../src/index.mjs';
import { cohortHash, fromA4, readCases, verifyA4 } from './fixtures.mjs';
import { type, verifyLowering } from './oracle.mjs';
import { writePacket } from './packet.mjs';

const { values } = parseArgs({ options: { 'verify-source': { type: 'boolean' }, packet: { type: 'boolean' } } });
const sourceVerified = Boolean(values['verify-source'] || values.packet);
const fixtures = readCases();
assert.equal(fixtures.length, 122);
if (sourceVerified) {
  const expected = fromA4();
  assert.deepEqual(fixtures.map(row => [row.filename, row.document]), expected.map(row => [row.filename, row.document]),
    'Frozen A5 fixture differs from its published and independently checked A4 source');
}
const sum = () => ({
  turns: 0, a4Statuses: {}, a5Statuses: {}, refinements: 0, dispositions: { lowered: 0, pending: 0, unsupported_method: 0 },
  invocations: 0, arguments: 0, destinations: 0, evidenceValues: 0, multivalueInvocations: 0, pendingReasons: {},
});
const summary = { official: sum(), sqlite: sum() };
const byPool = Object.fromEntries(['arc', 'ifeval', 'mtbench'].map(pool => [pool, sum()]));
const controls = {};
const sample = [];
const pins = new Set();
const hash = createHash('sha256');
const bump = (values, key, count = 1) => { values[key] = (values[key] ?? 0) + count; };

for (const entry of fixtures) {
  const { filename, document, source, wires } = entry;
  try {
    const original = structuredClone(wires);
    const a4 = verifyA4(wires);
    const result = lowerNativeRefinement(wires);
    const stats = verifyLowering(original, result);
    assert.deepEqual(wires, original, 'Public A5 mutated its input');
    const argumentsCount = stats.additions.filter(wire => wire.type === type.argument).length;
    assert.equal(stats.values, a4.edgeJoins, 'A5 changed the number of observed A4 edge joins');
    assert.equal(result.invocations.length, a4.steps, 'A5 changed the observed A4 read inventory');
    const buckets = source.kind === 'official' ? [summary.official, byPool[source.pool]] : [summary.sqlite];
    for (const report of buckets) {
      report.turns++;
      bump(report.a4Statuses, stats.originalStatus);
      bump(report.a5Statuses, stats.status);
      report.refinements += a4.obligations;
      for (const disposition of result.dispositions) bump(report.dispositions, field(disposition, 'status'));
      report.invocations += result.invocations.length;
      report.arguments += argumentsCount;
      report.destinations += result.destinations.length;
      report.evidenceValues += stats.values;
      report.multivalueInvocations += stats.multivalue;
      for (const [reason, count] of Object.entries(stats.pendingReasons)) bump(report.pendingReasons, reason, count);
    }
    if (source.kind === 'sqlite') {
      pins.add(source.sqliteDigest);
      controls[filename.slice(7, -3)] = { a4: stats.originalStatus, a5: stats.status,
        invocations: result.invocations.length, evidenceValues: stats.values, pendingReasons: stats.pendingReasons };
    }
    hash.update(filename).update('\0').update(document).update('\0');
    if (values.packet) sample.push({ ...entry, result, stats });
  } catch (error) {
    throw new Error(filename + ': ' + error.message, { cause: error });
  }
}
assert.equal(summary.official.turns, 108);
assert.equal(summary.sqlite.turns, 14);
assert.ok(Object.values(byPool).every(pool => pool.turns === 36));
assert.equal(pins.size, 1, 'All controlled observations must use the same pinned SQLite release');
const receipt = { a4FixtureSha256: cohortHash, fixtureSha256: hash.digest('hex'), sqliteSha256: [...pins][0],
  sourceVerified, summary, byPool, controls };
if (values.packet) {
  execFileSync(process.execPath, ['--test', fileURLToPath(new URL('oracle.test.mjs', import.meta.url))]);
  console.error(JSON.stringify(writePacket(sample, receipt)));
}
console.log(JSON.stringify(receipt, null, 2));
