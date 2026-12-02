import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { preflightGraphRules } from '../src/core/graph-rule-preflight.mjs';
import { parseGraphRules } from '../src/core/graph-rules.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';

const rule = '@learned.arrange graph.rule when="syntax.clause id=?c verb=Arrange form=imperative complement=?object count.negation=0" when="syntax.nominal id=?object head=this" emit="wire.action name=outline ref.source=?c"';
const configure = (source) => createSynthesizer({
  nluStrategy: 'hmm-rules', wireStageRulesSop: { syntax_to_request: source },
});

test('public synthesizer rejects incompatible overlays during construction', async () => {
  const cases = [
    [rule.replace('syntax.nominal id=', 'wire.service id='),
      /Graph rule learned\.arrange in stage syntax_to_request, when\[2\]: unobservable type wire\.service/u],
    [rule.replace('count.negation', 'count.negtaion'),
      /Graph rule learned\.arrange in stage syntax_to_request, when\[1\]\.count\.negtaion: field negtaion is absent from the closed schema for syntax\.clause/u],
    [rule.replace('emit="wire.action', 'unless="text.artifact orign=turn" emit="wire.action'),
      /Graph rule learned\.arrange in stage syntax_to_request, unless\[1\]\.orign: field orign is absent from the closed schema for text\.artifact/u],
    [rule.replace('ref.source=', 'ref.soruce='),
      /Graph rule learned\.arrange in stage syntax_to_request, emit\[1\]\.ref\.soruce: field soruce is absent from the closed schema for wire\.action/u],
    [rule.replace('emit="wire.action', 'emit="chat.reply'),
      /Graph rule learned\.arrange in stage syntax_to_request, emit\[1\]: undeclared write type chat\.reply/u],
  ];
  for (const [source, expected] of cases) await assert.rejects(configure(source), expected);
});

test('a declared overlay passes preflight and realizes an ordinary public artifact', async () => {
  const synth = await configure(rule);
  try {
    const turn = await synth.createSession().turn('Arrange this: Ada found a clock. Ben found a map.');
    assert.equal(turn.meta.status, 'answered');
    assert.equal(turn.reply, '1. Ada found a clock.\n2. Ben found a map.');
    assert.ok(turn.meta.wireStages.find(({ name }) => name === 'syntax_to_request').waves
      .flatMap(({ firings }) => firings).flatMap(({ evidence }) => evidence)
      .some(({ rule: id }) => id === 'learned.arrange'));
  } finally {
    await synth.close();
  }
});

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
