import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSop, formatSop, readVal, attrFirst, attrValues } from '../src/core/sop.mjs';
import { Circuit } from '../src/core/circuit.mjs';

test('attribute reads use declared own values, including explicit prototype-named attributes', () => {
  const [wire] = parseSop('@record fixture label="value"');
  for (const name of ['constructor', 'toString', '__proto__', 'missing']) {
    assert.deepEqual(attrValues(wire, name), []);
  }
  const inherited = { id: 'inherited', type: 'fixture', attrs: Object.create({ label: ['"inherited"'] }) };
  assert.deepEqual(attrValues(inherited, 'label'), []);
  const explicit = { id: 'explicit', type: 'fixture', attrs: { constructor: ['"declared"'] } };
  assert.deepEqual(attrValues(explicit, 'constructor'), ['declared']);
});

test('SOP Lang v1.1 parser handles # inside atoms, quoted escapes, refs, vars, and repeated keys', () => {
  const input = `
# Leading comment
@k1 k.music.key name="G major" signature=F# chord=G chord=Am
@r1 test.rule subject=why subject=ask target=$k1 var=?x
`;
  const wires = parseSop(input);
  assert.equal(wires.length, 2);
  assert.equal(attrFirst(wires[0], 'signature'), 'F#');
  assert.equal(attrFirst(wires[0], 'name'), 'G major');
  assert.deepEqual(wires[0].attrs.chord, ['G', 'Am']);
  assert.equal(readVal(wires[1].attrs.target[0]).kind, 'ref');
  assert.equal(readVal(wires[1].attrs.var[0]).kind, 'var');
  assert.equal(parseSop(formatSop(wires)).length, 2);
});

test('Circuit fork isolates hypothetical simulations from main Blackboard', () => {
  const c = Circuit.fromSop('@n1 syntax.nominal head="Earth"');
  const forked = c.fork();
  forked.addWire(forked.makeWire('h1', 'hypo.state', { rings: 'true' }));
  assert.equal(c.byType('hypo.state').length, 0);
  assert.equal(forked.byType('hypo.state').length, 1);
});
