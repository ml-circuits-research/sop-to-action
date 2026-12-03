import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst as a, attrValues as values, parseSop, writeVal } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { inspectObligation } from './obligation.mjs';

const core = [
  '@ask syntax.clause form=interrogative verb="is" subject=$what complement=$math',
  '@what syntax.nominal head="What"',
  '@math syntax.nominal head="13 plus 29"',
];
const number = '@shape syntax.nominal head="number" dependent="only" dependent="the"';
const cases = [
  ['direct', 'What is 13 plus 29? Answer with only the number.', [
    ...core, '@present syntax.clause form=imperative verb="Answer"',
    '@with syntax.relation marker="with" from=$present to=$shape', number,
  ]],
  ['fragment', 'What is 13 plus 29? Only the number.', [
    ...core, '@present syntax.clause form=fragment complement=$shape',
    number.replace('dependent="only"', 'dependent="Only"'),
  ]],
  ['fused', 'What is 13 plus 29? Answer with only the number.', [
    ...core.map(line => line.replace('head="13 plus 29"', 'head="13 plus 29? Answer"')),
    '@with syntax.relation marker="with" from=$math to=$shape attachment=ambiguous', number,
  ]],
];

const additionalCases = [
  ['lookup', 'What is Aster Rise? Answer in one sentence.', [
    '@ask syntax.clause form=interrogative verb="is" subject=$what complement=$label',
    '@what syntax.nominal head="What"',
    '@label syntax.nominal head="Aster Rise"',
    '@present syntax.clause form=imperative verb="Answer"',
    '@in syntax.relation marker="in" from=$present to=$shape',
    '@shape syntax.nominal head="sentence" dependent="one"',
  ], 'one-sentence', 'Aster Rise is a hill.'],
  ['text', 'Spell cat backwards. Answer with one word.', [
    '@ask syntax.clause form=fragment modifier="backwards" complement=$word',
    '@word syntax.nominal dependent="Spell" head="cat"',
    '@present syntax.clause form=imperative verb="Answer"',
    '@with syntax.relation marker="with" from=$present to=$shape',
    '@shape syntax.nominal head="word" dependent="one"',
  ], 'one-word', 'tac'],
  ['only', 'What is 13 plus 29? Reply with the result only.', [
    ...core, '@present syntax.clause form=imperative verb="Reply" modifier="only"',
    '@with syntax.relation marker="with" from=$present to=$shape',
    '@shape syntax.nominal head="result" dependent="the"',
  ], 'result-only', '42'],
];

async function withApp(run) {
  const records = parseSop('@hill kb.record label="Aster Rise" relation=description value="Aster Rise is a hill." source=fixture source_id="fixture:hill"');
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'aligned-control' }, records });
  try {
    await run(app);
  } finally {
    await app.close();
  }
}

function inspect(text, format, circuit) {
  const [chat] = circuit.byType('chat.reply');
  const exactResult = circuit.get(a(chat, 'source'));
  const renderReceipt = circuit.byType('exec.receipt').find(wire =>
    a(wire, 'scope') === 'realization' && values(wire, 'writes').includes(chat.id));
  return inspectObligation({ format, turns: [text] }, circuit, {
    a, values, chat, exactResult, renderReceipt, delivered: new Map([[exactResult.id, exactResult]]),
  });
}

test('the oracle checks direct, fragment and fused owners and each result family', async () => {
  await withApp(async app => {
    for (const [id, text, syntax, format = 'result-only', expected = '42'] of [...cases, ...additionalCases]) {
      const { circuit, reply } = await app.createSession().turn(text, { syntaxSopOverride: syntax.join('\n') });
      const proof = inspect(text, format, circuit);
      assert.equal(reply, expected, id);
      assert.deepEqual(proof.obligations.map(wire => wire.exact), [true], id);
      assert.deepEqual(proof.scopes.map(wire => wire.exact), [true], id);
      assert.ok(proof.verifiedDelivery, id);
    }
  });
});

test('the oracle rejects independently changed projection and origin evidence', async () => {
  await withApp(async app => {
    const [, text, syntax] = cases[0];
    const { circuit } = await app.createSession().turn(text, { syntaxSopOverride: syntax.join('\n') });
    const [invocation] = circuit.byType('tool.verify_answer_projection');
    const [result] = circuit.byType('tool.answer_projection_result');
    const [scope] = circuit.byType('ground.answer_scope');
    const [expression] = circuit.byType('ground.expression');
    const nativeReceipt = circuit.byType('exec.receipt').find(wire => values(wire, 'writes').includes(a(scope, 'region')));
    function edit(target, patch) {
      return new Circuit(circuit.wires.flatMap(wire => wire.id === target.id
        ? patch ? [{ ...wire, attrs: { ...wire.attrs, ...patch } }] : []
        : [wire]));
    }
    for (const [label, altered] of [
      ['mode', edit(invocation, { mode: ['only'], unit: [], count: [] })],
      ['unit', edit(invocation, { unit: ['word'] })],
      ['count', edit(invocation, { count: ['2'] })],
      ['value', edit(result, { value: [writeVal('43', 'string')] })],
      ['planned value', new Circuit(circuit.wires.map(wire => wire.type === 'plan.answer_projection'
        ? { ...wire, attrs: { ...wire.attrs, value: [writeVal('43', 'string')] } } : wire))],
      ['scope kind', edit(scope, { kind: [writeVal('answer.kind.word', 'ref')] })],
      ['foreign expression clause', edit(expression, { source: [writeVal('present', 'ref')] })],
      ['missing region receipt', edit(nativeReceipt, null)],
    ]) {
      assert.equal(inspect(text, 'result-only', altered).verifiedDelivery, false, label);
      assert.ok(inspect(text, 'result-only', circuit).verifiedDelivery, 'original remains valid after ' + label);
    }
    const [, onlyText, onlySyntax] = additionalCases[2];
    const { circuit: only } = await app.createSession().turn(onlyText, { syntaxSopOverride: onlySyntax.join('\n') });
    const [onlyCall] = only.byType('tool.verify_answer_projection');
    const surplusCount = new Circuit(only.wires.map(wire => wire.id === onlyCall.id
      ? { ...wire, attrs: { ...wire.attrs, count: ['1'] } } : wire));
    assert.ok(inspect(onlyText, 'result-only', only).verifiedDelivery);
    assert.equal(inspect(onlyText, 'result-only', surplusCount).verifiedDelivery, false);
  });
});
