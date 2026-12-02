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
