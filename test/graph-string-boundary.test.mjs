import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGraphRules, runGraphProgram } from '../src/core/graph-rules.mjs';
import { parseSop } from '../src/core/sop.mjs';
import { preflightGraphRules } from '../src/core/graph-rule-preflight.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';

const rule = parseGraphRules(`
@prefix graph.rule when="data.region text=?prefix length.text=?size end=?size"
  when="data.source id=?source starts_with.text=?prefix"
  emit="proof.prefix ref.source=?source"
`);
const passed = input => runGraphProgram(parseSop(input), rule).wires.some(wire => wire.type === 'proof.prefix');

test('literal prefix and UTF-16 extent bind an exact original region without interpreting its text', () => {
  assert.equal(passed('@region data.region text="A.* 🧪?" end=7\n@source data.source text="A.* 🧪? Extra."'), true);
  for (const input of [
    '@region data.region text="A.* 🧪?" end=6\n@source data.source text="A.* 🧪? Extra."',
    '@region data.region text="B.* 🧪?" end=7\n@source data.source text="A.* 🧪? Extra."',
    '@region data.region text="A.*" end=3\n@source data.source text="Abcdef"',
    '@region data.region text="a.*" end=3\n@source data.source text="A.*"',
    '@region data.region text="A.*" text="A.*" end=3\n@source data.source text="A.*"',
    '@region data.region text="A.*" end=3\n@source data.source text="A.*" text="A.*"',
    '@region data.region end=0\n@source data.source text="A.*"',
  ]) assert.equal(passed(input), false, input);
  assert.equal(passed('@region data.region text="" end=0\n@source data.source text="anything"'), true);
});

test('prefix checks reject list and repeated-value aliases', () => {
  const program = parseGraphRules('@check graph.rule when="data.region all.text=?prefix" '
    + 'when="data.source starts_with.text=?prefix" emit="proof.prefix"');
  assert.equal(runGraphProgram(parseSop('@a data.region text="A"\n@b data.source text="ABC"'), program)
    .wires.some(wire => wire.type === 'proof.prefix'), false);
  const literal = parseGraphRules('@check graph.rule when="data.region all.text=?A" '
    + 'when="data.source starts_with.text=A" emit="proof.prefix"');
  assert.equal(runGraphProgram(parseSop('@a data.region text="ignored"\n@b data.source text="ABC"'), literal)
    .wires.some(wire => wire.type === 'proof.prefix'), true);
});

test('preflight resolves length fields and rejects undeclared or nonscalar projections', () => {
  const schema = new SchemaValidator([]);
  schema.loadSchemaText(`
@data.region core.type of=data.region closed=true
@data.region.text core.slot of=data.region key=text kind=string
@data.region.end core.slot of=data.region key=end kind=integer
@data.source core.type of=data.source closed=true
@data.source.text core.slot of=data.source key=text kind=string
@proof.prefix core.type of=proof.prefix closed=true
@proof.prefix.source core.slot of=proof.prefix key=source kind=ref
`);
  const stage = { name: 'fixture', inputTypes: new Set(['data.region', 'data.source']),
    internalTypes: new Set(), outputTypes: new Set(['proof.prefix']) };
  assert.doesNotThrow(() => preflightGraphRules(rule, stage, { schemaValidator: schema }));
  for (const condition of ['length.missing=0', 'starts_with.all.text=a']) {
    const rules = parseGraphRules('@bad graph.rule when="data.source ' + condition + '" emit="proof.prefix"');
    assert.throws(() => preflightGraphRules(rules, stage, { schemaValidator: schema }), /absent|scalar/u);
  }
});
