import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGraphRules, replayGraphFirings, runGraphProgram } from '../src/core/graph-rules.mjs';
import { preflightGraphRules } from '../src/core/graph-rule-preflight.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrValues, formatSop, parseSop, readVal } from '../src/core/sop.mjs';

const capture = parseGraphRules(`
@seal graph.rule
  when="fixture.source id=?source selected=?field all.field.var.field=?values all.offset=?offsets"
  emit="fixture.proof ref.origin=?source field=?field strings.value=?values atoms.offset=?offsets"
`);
const replay = parseGraphRules(`
@replay graph.rule
  when="fixture.proof origin=?source field=?field all.value=?values all.offset=?offsets"
  when="fixture.source id=?source all.field.var.field=?values all.offset=?offsets"
  emit="fixture.accepted ref.origin=?source"
`);
const source = parseSop('@s fixture.source selected=label label="a b" label="a b" label="火" offset=0 offset=7');

test('dynamic inventory snapshots retain order, duplicate values and scalar encodings', () => {
  const result = runGraphProgram(source, capture);
  const proof = result.wires.find(wire => wire.type === 'fixture.proof');
  assert.deepEqual(attrValues(proof, 'value'), ['a b', 'a b', '火']);
  assert.deepEqual(proof.attrs.value.map(readVal).map(value => value.kind), ['string', 'string', 'string']);
  assert.deepEqual(proof.attrs.offset.map(readVal).map(({ kind, v }) => ({ kind, v })), [{ kind: 'atom', v: '0' }, { kind: 'atom', v: '7' }]);
  assert.deepEqual(parseSop(formatSop([proof])), [proof]);
  assert.deepEqual(replayGraphFirings(source, result.firings), result.wires);
  assert.equal(runGraphProgram(result.wires, replay).wires.filter(wire => wire.type === 'fixture.accepted').length, 1);
});

test('exact ordered replay rejects dropped, appended, substituted and reordered source values', () => {
  const proof = runGraphProgram(source, capture).wires.find(wire => wire.type === 'fixture.proof');
  const original = source[0];
  for (const labels of [original.attrs.label.slice(1), [...original.attrs.label, '"more"'],
    ['"other"', ...original.attrs.label.slice(1)], [...original.attrs.label].reverse()]) {
    const altered = { ...original, attrs: { ...original.attrs, label: labels } };
    assert.equal(runGraphProgram([altered, proof], replay).wires.some(wire => wire.type === 'fixture.accepted'), false);
  }
  const altered = { ...original, attrs: { ...original.attrs, offset: ['0', '8'] } };
  assert.equal(runGraphProgram([altered, proof], replay).wires.some(wire => wire.type === 'fixture.accepted'), false);
});

test('an empty dynamic inventory is distinct from a missing field selector binding', () => {
  const empty = parseSop('@s fixture.source selected=missing');
  const proof = runGraphProgram(empty, capture).wires.find(wire => wire.type === 'fixture.proof');
  assert.deepEqual(attrValues(proof, 'value'), []);
  assert.deepEqual(attrValues(proof, 'offset'), []);
  assert.equal(runGraphProgram([empty[0], proof], replay).wires.some(wire => wire.type === 'fixture.accepted'), true);
  const unbound = parseGraphRules('@bad graph.rule when="fixture.source all.field.var.unbound=?values" emit="fixture.proof strings.value=?values"');
  assert.equal(runGraphProgram(empty, unbound).firings.length, 0);
});

test('preflight recognizes typed list encodings and still checks required output slots', () => {
  const schemaValidator = new SchemaValidator();
  schemaValidator.loadSchemaText(`
@source core.type of=fixture.source closed=true
@selected core.slot of=fixture.source key=selected kind=atom
@source.offset core.slot of=fixture.source key=offset kind=integer many=true
@proof core.type of=fixture.proof closed=true
@origin core.slot of=fixture.proof key=origin kind=ref required=true
@field core.slot of=fixture.proof key=field kind=atom required=true
@value core.slot of=fixture.proof key=value kind=string many=true required=true
@offset core.slot of=fixture.proof key=offset kind=integer many=true
`);
  const stage = { name: 'inventory', inputTypes: new Set(['fixture.source']),
    outputTypes: new Set(['fixture.proof']), internalTypes: new Set() };
  assert.doesNotThrow(() => preflightGraphRules(capture, stage, { schemaValidator }));
  const missing = parseGraphRules('@bad graph.rule when="fixture.source selected=?field" emit="fixture.proof ref.origin=$s field=?field"');
  assert.throws(() => preflightGraphRules(missing, stage, { schemaValidator }), /required field value is missing/u);
});
