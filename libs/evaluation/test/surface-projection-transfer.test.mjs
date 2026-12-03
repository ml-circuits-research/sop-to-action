import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { createSynthesizer } from '../../../src/index.mjs';

const format = [
  '@format syntax.clause form=imperative verb="Answer"',
  '@relation syntax.relation marker="with" from=$object to=$shape',
];

test('the same surface attachment contract delivers projected arithmetic and literal text', async (t) => {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'surface-transfer-fixture' } });
  t.after(() => app.close());
  for (const [text, syntax, expected] of [
    ['What is 16 + 9? Answer with only the number.', [
      '@what syntax.nominal head="What"',
      '@clause syntax.clause form=interrogative verb="is" subject=$object complement=$what',
      '@object syntax.nominal head="16 + 9"',
      ...format, '@shape syntax.nominal dependent="only" dependent="the" head="number"',
    ], '25'],
    ['Spell cat backwards. Answer with one word.', [
      '@clause syntax.clause form=fragment complement=$object modifier="backwards"',
      '@object syntax.nominal dependent="Spell" head="cat"',
      ...format, '@shape syntax.nominal dependent="one" head="word"',
    ], 'tac'],
  ]) {
    const reply = await app.createSession().turn(text, { syntaxSopOverride: syntax.join('\n') });
    assert.equal(reply.reply, expected);
    const [projected] = reply.circuit.byType('sem.surface_relation');
    assert.equal(attrFirst(projected, 'parser_owner'), 'object');
    assert.equal(attrFirst(projected, 'surface_owner'), 'format');
    assert.equal(attrFirst(projected, 'root'), 'clause');
    assert.equal(attrFirst(projected, 'mode'), 'projected');
    assert.equal(attrFirst(reply.circuit.get('relation'), 'from'), 'object');
    assert.equal(attrFirst(reply.circuit.byType('tool.answer_projection_result')[0], 'status'), 'verified');
  }
});

test('unrelated nominals generate no label work on a dense input', () => {
  const { validator, program: [compiled] } = compileWireProgram(null, 'syntax_to_plan');
  const { stage, registry, limits, defaults } = compiled;
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const unrelated = Array.from({ length: Math.floor(limits.maxFirings / 2) + 20 }, (_, i) =>
    '@extra.' + i + ' syntax.nominal head="Entry ' + i + '"');
  const run = syntax => executeWireStage([
    ...parseSop([...syntax, ...unrelated].join('\n')), ...defaults,
  ], stage, registry, { ...limits, schemas, captureInterruptions: true });
  const typeCount = (result, type) => result.wires.filter(wire => wire.type === type).length;

  const document = run(['@clause syntax.clause form=declarative verb="contains"']);
  assert.equal(document.status, 'quiescent');
  assert.equal(typeCount(document, 'ground.nominal_label_request'), 0);
  assert.equal(typeCount(document, 'ground.nominal_label'), 0);

  const question = run([
    '@clause syntax.clause form=interrogative verb="is" subject=$query complement=$referent',
    '@query syntax.nominal head="What"', '@referent syntax.nominal head="mycelium"',
  ]);
  assert.equal(question.status, 'quiescent');
  assert.equal(typeCount(question, 'ground.nominal_label_request'), 1);
  assert.equal(typeCount(question, 'ground.nominal_label'), 1);
  assert.equal(attrFirst(question.outputs.find(wire => wire.type === 'plan.goal'), 'label'), 'mycelium');
});
