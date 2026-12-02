import assert from 'node:assert/strict';
import test from 'node:test';
import { preflightGraphRules } from '../src/core/graph-rule-preflight.mjs';
import { parseGraphRules } from '../src/core/graph-rules.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';

test('preflight honors extended schemas, open fields, dynamic fields and virtual selectors', () => {
  const schemaValidator = new SchemaValidator();
  schemaValidator.loadSchemaText(`
    @base core.type of=source.base closed=true
    @base.name core.slot of=source.base key=name kind=atom
    @source core.type of=source.record extends=source.base closed=true
    @source.arg core.slot of=source.record key=arg. prefix=true kind=atom
    @target core.type of=source.hint closed=false
  `);
  const stage = {
    name: 'test_extension', inputTypes: new Set(['source.record']), internalTypes: new Set(['source.hint']),
    outputTypes: new Set(),
  };
  const rules = parseGraphRules(`
    @learned.extension graph.rule when="source.record id=?record count.name=1 first.name=?name arg.format=?attribute field.var.attribute=?value" emit="source.hint as=?hint ref.record=?record string.display=?value"
  `);
  assert.doesNotThrow(() => preflightGraphRules(rules, stage, { schemaValidator }));
  const newField = parseGraphRules('@learned.new_field graph.rule when="source.record name=?name" emit="source.hint string.display=?name"');
  assert.throws(() => preflightGraphRules(newField, { ...stage, internalTypes: new Set() }, { schemaValidator }),
    /undeclared write type source\.hint/u);
});

test('fresh emits supply exact required and present fields, while updates can preserve them', () => {
  const schemaValidator = new SchemaValidator();
  schemaValidator.loadSchemaText(`
    @base core.type of=fixture.base closed=true
    @base.owner core.slot of=fixture.base key=owner kind=ref required=true
    @output core.type of=fixture.output extends=fixture.base
    @output.label core.slot of=fixture.output key=label kind=string present=true
    @output.members core.slot of=fixture.output key=members kind=ref many=true required=true
    @output.as core.slot of=fixture.output key=as kind=string required=true
    @output.prefix core.slot of=fixture.output key=extra. prefix=true required=true
  `);
  const stage = {
    name: 'required_output', inputTypes: new Set(), internalTypes: new Set(),
    outputTypes: new Set(['fixture.output']),
  };
  const check = (write) => preflightGraphRules(parseGraphRules(`
    @fixture.production graph.rule
      when="fixture.output id=?owner label=?label"
      collect="fixture.output as=?members"
      ${write}
  `), stage, { schemaValidator });
  const complete = 'emit="fixture.output as=?output ref.owner=?owner words.label=?label refs.members=?members string.as=?label"';
  assert.doesNotThrow(() => check(complete));
  assert.throws(() => check(complete.replace(' words.label=?label', '')),
    /emit\[1\]\.label: required field label is missing/u);
  assert.throws(() => check(complete.replace(' ref.owner=?owner', '')),
    /emit\[1\]\.owner: required field owner is missing/u);
  assert.throws(() => check(complete.replace(' string.as=?label', '')),
    /emit\[1\]\.as: required field as is missing/u);
  assert.doesNotThrow(() => check('update="fixture.output at=?owner string.label=?label"'));
});
