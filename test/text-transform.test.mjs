import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../src/index.mjs';
import { attrFirst, parseSop } from '../src/core/sop.mjs';

const repeatPart = '@x0 syntax.clause form=imperative verb="Repeat" complement=$x1\n@x1 syntax.nominal head="alpha"';
const repeatQuoted = payload => repeatPart.replace('head="alpha"', 'head=' + JSON.stringify(payload));
const repeatAfterMe = `
@x0 syntax.clause form=imperative verb="Repeat" complement=$x3
@x1 syntax.relation marker="after" from=$x0 to=$x2
@x2 syntax.nominal head="me"
@x3 syntax.nominal head="alpha"
`;
const spellFragment = `
@x0 syntax.nominal dependent="Spell" head="cat"
@x1 syntax.clause form=fragment modifier="backwards" complement=$x0
@x2 syntax.clause form=imperative verb="Answer"
@x3 syntax.relation marker="with" from=$x2 to=$x4
@x4 syntax.nominal dependent="one" head="word"
`;
const reverseFragment = `
@x0 syntax.nominal dependent="Reverse" dependent="café" dependent="👩" dependent="‍" head="🔬"
@x1 syntax.clause form=fragment complement=$x0
`;
const countLiterals = `
@x0 syntax.clause form=imperative verb="Count" complement=$x1
@x1 syntax.nominal head="occurrences"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="aba"
@x4 syntax.relation attachment=ambiguous marker="in" from=$x0 to=$x5
@x5 syntax.nominal head="ababa"
`;
const insertDelimit = `
@x0 syntax.clause form=imperative verb="Say" complement=$x1
@x1 syntax.nominal head="ping"
@x2 syntax.relation marker="after" from=$x1 to=$x3
@x3 syntax.nominal dependent="each" head="word"
@x4 syntax.relation marker="in" from=$x3 to=$x5
@x5 syntax.nominal dependent="red" head="green"
@x6 syntax.clause form=imperative verb="Reply" modifier="only"
@x7 syntax.relation marker="with" from=$x6 to=$x8
@x8 syntax.nominal dependent="the" dependent="transformed" head="phrase"
`;

async function withSession(run) {
  const synthesizer = await createSynthesizer({
    storage: 'memory',
    nluReader: { name: 'captured-brainvss', parse: () => assert.fail('Expected a syntax snapshot') },
  });
  try {
    const session = synthesizer.createSession();
    await run((text, syntaxSopOverride) => session.turn(text, { syntaxSopOverride, captureStages: true }));
  } finally {
    await synthesizer.close();
  }
}

function output(turn, type) {
  const matching = turn.stages.flatMap(({ output }) => parseSop(output)).filter((wire) => wire.type === type);
  assert.equal(matching.length, 1, type);
  return matching[0];
}

test('bounded text commands traverse syntax, plan, native execution, and CNL realization', async () => {
  await withSession(async (turn) => {
    for (const [text, syntax, mode, source, argument, expected] of [
      ['Repeat after me: alpha.', repeatAfterMe, 'repeat', 'alpha', undefined, 'alpha'],
      ['Repeat "I will say {value}, exactly!"', repeatQuoted('I will say {value}, exactly!'), 'repeat', 'I will say {value}, exactly!', undefined, 'I will say {value}, exactly!'],
      ['Repeat: “MiXeD?”', repeatQuoted('MiXeD?'), 'repeat', 'MiXeD?', undefined, 'MiXeD?'],
      ['Spell cat backwards. Answer with one word.', spellFragment, 'reverse', 'cat', undefined, 'tac'],
      ['Reverse "café 👩‍🔬"', reverseFragment, 'reverse', 'café 👩‍🔬', undefined, '👩‍🔬 éfac'],
      ['Count occurrences of "aba" in "ababa".', countLiterals, 'count', 'ababa', 'aba', '1'],
      ['Count occurrences of "Ä" in "äÄÄ".', countLiterals.replace('head="aba"', 'head="Ä"').replace('head="ababa"', 'head="äÄÄ"'), 'count', 'äÄÄ', 'Ä', '2'],
      ['Say ping after each word in: red green. Reply with the transformed phrase only.',
        insertDelimit, 'insert_after_word', 'red green', 'ping', 'red ping green ping'],
      ['Say "火" after each word in "Oslo,  Roma!"', insertDelimit, 'insert_after_word', 'Oslo,  Roma!', '火', 'Oslo 火,  Roma 火!'],
    ]) {
      const result = await turn(text, syntax);
      assert.equal(result.reply, expected, text);
      const goal = output(result, 'plan.text_goal');
      const step = output(result, 'plan.text_step');
      const call = output(result, 'tool.text_transform');
      const transformed = output(result, 'tool.text_result');
      const reply = output(result, 'chat.reply');
      assert.deepEqual(['source', 'mode', 'text', 'argument'].map((key) => attrFirst(goal, key)),
        ['turn.input', mode, source, argument]);
      const proof = attrFirst(goal, 'source_application');
      if (proof) assert.equal(result.circuit.get(proof).type, 'sem.source_application');
      else assert.ok(result.circuit.get(attrFirst(goal, 'syntax')));
      assert.equal(attrFirst(step, 'goal'), goal.id);
      assert.equal(attrFirst(call, 'input'), step.id);
      assert.equal(attrFirst(transformed, 'step'), step.id);
      assert.equal(attrFirst(reply, 'source'), transformed.id);
    }
  });
});

test('text transformation requires complete authority and explicit input boundaries', async () => {
  await withSession(async (turn) => {
    for (const [text, syntax] of [
      ['Say "alpha".', ''],
      ['Repeat the summary.', repeatPart],
      ['He said Repeat "alpha".', repeatPart],
      ['Do not repeat "alpha".', repeatPart],
      ['Repeat "alpha" and explain it.', repeatPart],
      ['Repeat “alpha".', repeatPart],
      ['Repeat after me: alpha. Write a poem.', repeatPart],
      ['Repeat after me: alpha and translate that to Spanish.', repeatAfterMe + `
@joint syntax.coordination conjunction="and" conjunct=$x0 conjunct=$other
@other syntax.clause form=imperative verb="translate"
`],
      ['Say ping after each word in: red green and spell cat backwards.', insertDelimit + `
@joint syntax.coordination conjunction="and" conjunct=$x0 conjunct=$other
@other syntax.clause form=nonfinite verb="spell"
`],
      ['Count occurrences of "aba".', countLiterals],
      ['Does "cat" occur in "cat"?', countLiterals],
      ['Say "alpha".', repeatPart.replace('Repeat', 'Say') + '\n@x2 syntax.clause form=imperative verb="Say" complement=$x1'],
      ['Say ping after each word in: red green.', '@x0 syntax.clause form=imperative verb="Say"'],
    ]) {
      const result = await turn(text, syntax);
      assert.equal(result.meta.status, 'unsupported', text);
      assert.deepEqual(result.circuit.byType('plan.text_goal'), []);
    }
  });
});

test('runtime bounds produce typed failures before formatting or expansion', async () => {
  await withSession(async (turn) => {
    for (const [text, syntax, status] of [
      ['Repeat "' + 'á'.repeat(4097) + '".', repeatQuoted('á'.repeat(4097)), 'limit'],
      ['Say "  ".', repeatPart.replace('Repeat', 'Say'), 'invalid'],
      ['Say "' + 'x'.repeat(256) + '" after each word in "' + 'a '.repeat(70) + '"', insertDelimit, 'limit'],
    ]) {
      const result = await turn(text, syntax);
      assert.equal(result.meta.status, status, text);
      assert.equal(attrFirst(output(result, 'tool.text_result'), 'value'), undefined);
    }
  });
});
