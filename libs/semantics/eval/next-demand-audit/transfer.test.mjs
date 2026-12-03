import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { interpretSemanticGoals } from '../../src/index.mjs';

const base = new URL('../../../../knowledge/stages/information-demands/', import.meta.url);
const lexicon = parseSop(readFileSync(new URL('catalog.sop', base), 'utf8'));
const scopes = loadGraphRules(new URL('rules.sop', base));
const probe = loadGraphRules(new URL('./embedded-scope.sop', import.meta.url));
const syntax = `
@matrix syntax.clause form=interrogative auxiliary="Can" verb="elucidate" subject=$speaker
@speaker syntax.nominal head="you"
@edge syntax.relation from=$matrix to=$content
@content syntax.clause form=declarative modifier="How" modifier="often" verb="returns" subject=$star
@star syntax.nominal head="the star"
`;
const selecting = '@custom audit.question_governor verb="elucidate"';
const outcomes = (source, declaration = selecting) => {
  const native = parseSop(source);
  const a2 = interpretSemanticGoals(native);
  const governed = a2.circuit.wires.filter(wire => ['sem.request_goal', 'sem.syntax_goal_candidate'].includes(wire.type));
  return runGraphProgram([...native, ...governed, ...lexicon, ...parseSop(declaration)], [...scopes, ...probe]).wires
    .filter(wire => wire.type === 'sem.information_demand');
};

test('an unseen declared governor licenses a nested scope while the installed adjacent-pair rule types the demand', () => {
  const a2 = interpretSemanticGoals(parseSop(syntax));
  assert.deepEqual(a2.informationDemands, []);
  const [demand, ...others] = outcomes(syntax);
  assert.deepEqual(others, []);
  assert.equal(field(demand, 'kind'), 'frequency');
  assert.equal(field(demand, 'goal'), a2.roots[0].id);
  assert.equal(field(demand, 'scope'), 'nested');
  assert.equal(field(demand, 'clause'), 'content');
  assert.deepEqual(attrValues(demand, 'scope_relation'), ['edge']);
  assert.equal(field(demand, 'lexeme'), 'information.how_often');
  assert.deepEqual(outcomes(syntax, ''), []);
  assert.deepEqual(outcomes(syntax, selecting.replace('elucidate', 'inquire')), []);
});

test('unowned, competing, marked, and opaque operator text cannot license a new scope', () => {
  for (const input of [
    syntax.replace('from=$matrix', 'from=$star'),
    syntax.replace('to=$content', 'to=$content attachment=ambiguous'),
    syntax.replace('to=$content', 'to=$content marker="because"'),
    syntax.replace('modifier="How" modifier="often"', 'modifier="usually" modifier="How"'),
    syntax.replace('modifier="How" modifier="often"', 'modifier="How often"'),
    syntax + '\n@peer syntax.clause form=declarative verb="noticed"\n@other syntax.relation from=$peer to=$content',
  ]) assert.deepEqual(outcomes(input), []);
});
