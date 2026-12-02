import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { induceGraphRules } from '../tools/induce-graph-rules.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { parseGraphRules, runGraphProgram } from '../src/core/graph-rules.mjs';
import { createSynthesizer } from '../src/index.mjs';

const RULE = 'wire.state.identity_question_modifier';

test('the installed modifier rule preserves induction witnesses and rejects the held-out context controls', () => {
  const pack = readFileSync(new URL('../eval/fixtures/rule-induction/identity-modifier-question.sop', import.meta.url), 'utf8');
  const induction = induceGraphRules(pack);
  assert.equal(induction.status, 'unique');
  assert.equal(induction.trainingFits, 1);
  const [{ guards, heldout }] = induction.alternatives;
  assert.ok(guards.includes('clause.count.negation') && guards.includes('clause.count.modifier'));
  assert.deepEqual(heldout.filter(({ ok }) => !ok).map(({ id }) => id),
    ['related_counterfactual', 'quoted_counterfactual']);

  const source = readFileSync(new URL('../knowledge/rules/wire/state-requests.sop', import.meta.url), 'utf8');
  const installed = parseGraphRules(source).filter(({ id }) => id === RULE);
  assert.equal(installed.length, 1);
  const wires = parseSop(pack);
  const indexed = new Map(wires.map((wire) => [wire.id, wire]));
  for (const example of wires.filter(({ type }) => type === 'induction.example')) {
    const input = attrValues(example, 'input').map((id) => indexed.get(id));
    const output = runGraphProgram(input, installed).wires.filter(({ type }) => type === 'wire.state_question');
    const expected = indexed.get(attrFirst(example, 'output'));
    assert.deepEqual(output.map(({ attrs }) => attrs), expected ? [expected.attrs] : [], example.id);
  }
});

for (const [nluStrategy, name] of [['spacy', 'Nora Vega'], ['hmm-rules', 'Pavel Neri']]) {
  test(`${nluStrategy} identity question resolves the session name only for supported grammar`, async () => {
    const synth = await createSynthesizer({ nluStrategy });
    try {
      const chat = synth.createSession();
      await chat.turn(`My name is ${name}.`);
      for (const text of ['WHo am I?', 'Who am I?', 'What is my name?']) {
        const result = await chat.turn(text);
        assert.equal(result.reply, name, text);
        assert.equal(attrFirst(result.circuit.byType('wire.state_query')[0], 'key'), 'user_name', text);
        const rules = result.meta.wireStages.find(({ name: stage }) => stage === 'syntax_to_request').waves
          .flatMap(({ firings }) => firings.flatMap(({ evidence }) => evidence.map(({ rule }) => rule)));
        assert.equal(rules.includes(RULE), nluStrategy === 'spacy' && text === 'WHo am I?', text);
      }

      for (const text of [
        'WHo am i really?', 'WHo am i not?', 'Who is he?', 'Where am I?', '“WHo am i?”', 'WHo am i to you?', 'Who am I with?',
      ]) {
        const result = await chat.turn(text);
        assert.equal(result.circuit.byType('wire.state_query').length, 0, text);
        assert.ok(!result.reply.includes(name), text);
      }
      const isolated = await synth.createSession().turn('WHo am I?');
      assert.equal(isolated.meta.status, 'missing_knowledge');
      assert.ok(!isolated.reply.includes(name));
    } finally {
      await synth.close();
    }
  });
}
