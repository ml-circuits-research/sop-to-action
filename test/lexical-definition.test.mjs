import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const definition = 'the percentage rate of change in the price level';
const records = parseSop([
  '@definition kb.record label="Inflation rate" relation=kind_definition value="' + definition + '" source=fixture source_id="fixture:definition"',
  '@description kb.record label="Inflation rate" relation=description value="The inflation rate was high last year." source=fixture source_id="fixture:description"',
].join('\n'));

function syntax(term = 'dependent="Inflation" head="rate"') {
  return [
    '@request syntax.clause form=interrogative auxiliary="does" verb="mean" subject=$term complement=$question',
    '@question syntax.nominal head="What"',
    '@term syntax.nominal ' + term,
  ].join('\n');
}

test('a meaning question traces its lexical definition to its governed surface subject', async (t) => {
  const synth = await createSynthesizer({ storage: 'memory', records, nluReader: { name: 'lexical-definition-fixture' } });
  t.after(() => synth.close());
  const text = 'What does Inflation rate mean?';
  const turn = await synth.createSession().turn(text, { syntaxSopOverride: syntax(), captureStages: true });
  assert.equal(turn.reply, definition);
  const [goal] = turn.circuit.byType('plan.goal');
  const proof = turn.circuit.get(attrFirst(goal, 'definition'));
  assert.equal(proof.type, 'sem.definition_question');
  assert.equal(attrFirst(goal, 'relation'), 'kind_definition');
  assert.equal(attrFirst(goal, 'label'), 'Inflation rate');
  assert.equal(attrFirst(proof, 'target'), 'term');
  assert.equal(attrFirst(proof, 'clause'), 'request');
  assert.equal(attrFirst(proof, 'turn'), 'turn.input');
  assert.equal(attrFirst(proof, 'policy'), 'definition.mean');
  const phrase = turn.circuit.get(attrFirst(proof, 'phrase'));
  const source = (wire) => text.slice(Number(attrFirst(wire, 'start')), Number(attrFirst(wire, 'end')));
  assert.equal(source(phrase), attrFirst(goal, 'label'));
  assert.equal(attrFirst(phrase, 'role'), 'subject');
  const clauseSpans = ['question_span', 'auxiliary_span', 'verb_span'].map(slot => turn.circuit.get(attrFirst(proof, slot)));
  assert.deepEqual(clauseSpans.map(source), ['What', 'does', 'mean']);
  const [result] = turn.circuit.byType('tool.result');
  assert.deepEqual(attrValues(result, 'evidence'), ['definition']);
});

test('meaning questions need aligned clause words and the complete, unqualified subject', async (t) => {
  const synth = await createSynthesizer({ storage: 'memory', records, nluReader: { name: 'lexical-definition-fixture' } });
  t.after(() => synth.close());
  const extra = '\n@in syntax.relation marker="in" from=$request to=$qualifier\n@qualifier syntax.nominal head="economics"';
  for (const [text, syntaxSopOverride] of [
    ['What does Inflation rate mean in economics?', syntax() + extra],
    ['What does Inflation rate mean in economics?', syntax()],
    ['What does Inflation rate mean? Reply in five words.', syntax()],
    ['What, does Inflation rate mean?', syntax()],
    ['“What does Inflation rate mean?”', syntax()],
    ['What does Inflation rate mean?', syntax().replace('subject=$term complement=$question', 'complement=$term subject=$question')],
    ['What does interest rate mean?', syntax()],
    ['What does it mean?', syntax('head="it"')],
    ['What does This mean?', syntax('head="This"')],
  ]) {
    const turn = await synth.createSession().turn(text, { syntaxSopOverride });
    assert.equal(turn.meta.status, 'unsupported', text);
    assert.deepEqual(turn.circuit.byType('sem.definition_question'), [], text);
    assert.deepEqual(turn.circuit.byType('tool.lookup'), [], text);
  }
});
