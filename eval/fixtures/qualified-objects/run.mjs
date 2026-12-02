import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inspect } from './oracle.mjs';
import { controlled } from './controlled.mjs';

const gold = readFileSync(new URL('./panel.json', import.meta.url));
const rows = JSON.parse(gold);
const digest = createHash('sha256').update(gold).digest('hex');
const files = process.argv.slice(2);
if (!files.length) throw new Error('Provide capture JSON paths');

const groups = {
  qualified: row => row.chain?.length > 0,
  bare: row => row.chain?.length === 0,
  supplied: row => Boolean(row.supplied),
  unsupported: row => Boolean(row.unsupported),
};
const keys = ['parserAttachment', 'exactSpan', 'requestPort', 'semanticChain', 'contextProof', 'actChain', 'execution', 'suppliedIsolated', 'controlBlocked'];
const report = files.map(path => {
  const captured = JSON.parse(readFileSync(path));
  const expectedRows = captured.reader === 'controlled-syntax' ? rows.filter(row => controlled.has(row.id)) : rows;
  if (captured.digest !== digest || captured.cases.length !== expectedRows.length) throw new Error('Unexpected panel: ' + path);
  const items = expectedRows.map((row, index) => {
    const item = captured.cases[index];
    if (item.id !== row.id) throw new Error('Unexpected case: ' + item.id);
    return { id: row.id, ...inspect(row, item) };
  });
  const summary = Object.fromEntries(Object.entries(groups).map(([group, member]) => {
    const results = items.filter((_, index) => member(expectedRows[index]));
    const scores = keys.flatMap(key => {
      const applicable = results.filter(item => typeof item[key] === 'boolean');
      return applicable.length ? [[key, { pass: applicable.filter(item => item[key]).length, total: applicable.length }]] : [];
    });
    return [group, Object.fromEntries(scores)];
  }));
  return { path, reader: captured.reader, summary, items };
});
console.log(JSON.stringify(report, null, 2));
