import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { preserveSemanticGoals } from '../../src/index.mjs';
import { digest, readCases as readA3Cases } from '../goal-continuity/fixtures.mjs';
import { verifyContinuity } from '../goal-continuity/oracle.mjs';
import { a3Digest, casesDirectory, name, render } from './fixtures.mjs';
import { controlledA3, controls, openPinnedStore, sqliteDigest } from './sqlite-controls.mjs';

const { values } = parseArgs({ options: { write: { type: 'boolean' } } });
assert.equal(values.write, true, 'Run with --write to regenerate A4 inputs');
const official = readA3Cases().map(fixture => {
  const a3 = preserveSemanticGoals(fixture.wires);
  verifyContinuity(fixture.wires, a3);
  const wires = a3.circuit.wires;
  return { wires, source: { kind: 'official', pool: fixture.item.pool, a3Fixture: fixture.filename,
    a3FixtureDigest: digest(fixture.document), a3Digest: a3Digest(wires) } };
});
assert.equal(official.length, 108);

const store = await openPinnedStore();
let extra;
try {
  extra = controls.map(control => {
    const wires = controlledA3(control, store).circuit.wires;
    return { wires, source: { kind: 'sqlite', control: control.name, sqliteDigest, a3Digest: a3Digest(wires) } };
  });
} finally {
  store.close();
}
const rows = [...official, ...extra];
mkdirSync(casesDirectory, { recursive: true });
const expected = new Set(rows.map(({ source }) => name(source)));
assert.ok(readdirSync(casesDirectory).every(filename => expected.has(filename)), 'Refusing to remove previous fixtures');
for (const { source, wires } of rows) writeFileSync(new URL(name(source), casesDirectory), render(source, wires));
console.log(JSON.stringify({ official: official.length, sqliteControls: extra.length }));
