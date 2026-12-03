import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const reference = readFileSync(new URL('../../../docs/wire-reference.md', import.meta.url), 'utf8');

test('wire reference covers the production schema types and slot cardinalities', () => {
  const { validator } = compileWireProgram(null);
  const documented = new Map();
  let slots;

  for (const line of reference.split(/\r?\n/u)) {
    if (line.startsWith('#')) {
      const type = /^### `([\w.]+)`$/u.exec(line)?.[1];
      slots = type && new Map();
      if (type) {
        assert.ok(!documented.has(type), `Duplicate reference section for ${type}`);
        documented.set(type, slots);
      }
      continue;
    }

    const row = /^\| `([\w.]+)` \| ([^|]+?) \|/u.exec(line);
    if (slots && row) {
      const [, key, cardinality] = row;
      assert.ok(!slots.has(key), `Duplicate reference row for ${key}`);
      slots.set(key, cardinality);
    }
  }

  assert.deepEqual([...documented.keys()].sort(), [...validator.types.keys()].sort());
  for (const name of validator.types.keys()) {
    const schema = validator._resolveTypeSpec(name);
    const expected = new Map(schema.exactSlots);
    for (const slot of schema.prefixSlots) expected.set(slot.key, slot);
    const actual = documented.get(name);
    assert.deepEqual([...actual.keys()].sort(), [...expected.keys()].sort(), `Slots for ${name}`);
    for (const [key, slot] of expected) {
      const required = slot.required || slot.present;
      const cardinality = required ? (slot.many ? '1+' : '1') : (slot.many ? '0+' : '0–1');
      assert.equal(actual.get(key), cardinality, `Cardinality of ${name}.${key}`);
    }
  }
});
