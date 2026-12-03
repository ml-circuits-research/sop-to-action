import assert from 'node:assert/strict';
import test from 'node:test';
import { createSynthesizer } from '../../../src/index.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';

const entity = 'http://www.wikidata.org/entity/';
const capital = 'http://www.wikidata.org/prop/direct/P36';
const syntax = [
  '@question syntax.clause form=interrogative verb="is" subject=$attribute complement=$what',
  '@what syntax.nominal head="What"',
  '@attribute syntax.nominal dependent="the" head="capital"',
  '@entity syntax.nominal head="Alderland"',
  '@relation syntax.relation from=$attribute to=$entity marker="of"',
];
const expectation = [
  ['Washington, D.C.', 'Washington, D.C.'],
  ['“Where next?”', '“Where next?”'],
  ['"Yes!"', '"Yes!"'],
  ['北都。', '北都。'],
  ['St. Paul', 'St. Paul.'],
];

async function answer(t, value, suffix = '', format = []) {
  const app = await createSynthesizer({
    storage: 'memory', nluReader: { name: 'property-punctuation-fixture' },
    edges: parseSop('@edge kb.edge subject="' + entity + 'Q1" predicate="' + capital
      + '" object="' + entity + 'Q2" source=fixture source_id="fixture:edge"'),
    aliases: [[entity + 'Q1', 'Alderland'], [entity + 'Q2', value]],
  });
  t.after(() => app.close());
  return app.createSession().turn('What is the capital of Alderland?' + suffix, {
    syntaxSopOverride: [...syntax, ...format].join('\n'),
  });
}

test('property wrappers respect existing Unicode and quoted terminators and leave the source exact', async (t) => {
  for (const [value, rendered] of expectation) {
    const turn = await answer(t, value);
    assert.equal(turn.reply, 'The capital of Alderland is ' + rendered);
    const [reply] = turn.circuit.byType('chat.reply');
    const statement = turn.circuit.get(attrFirst(reply, 'source'));
    const result = turn.circuit.get(attrFirst(statement, 'result'));
    assert.equal(attrFirst(statement, 'value'), value);
    assert.equal(attrFirst(result, 'value'), value);
    assert.equal(attrFirst(result, 'evidence'), 'edge');
    assert.equal(attrFirst(turn.circuit.byType('session.focus')[0], 'result_id'), result.id);
  }
});

test('an exact result-only answer is not formatted as a property sentence', async (t) => {
  const value = 'Washington, D.C.';
  const turn = await answer(t, value, ' Reply with the result only.', [
    '@present syntax.clause form=imperative verb="Reply" modifier="only"',
    '@marker syntax.relation from=$present to=$shape marker="with"',
    '@shape syntax.nominal dependent="the" head="result"',
  ]);
  assert.equal(turn.reply, value);
  const [reply] = turn.circuit.byType('chat.reply');
  assert.equal(attrFirst(reply, 'template'), 'answer.render_value');
  const source = turn.circuit.get(attrFirst(reply, 'source'));
  assert.equal(source.type, 'tool.result');
  assert.equal(attrFirst(source, 'value'), value);
});
