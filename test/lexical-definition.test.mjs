import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { buildPack } from '../tools/knowledge/build.mjs';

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

test('direct definition and description requests keep their distinct relations in memory and SQLite', async (t) => {
  const rows = [
    '@gloss kb.record label="osmosis" relation=kind_definition value="diffusion through a semipermeable membrane" source=wordnet31 source_id="fixture:gloss"',
    '@article kb.record label="osmosis" relation=description value="Experiments often use osmosis." source=simplewiki source_id="fixture:article"',
    '@article.only kb.record label="diffusion" relation=description value="A classroom demonstration used diffusion." source=simplewiki source_id="fixture:article-only"',
  ];
  const dir = mkdtempSync(join(tmpdir(), 'sop-definition-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const lexicalShard = join(dir, 'lexical.sop.gz');
  const descriptionShard = join(dir, 'descriptions.sop.gz');
  const path = join(dir, 'records.sqlite');
  writeFileSync(lexicalShard, gzipSync(rows[0]));
  writeFileSync(descriptionShard, gzipSync(rows.slice(1).join('\n')));
  await buildPack(path, [lexicalShard, descriptionShard]);

  for (const store of [{ storage: 'memory', records: parseSop(rows.join('\n')) }, { storage: 'sqlite', sqlitePath: path }]) {
    await t.test(store.storage, async (subtest) => {
      const synth = await createSynthesizer({ ...store, nluReader: { name: 'definition-fixture' } });
      subtest.after(() => synth.close());
      const modal = '@request syntax.clause form=interrogative auxiliary="could" verb="define" subject=$listener complement=$term\n@listener syntax.nominal head="you"';
      for (const [text, clause, term, relation, evidence] of [
        ['Could you define osmosis?', modal, 'osmosis', 'kind_definition', 'gloss'],
        ['Define osmosis.', '@request syntax.clause form=imperative verb="Define" complement=$term', 'osmosis', 'kind_definition', 'gloss'],
        ['Describe osmosis.', '@request syntax.clause form=imperative verb="Describe" complement=$term', 'osmosis', 'description', 'article'],
        ['Could you define diffusion?', modal, 'diffusion', 'kind_definition', null],
        ['“Could you define osmosis?”', modal, 'osmosis', null, null],
        ['You could define osmosis.', modal.replace('form=interrogative', 'form=declarative'), 'osmosis', null, null],
      ]) {
        const syntaxSopOverride = clause + '\n@term syntax.nominal head=' + JSON.stringify(term);
        const turn = await synth.createSession().turn(text, { syntaxSopOverride });
        assert.equal(turn.meta.status, relation ? evidence ? 'found' : 'missing' : 'unsupported', text);
        const [lookup] = turn.circuit.byType('tool.result');
        assert.equal(attrFirst(lookup, 'relation'), relation ?? undefined, text);
        assert.deepEqual(attrValues(lookup, 'evidence'), evidence ? [evidence] : [], text);
        if (evidence === 'gloss') assert.equal(turn.reply, 'diffusion through a semipermeable membrane', text);
        if (evidence === 'article') assert.equal(turn.reply, 'Experiments often use osmosis.', text);
      }
    });
  }
});
