import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { directory, fromA4, readCases } from './fixtures.mjs';

const { values } = parseArgs({ options: { write: { type: 'boolean' } } });
assert.equal(values.write, true, 'Pass --write to freeze new A4 inputs');
const cases = fromA4();
mkdirSync(directory, { recursive: true });
const filenames = new Set(cases.map(row => row.filename));
assert.ok(readdirSync(directory).every(filename => filenames.has(filename)), 'Unrecognized files in the A5 fixture inventory');
for (const { filename, document } of cases) writeFileSync(new URL(filename, directory), document);
assert.deepEqual(readCases().map(row => row.document), cases.map(row => row.document));
console.log(JSON.stringify({ official: 108, sqlite: 14, turns: cases.length }));
