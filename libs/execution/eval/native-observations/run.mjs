import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { attrFirst as field, formatSop } from '../../../kernel/src/sop.mjs';
import { executeNativeObservations } from '../../src/index.mjs';
import { a5Pin, sqlitePin, fromA5, inspectA5, inventoryHash, readCases } from './fixtures.mjs';
import { verifyExecution } from './oracle.mjs';
import { writePacket } from './packet.mjs';

const { values } = parseArgs({ options: { 'verify-source': { type: 'boolean' }, packet: { type: 'boolean' } } });
const sourceVerified = Boolean(values['verify-source'] || values.packet);
const cases = readCases();
assert.equal(cases.length, 122);
const fixtureSha256 = inventoryHash(cases);
assert.equal(fixtureSha256, 'ba17d423599674409efe6a19966887237a48e6a0a95e03368c89cbad8de8aec8');
if (sourceVerified) {
  assert.deepEqual(cases.map(({ filename, document }) => ({ filename, document })), fromA5(),
    'Frozen execution cases differ from their A5 handoffs');
}
const bucket = () => ({ turns: 0, a5: {}, a6: {}, dispositions: {}, admitted: 0, projected: 0, values: 0,
  multiValueInvocations: 0, pendingReasons: {}, repeatChecks: 0 });
const report = { official: bucket(), sqlite: bucket() };
const byPool = Object.fromEntries(['arc', 'ifeval', 'mtbench'].map(pool => [pool, bucket()]));
const sample = [];
const output = createHash('sha256');
const increment = (counts, key) => { counts[key] = (counts[key] ?? 0) + 1; };
for (const entry of cases) {
  const { filename, source, wires } = entry;
  try {
    const snapshot = structuredClone(wires);
    const upstream = inspectA5(wires);
    const result = executeNativeObservations(wires);
    const stats = verifyExecution(snapshot, result);
    assert.deepEqual(wires, snapshot, 'Execution changed frozen input');
    assert.equal(stats.projected, upstream.invocations);
    assert.equal(stats.valueCount, upstream.values);
    assert.equal(stats.multi, upstream.multivalue);
    const repeated = executeNativeObservations(structuredClone(snapshot));
    assert.equal(formatSop(repeated.circuit.wires), formatSop(result.circuit.wires), 'Retry changed execution circuit');
    verifyExecution(snapshot, repeated);
    const buckets = source.kind === 'official' ? [report.official, byPool[source.pool]] : [report.sqlite];
    for (const counts of buckets) {
      counts.turns++;
      counts.repeatChecks++;
      counts.admitted += upstream.invocations;
      counts.projected += stats.projected;
      counts.values += stats.valueCount;
      counts.multiValueInvocations += stats.multi;
      increment(counts.a5, upstream.status);
      increment(counts.a6, result.status);
      for (const disposition of result.dispositions) {
        const status = field(disposition, 'status');
        increment(counts.dispositions, status);
        if (status === 'pending') increment(counts.pendingReasons, field(disposition, 'reason'));
      }
    }
    output.update(filename).update('\0').update(formatSop(stats.additions)).update('\0');
    if (values.packet) sample.push({ ...entry, result, stats });
  } catch (cause) {
    throw new Error(filename + ': ' + cause.message, { cause });
  }
}
assert.equal(report.official.turns, 108);
assert.equal(report.sqlite.turns, 14);
assert.ok(Object.values(byPool).every(pool => pool.turns === 36));
assert.ok(report.sqlite.projected > 0 && report.sqlite.multiValueInvocations > 0);
const receipt = { a5FixtureSha256: a5Pin, sqliteSha256: sqlitePin, fixtureSha256,
  projectionSha256: output.digest('hex'), sourceVerified, report, byPool };
if (values.packet) {
  execFileSync(process.execPath, ['--test', fileURLToPath(new URL('oracle.test.mjs', import.meta.url))]);
  console.error(JSON.stringify(writePacket(sample, receipt)));
}
console.log(JSON.stringify(receipt, null, 2));
