import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const syntax = {
  factual: [
    '@ask syntax.clause form=interrogative verb="is" subject=$question complement=$topic',
    '@question syntax.nominal head="What"',
    '@topic syntax.nominal head="Aster Rise"',
  ],
  arithmetic: [
    '@ask syntax.clause form=interrogative verb="is" subject=$question complement=$expression',
    '@question syntax.nominal head="What"',
    '@expression syntax.nominal head="13 plus 29"',
  ],
  text: [
    '@ask syntax.clause form=fragment modifier="backwards" complement=$word',
    '@word syntax.nominal dependent="Spell" head="cat"',
  ],
};
const wrapper = (verb, marker, head, dependents, modifier = '') => [
  '@present syntax.clause form=imperative verb=' + JSON.stringify(verb) + modifier,
  '@marker syntax.relation from=$present to=$shape marker=' + JSON.stringify(marker),
  '@shape syntax.nominal head=' + JSON.stringify(head)
    + dependents.map(value => ' dependent=' + JSON.stringify(value)).join(''),
];
const sentence = wrapper('Answer', 'in', 'sentence', ['one']);
const word = wrapper('Answer', 'with', 'word', ['one']);
const resultOnly = wrapper('Reply', 'with', 'result', ['the'], ' modifier="only"');

async function run(text, grammar, records) {
  const app = await createSynthesizer({ storage: 'memory', records: parseSop(records),
    nluReader: { name: 'isolated-grammar' } });
  try {
    return await app.createSession().turn(text, { captureStages: true, syntaxSopOverride: grammar.join('\n') });
  } finally {
    await app.close();
  }
}

const record = (id, value) => '@' + id + ' kb.record label="Aster Rise" relation=description value=' + JSON.stringify(value)
  + ' source=fixture source_id=' + JSON.stringify('fixture:' + id);
const resultWires = (turn, stage) => parseSop(turn.stages.find(value => value.name === stage).output);

test('one projection contract preserves the exact underlying value across three capabilities', async () => {
  for (const [text, grammar, expected, type] of [
    ['What is Aster Rise? Answer in one sentence.', [...syntax.factual, ...sentence], 'Aster Rise is a hill.', 'tool.result'],
    ['What is 13 plus 29? Reply with the result only.', [...syntax.arithmetic, ...resultOnly], '42', 'tool.arithmetic_value'],
    ['Spell cat backwards. Answer with one word.', [...syntax.text, ...word], 'tac', 'tool.text_result'],
  ]) {
    const answer = await run(text, grammar, record('hill', 'Aster Rise is a hill.'));
    assert.equal(answer.reply, expected, text);
    const raw = resultWires(answer, 'tool_execution').find(wire => wire.type === type && attrFirst(wire, 'value') === expected);
    assert.ok(raw, text);
    const verified = resultWires(answer, 'effect_verification').find(wire => wire.type === 'tool.answer_projection_result');
    assert.equal(attrFirst(verified, 'source'), raw.id);
    assert.equal(attrFirst(verified, 'value'), expected);
  }
});

test('presentation preserves missing and ambiguous outcomes and never truncates a long result', async () => {
  for (const [records, expected] of [
    ['', 'missing'],
    [[record('hill', 'Aster Rise is a hill.'), record('district', 'Aster Rise is a district.')].join('\n'), 'ambiguous'],
    [record('hill', 'Aster Rise is a hill. It is open to visitors.'), 'answer_format_unmet'],
  ]) {
    const answer = await run('What is Aster Rise? Answer in one sentence.', [...syntax.factual, ...sentence], records);
    assert.equal(answer.meta.status, expected, answer.reply);
    assert.ok(!resultWires(answer, 'effect_verification').some(
      wire => wire.type === 'tool.answer_projection_result' && attrFirst(wire, 'status') === 'verified'));
  }
});
