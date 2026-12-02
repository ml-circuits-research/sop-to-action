import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const records = parseSop([
  '@exact kb.record label="the origins of the Silk Road" relation=description value="Trade routes developed across several regions." source=fixture source_id="fixture:origins"',
  '@decoy kb.record label="the origins" relation=description value="Unrelated entry." source=fixture source_id="fixture:decoy"',
].join('\n'));

const syntax = [
  '@clause syntax.clause form=imperative verb="Tell" complement=$recipient',
  '@recipient syntax.nominal head="me"',
  '@about syntax.relation attachment=ambiguous marker="about" from=$clause to=$target',
  '@target syntax.nominal dependent="the" head="origins"',
  '@of syntax.relation marker="of" from=$target to=$subject',
  '@subject syntax.nominal dependent="the" dependent="Silk" head="Road"',
].join('\n');

test('an explicit descriptive imperative retrieves the complete qualified label and its evidence', async (t) => {
  const synth = await createSynthesizer({ storage: 'memory', records, nluReader: { name: 'description-fixture' } });
  t.after(() => synth.close());
  const session = synth.createSession();
  const text = 'Tell me about the origins of the Silk Road.';
  const turn = await session.turn(text, { syntaxSopOverride: syntax });
  const [goal] = turn.circuit.byType('plan.goal');
  const [result] = turn.circuit.byType('tool.result');
  assert.equal(attrFirst(goal, 'source'), 'clause');
  assert.equal(attrFirst(goal, 'label'), 'the origins of the Silk Road');
  assert.deepEqual(attrValues(result, 'evidence'), ['exact']);
  assert.equal(turn.reply, 'Trade routes developed across several regions.');

  // The same imperative tree may come from literal data after punctuation is discarded.
  const quoted = await session.turn('“' + text + '”', { syntaxSopOverride: syntax });
  assert.deepEqual(quoted.circuit.byType('plan.goal'), []);
  assert.deepEqual(quoted.circuit.byType('tool.lookup'), []);
  assert.equal(quoted.meta.status, 'unsupported');
});
