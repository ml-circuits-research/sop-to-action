import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { directory, fromA6, readCases } from './fixtures.mjs';

assert.deepEqual(process.argv.slice(2), ['--write'], 'Pass --write to freeze the A6 handoffs');
const cases = fromA6();
mkdirSync(directory, { recursive: true });
const expected = new Set(cases.map(row => row.filename));
assert.ok(readdirSync(directory).every(name => expected.has(name)), 'Unrecognized fixture filename');
for (const { filename, document } of cases) writeFileSync(new URL(filename, directory), document);
assert.deepEqual(readCases().map(row => row.document), cases.map(row => row.document));
console.log(JSON.stringify({ turns: cases.length }));
