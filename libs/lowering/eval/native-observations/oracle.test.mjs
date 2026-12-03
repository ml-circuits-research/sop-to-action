import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, readVal, writeVal } from '../../../kernel/src/sop.mjs';
import { lowerNativeRefinement } from '../../src/index.mjs';
import { directory, readCase, verifyA4 } from './fixtures.mjs';
import { type, verifyLowering } from './oracle.mjs';

const load = filename => readCase(filename, readFileSync(new URL(filename, directory), 'utf8')).wires;
const multi = 'sqlite-read-multiple-values.md';
const mixed = 'sqlite-mixed-independent-goals.md';
const pending = 'sqlite-dependent-scope-blocks-read.md';

function evaluate(filename) {
  const source = load(filename);
  const before = structuredClone(source);
  verifyA4(source);
  const result = lowerNativeRefinement(new Circuit(source));
  const stats = verifyLowering(source, result);
  assert.deepEqual(source, before);
  return { source, result, stats };
}

function view(wires) {
  const circuit = new Circuit(wires);
  const [receipt] = circuit.byType(type.receipt);
  return { circuit, receipt, status: field(receipt, 'status'), invocations: circuit.byType(type.invocation),
    destinations: circuit.byType(type.destination), dispositions: circuit.byType(type.disposition) };
}

function alter(result, operation) {
  const input = structuredClone(result.circuit.wires);
  operation(input);
  return view(input);
}

function argument(wires, name) {
  const port = wires.find(wire => wire.type === type.port && field(wire, 'name') === name);
  return wires.find(wire => wire.type === type.argument && field(wire, 'port') === port.id);
}

test('the pinned multi-value read keeps exact subject, predicate, edge set and local destination', () => {
  const { result, stats } = evaluate(multi);
  assert.equal(result.status, 'lowered');
  assert.equal(stats.values, 4);
  assert.equal(stats.multivalue, 1);
  assert.equal(result.invocations.length, 1);
  const [invocation] = result.invocations;
  const step = result.circuit.get(field(invocation, 'step'));
  assert.equal(field(argument(result.circuit.wires, 'subject'), 'text'), field(step, 'subject'));
  assert.equal(field(argument(result.circuit.wires, 'predicate'), 'text'), field(step, 'predicate'));
  assert.deepEqual(attrValues(argument(result.circuit.wires, 'edges'), 'reference').sort(), attrValues(step, 'edge').sort());
  const [destination] = result.destinations;
  assert.equal(field(destination, 'scope'), field(step, 'scope'));
  assert.equal(field(destination, 'value_demand'), field(step, 'value_demand'));
  assert.equal(field(destination, 'result_role'), 'candidate_evidence');
});

test('the observed goal lowers independently of its pending sibling and a standalone pending turn', () => {
  const { result } = evaluate(mixed);
  assert.equal(result.status, 'mixed');
  assert.equal(result.invocations.length, 1);
  const [lowered, open] = result.dispositions.sort((a, b) => field(a, 'status').localeCompare(field(b, 'status')));
  assert.equal(field(lowered, 'status'), 'lowered');
  assert.equal(field(open, 'status'), 'pending');
  assert.equal(field(open, 'invocation'), undefined);
  const standalone = evaluate(pending).result;
  assert.equal(standalone.status, 'pending');
  assert.equal(standalone.invocations.length, 0);
  const [disposition] = standalone.dispositions;
  assert.equal(field(disposition, 'reason'), field(standalone.circuit.get(field(disposition, 'refinement')), 'reason'));
});

test('corrupt output cannot drop, add, duplicate or rewrite original observation parameters', () => {
  const { source, result } = evaluate(multi);
  const lost = alter(result, wires => argument(wires, 'edges').attrs.reference.pop());
  assert.throws(() => verifyLowering(source, lost), /Lost or invented A4 edge reference/u);
  const extra = alter(result, wires => {
    const step = source.find(wire => wire.type === 'plan.declarative_read_step');
    argument(wires, 'edges').attrs.reference.push('$' + step.id);
  });
  assert.throws(() => verifyLowering(source, extra), /Lost or invented A4 edge reference/u);
  const duplicate = alter(result, wires => {
    const slot = argument(wires, 'evidence').attrs.reference;
    slot[0] = slot[1];
  });
  assert.throws(() => verifyLowering(source, duplicate), /Duplicate A4 evidence reference/u);
  const wrong = alter(result, wires => { argument(wires, 'predicate').attrs.text = ['"wrong predicate"']; });
  assert.throws(() => verifyLowering(source, wrong), /Scalar argument differs/u);
  const missing = alter(result, wires => {
    const invocation = wires.find(wire => wire.type === type.invocation);
    invocation.attrs.argument.pop();
  });
  assert.throws(() => verifyLowering(source, missing), /Lost or invented invocation argument/u);
});

test('corrupt output cannot send a read to a different goal or make a pending sibling executable', () => {
  const { source, result } = evaluate(mixed);
  const pendingDisposition = result.dispositions.find(wire => field(wire, 'status') === 'pending');
  const wrong = alter(result, wires => {
    const destination = wires.find(wire => wire.type === type.destination);
    destination.attrs.obligation = pendingDisposition.attrs.obligation;
  });
  assert.throws(() => verifyLowering(source, wrong), /Destination does not preserve original scope obligation/u);
  const copied = alter(result, wires => {
    const record = wires.find(wire => wire.id === pendingDisposition.id);
    record.attrs.status = ['lowered'];
    record.attrs.invocation = ['$' + result.invocations[0].id];
  });
  assert.throws(() => verifyLowering(source, copied), /changed the eligible or pending A4 disposition/u);
});

test('the public A5 admission refuses cross-owner read steps and injected executable inputs', () => {
  const { source, result } = evaluate(mixed);
  const wrong = structuredClone(source);
  wrong.find(wire => wire.type === 'plan.declarative_read_step').attrs.obligation =
    result.dispositions.find(wire => field(wire, 'status') === 'pending').attrs.obligation;
  assert.throws(() => lowerNativeRefinement(wrong), /owner|scope|invalid|read step/iu);
  const injected = [...source, { id: 'unexpected.execution', type: 'tool.call', attrs: {} }];
  assert.throws(() => lowerNativeRefinement(injected), /invalid|unsupported|unexpected/iu);
  const forged = alter(result, wires => wires.push({ id: 'unexpected.call', type: 'tool.call', attrs: {} }));
  assert.throws(() => verifyLowering(source, forged), /execution, result, answer, or unrelated output/u);
  const fake = alter(result, wires => wires.push({ id: 'unexpected.answer', type: 'lower.invocation_result', attrs: {} }));
  assert.throws(() => verifyLowering(source, fake), /execution, result, answer, or unrelated output/u);
});

function alpha(wires, rename) {
  const names = new Map(wires.map((wire, index) => [wire.id, rename(wire) ? 'renamed.' + String(index + 1) : wire.id]));
  const inverse = new Map([...names].map(([before, after]) => [after, before]));
  const mapped = wires.slice().reverse().map(({ id, type: wireType, attrs }) => ({
    id: names.get(id), type: wireType,
    attrs: Object.fromEntries(Object.entries(attrs).reverse().map(([slot, tokens]) => [slot, tokens.map(token => {
      const value = readVal(token);
      return value.kind === 'ref' ? writeVal(names.get(value.v), 'ref') : token;
    })])),
  }));
  return { mapped, inverse };
}

function normalized(result, original = value => value) {
  return {
    status: result.status,
    dispositions: result.dispositions.map(wire =>
      JSON.stringify([original(field(wire, 'refinement')), field(wire, 'status'), field(wire, 'reason')])).sort(),
    invocations: result.invocations.map(invocation => {
      const { circuit } = result;
      const destination = circuit.get(field(invocation, 'destination'));
      const argumentsForStep = attrValues(invocation, 'argument').map(id => {
        const argument = circuit.get(id);
        const port = circuit.get(field(argument, 'port'));
        return [field(port, 'name'), field(argument, 'text'), attrValues(argument, 'reference').map(original).sort()];
      }).sort(([left], [right]) => left.localeCompare(right));
      return JSON.stringify([original(field(invocation, 'step')), original(field(invocation, 'obligation')),
        original(field(destination, 'scope')), original(field(destination, 'value_demand')), argumentsForStep]);
    }).sort(),
  };
}

test('alpha-renamed, reordered A4 inputs preserve actual joins after public lowering', () => {
  const { source, result } = evaluate(multi);
  const { mapped, inverse } = alpha(source, () => true);
  verifyA4(mapped);
  const renamed = lowerNativeRefinement(mapped);
  verifyLowering(mapped, renamed);
  assert.deepEqual(normalized(renamed, value => inverse.get(value)), normalized(result));
});

test('equivalent reordered lowering artifacts also pass independent verification', () => {
  const { source, result } = evaluate(mixed);
  const base = new Set(source.map(wire => wire.id));
  const { mapped } = alpha(result.circuit.wires, wire => !base.has(wire.id));
  const renamed = view(mapped);
  verifyLowering(source, renamed);
  assert.deepEqual(normalized(renamed), normalized(result));
});
