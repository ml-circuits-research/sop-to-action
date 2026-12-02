import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { preflightGraphRules } from '../src/core/graph-rule-preflight.mjs';
import { parseGraphRules } from '../src/core/graph-rules.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { compileWireTurn } from '../src/strategies/wire.mjs';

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

test('installed rule preflight caches by schema validator and invalidates after schema updates', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const validator = synth.schemaValidator;
    const permitsSlot = validator.permitsSlot.bind(validator);
    let calls = 0;
    validator.permitsSlot = (...args) => {
      calls++;
      return permitsSlot(...args);
    };
    assert.doesNotThrow(() => compileWireTurn({}, { schemaValidator: validator }));
    assert.equal(calls, 0);
    assert.throws(() => compileWireTurn({}, { schemaValidator: new SchemaValidator() }), /type syntax\.clause has no SOP schema/u);
    validator.loadSchemaText('@override core.slot of=syntax.clause key=verb kind=string');
    assert.doesNotThrow(() => compileWireTurn({}, { schemaValidator: validator }));
    assert.ok(calls > 0);
  } finally {
    await synth.close();
  }
});

test('ordinary public startup preflights installed companion worlds in an isolated checkout', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 's2a-companions-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, 'sop-to-action');
  const source = new URL('../', import.meta.url);
  const copy = (path) => cpSync(new URL(path, source), join(root, path), { recursive: true });

  for (const path of ['src', 'schemas', 'eval/metrics', 'knowledge/rules/wire', 'knowledge/rules/plan/text-corrections.sop']) copy(path);
  symlinkSync(fileURLToPath(new URL('../soplang-nlu', source)), join(temp, 'soplang-nlu'), 'dir');
  const worlds = join(root, 'knowledge/rules/wire');
  const stages = join(worlds, 'stages.sop');
  const declarations = readFileSync(stages, 'utf8');
  const register = (...files) => writeFileSync(stages, declarations.replace(
    'rule_world=requests.sop', `rule_world=requests.sop ${files.map((name) => `companion_rule_world=${name}`).join(' ')}`,
  ));
  writeFileSync(join(worlds, 'added.sop'), rule);
  const run = (chat = false) => spawnSync(process.execPath, ['--input-type=module', '--eval', `
    import { createSynthesizer } from ${JSON.stringify(pathToFileURL(join(root, 'src/index.mjs')).href)};
    const reader = {
      parse: async () => ({
        engine: 'fixture', valid: true,
        sop: '@clause syntax.clause form=imperative verb="Arrange" complement=$obj\\n@obj syntax.nominal head="this"',
      }),
    };
    const s = await createSynthesizer({ nluReader: reader, factContext: () => [] });
    try {
      ${chat ? 'const turn = await s.createSession().turn("Arrange this: Ada found a clock. Ben found a map."); console.log(turn.reply);' : 'console.log("constructed");'}
    } finally {
      await s.close();
    }
  `], { encoding: 'utf8' });

  register('added.sop');
  const valid = run(true);
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(valid.stdout.trim(), '1. Ada found a clock.\n2. Ben found a map.');

  register('added.sop', 'broken.sop');
  for (const [bad, expected] of [
    [rule.replace('learned.arrange', 'learned.invalid_type').replace('syntax.nominal id=', 'wire.service id='),
      /learned\.invalid_type.*when\[2\].*unobservable type wire\.service.*world broken\.sop/u],
    [rule.replace('learned.arrange', 'learned.invalid_slot').replace('ref.source=', 'ref.soruce='),
      /learned\.invalid_slot.*emit\[1\]\.ref\.soruce.*closed schema for wire\.action.*world broken\.sop/u],
  ]) {
    writeFileSync(join(worlds, 'broken.sop'), bad);
    const invalid = run();
    assert.equal(invalid.status, 1, invalid.stderr);
    assert.equal(invalid.stdout, '');
    assert.match(invalid.stderr, expected);
  }
});
