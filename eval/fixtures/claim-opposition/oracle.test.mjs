import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { parseSop } from '../../../src/core/sop.mjs';
import { composePrompt, inspectClaimOpposition } from './oracle.mjs';

const row = {
  expected: 'opposition',
  parts: ['Iona is a nurse.', 'Iona is not a nurse.', 'Do these statements contradict?'],
  keys: ['Iona', 'nurse'],
  polarity: ['affirm', 'deny'],
};
const text = 'On the same reading, “Iona is a nurse” conflicts with “Iona is not a nurse”.';
const origin = '@turn turn.input text=' + JSON.stringify(composePrompt(row));
const circuitSop = [
  origin,
  '@subject1 syntax.nominal head="Iona"',
  '@subject2 syntax.nominal head="Iona"',
  '@predicate1 syntax.nominal dependent="a" head="nurse"',
  '@predicate2 syntax.nominal dependent="a" head="nurse"',
  '@clause1 syntax.clause form=declarative verb="is" subject=$subject1 complement=$predicate1',
  '@clause2 syntax.clause form=declarative verb="is" negation="not" subject=$subject2 complement=$predicate2',
  '@request syntax.clause form=interrogative verb="contradict"',
  '@first plan.claim_assertion turn=$turn source=$clause1 subject=$subject1 predicate=$predicate1 ordinal=1 polarity=positive subject_key="Iona" predicate_key="nurse" body="Iona is a nurse"',
  '@second plan.claim_assertion turn=$turn source=$clause2 subject=$subject2 predicate=$predicate2 ordinal=2 polarity=negative subject_key="Iona" predicate_key="nurse" body="Iona is not a nurse"',
  '@pair plan.claim_pair turn=$turn request=$request first=$first second=$second reading=shared_scope',
  '@method plan.claim_method reading=shared_scope subject_field=subject_key predicate_field=predicate_key polarity_field=polarity',
  '@step plan.claim_step pair=$pair method=$method first=$first second=$second',
  ...[['subject', 'subject_key', 'equal'], ['predicate', 'predicate_key', 'equal'], ['polarity', 'polarity', 'different']]
    .flatMap(([id, field, status]) => [
      '@' + id + '.call tool.field_compare left=$first right=$second field=' + field + ' input=$first input=$second',
      '@' + id + '.test tool.field_comparison activation=$' + id + '.call left=$first right=$second field=' + field + ' status=' + status,
    ]),
  '@proof cnl.claim_assessment step=$step pair=$pair first=$first second=$second subject_test=$subject.test predicate_test=$predicate.test polarity_test=$polarity.test first_body="Iona is a nurse" second_body="Iona is not a nurse" status=claim_opposition',
  '@template cnl.template scope=claims status=claim_opposition pattern="Scoped comparison"',
  '@render cnl.render input=$proof input=$template',
  '@reply chat.reply text=' + JSON.stringify(text) + ' source=$proof result=claim_opposition',
].join('\n');

function reply(sop = circuitSop, status = 'claim_opposition') {
  return { meta: { status }, circuit: new Circuit(parseSop(sop)), reply: text };
}

test('credit requires checked two-source evidence and the linked assessment', () => {
  assert.equal(inspectClaimOpposition(row, reply()).semanticCredit, true);
  for (const [before, after] of [
    [origin, '@turn turn.input text="A different source."'],
    ['source=$clause2', 'source=$clause1'],
    ['negation="not"', 'negation="never"'],
    ['subject=$subject2 predicate=$predicate2 ordinal=2', 'subject=$subject1 predicate=$predicate2 ordinal=2'],
    ['activation=$polarity.call left=$first right=$second', 'activation=$polarity.call left=$second right=$first'],
    ['field=polarity status=different', 'field=polarity status=equal'],
    ['polarity_test=$polarity.test', 'polarity_test=$predicate.test'],
    ['source=$proof result=claim_opposition', 'source=$pair result=claim_opposition'],
    ['reading=shared_scope', 'reading=unknown'],
    ['cnl.render input=$proof', 'cnl.render input=$pair'],
    ['request=$request', 'request=$clause1'],
    ['ordinal=2 polarity=negative subject_key="Iona"', 'ordinal=2 polarity=negative subject_key="IONA"'],
  ]) assert.equal(inspectClaimOpposition(row, reply(circuitSop.replace(before, after))).semanticCredit, false, before);
});

test('unsupported is an abstention and receives no semantic credit', () => {
  const result = inspectClaimOpposition({ expected: 'abstain' }, reply(origin, 'unsupported'));
  assert.equal(result.verifiedAbstention, true);
  assert.equal(result.semanticCredit, false);
  assert.equal(inspectClaimOpposition(row, reply(origin, 'unsupported')).passed, false);
});
