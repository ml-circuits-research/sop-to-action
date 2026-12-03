import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, formatSop, readVal, writeVal } from '../../../kernel/src/sop.mjs';
import { executeNativeObservations } from '../../src/index.mjs';
import { readCases, inspectA5 } from './fixtures.mjs';
import { type, verifyExecution } from './oracle.mjs';

const fixtures = readCases();

function fixture(name) {
  const row = fixtures.find(row => row.filename === 'sqlite-' + name + '.md');
  assert.ok(row, 'Missing control ' + name);
  return structuredClone(row.wires);
}
function execute(input) {
  const result = executeNativeObservations(input);
  const stats = verifyExecution(input, result);
  return { result, stats };
}
function view(wires) {
  const circuit = new Circuit(wires);
  const [receipt] = circuit.byType(type.receipt);
  return { circuit, receipt, status: field(receipt, 'status'),
    results: circuit.byType(type.value), dispositions: circuit.byType(type.disposition) };
}
function corrupt(input, change) {
  const { result } = execute(input);
  const wires = structuredClone(result.circuit.wires);
  const values = wires.filter(wire => wire.type === type.value);
  const dispositions = wires.filter(wire => wire.type === type.disposition);
  assert.ok(values.length);
  change({ wires, values, dispositions });
  assert.throws(() => verifyExecution(input, view(wires)));
}
function aliases(wires, renamed = wires) {
  const ids = new Map(renamed.map((wire, n) => [wire.id, 'variant.' + (n + 1)]));
  return wires.map(({ id, type, attrs }) => ({
    id: ids.get(id) ?? id, type, attrs: Object.fromEntries(Object.entries(attrs).reverse().map(([slot, terms]) =>
      [slot, terms.toReversed().map(token => {
        const term = readVal(token);
        return term.kind === 'ref' && ids.has(term.v) ? writeVal(ids.get(term.v), 'ref') : token;
      })])),
  })).reverse();
}

test('captured four-edge values reach one scoped candidate-evidence destination without selection', () => {
  const input = fixture('read-multiple-values');
  const { result, stats } = execute(input);
  assert.equal(stats.valueCount, 4);
  assert.equal(stats.multi, 1);
  assert.equal(new Set(result.results.map(row => field(row, 'destination'))).size, 1);
  assert.equal(new Set(result.results.map(row => field(row, 'object'))).size, 4);
});

test('mixed, unknown and absent inputs retain their distinct status and emit only supported values', () => {
  const mixed = execute(fixture('mixed-independent-goals'));
  assert.equal(mixed.result.status, 'mixed');
  assert.equal(mixed.stats.valueCount, 1);
  const unknown = execute(fixture('matched-owner-no-edge'));
  assert.equal(unknown.result.status, 'pending');
  assert.equal(unknown.stats.valueCount, 0);
  for (const status of ['missing_syntax', 'no_licensed_goal']) {
    const row = fixtures.find(({ wires }) => wires.some(wire =>
      wire.type === 'lower.lowering_receipt' && field(wire, 'status') === status));
    assert.ok(row);
    assert.equal(execute(row.wires).result.status, status);
    assert.equal(execute(row.wires).stats.valueCount, 0);
  }
});

test('oracle rejects lost and invented values with inventory edits, duplicate edges and term swaps', () => {
  const input = fixture('read-multiple-values');
  corrupt(input, ({ wires, values, dispositions }) => {
    wires.splice(wires.indexOf(values[0]), 1);
    dispositions[0].attrs.result = dispositions[0].attrs.result.filter(token => token !== '$' + values[0].id);
  });
  corrupt(input, ({ wires, values, dispositions }) => {
    wires.push({ ...values[0], id: 'invented.value' });
    dispositions[0].attrs.result.push('$invented.value');
  });
  corrupt(input, ({ values }) => { values[1].attrs.edge = values[0].attrs.edge; });
  for (const slot of ['subject', 'predicate', 'object', 'source_id', 'evidence', 'edge']) {
    corrupt(input, ({ values }) => {
      const first = values[0].attrs[slot];
      values[0].attrs[slot] = !isDeepStrictEqual(first, values[1].attrs[slot])
        ? values[1].attrs[slot] : [writeVal('changed', readVal(first[0]).kind)];
    });
  }
});

test('oracle rejects wrong obligation, unrelated destination, final answer and side effects', () => {
  const input = fixture('mixed-independent-goals');
  corrupt(input, ({ values, dispositions }) => {
    values[0].attrs.obligation = dispositions.find(row => field(row, 'status') === 'pending').attrs.obligation;
  });
  corrupt(input, ({ values }) => { values[0].attrs.destination = values[0].attrs.invocation; });
  corrupt(input, ({ values }) => { values[0].attrs.result_role = ['final_answer']; });
  for (const type of ['exec.side_effect', 'answer.final']) {
    corrupt(input, ({ wires }) => { wires.push({ id: 'invented.operation', type, attrs: {} }); });
  }
});

test('public admission rejects cross-goal destination and forged descriptor inputs', () => {
  const input = fixture('mixed-independent-goals');
  const destination = input.find(wire => wire.type === 'lower.observation_destination');
  const pending = input.find(wire => wire.type === 'lower.refinement_disposition' && field(wire, 'status') === 'pending');
  destination.attrs.obligation = pending.attrs.obligation;
  assert.throws(() => executeNativeObservations(input));

  const forged = fixture('read-multiple-values');
  const argument = forged.find(wire => wire.type === 'lower.invocation_argument' && wire.attrs.text);
  argument.attrs.text = ['"invented"'];
  assert.throws(() => executeNativeObservations(forged));
});

test('unchanged inputs retry deterministically without mutation', () => {
  const input = fixture('mixed-independent-goals');
  const original = structuredClone(input);
  const first = execute(input).result;
  const second = execute(structuredClone(input)).result;
  assert.deepEqual(input, original);
  assert.equal(formatSop(first.circuit.wires), formatSop(second.circuit.wires));
});

test('renamed and reordered inputs preserve projected values and permit alpha-equivalent outputs', () => {
  const input = fixture('read-multiple-values');
  const original = execute(input);
  const variant = aliases(input);
  inspectA5(variant);
  const renamed = execute(variant);
  assert.equal(renamed.stats.valueCount, original.stats.valueCount);
  assert.deepEqual(renamed.result.results.map(wire => field(wire, 'object')).sort(),
    original.result.results.map(wire => field(wire, 'object')).sort());
  const circuit = view(aliases(original.result.circuit.wires, original.stats.additions)
    .map(wire => input.find(original => original.id === wire.id) ?? wire));
  assert.equal(verifyExecution(input, circuit).valueCount, original.stats.valueCount);
});

test('a missing declared binding and an unsupported operation produce no observation', () => {
  const incomplete = fixture('read-capital');
  const argument = incomplete.find(wire => wire.type === 'lower.invocation_argument' && wire.attrs.text);
  delete argument.attrs.text;
  const missing = execute(incomplete);
  assert.equal(missing.stats.valueCount, 0);
  assert.equal(missing.result.status, 'incomplete');

  const unsupported = fixture('read-capital');
  unsupported.find(wire => wire.type === 'lower.native_signature').attrs.operation = ['unknown_local_operation'];
  const unknown = execute(unsupported);
  assert.equal(unknown.stats.valueCount, 0);
  assert.equal(unknown.result.status, 'unsupported');
});
