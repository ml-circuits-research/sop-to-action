import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';

const question = '@question syntax.clause form=interrogative verb="arrived" modifier="who"';
const producer = '@produce syntax.clause form=imperative verb="draft" complement=$artifact\n'
  + '@artifact syntax.nominal dependent="a" head="notice"';

function interpret(...source) {
  return interpretSemanticGoals(parseSop(source.join('\n')));
}

function feature(wire) {
  return ['dimension', 'comparator', 'value', 'amount'].map(slot => field(wire, slot) ?? null);
}

function features(result) {
  return [...result.responseConstraints, ...result.ownedResponseConstraints].map(feature).sort();
}

test('comparative dependents carry their complete polarity, number and specific textual unit', () => {
  for (const [words, comparator, unit, amount] of [
    ['dependent="at" dependent="least" dependent="24" head="words"', 'at_least', 'word', '24'],
    ['dependent="greater than" dependent="five" head="sentences"', 'greater_than', 'sentence', '5'],
    ['dependent="up" dependent="to" dependent="three" head="paragraphs"', 'at_most', 'paragraph', '3'],
    ['dependent="fewer" dependent="than" dependent="9" head="lines"', 'less_than', 'line', '9'],
    ['dependent="No" dependent="less" dependent="than" dependent="two" head="lines"', 'at_least', 'line', '2'],
    ['dependent="not" dependent="more" dependent="than" dependent="0" head="characters"', 'at_most', 'character', '0'],
  ]) {
    const result = interpret(producer, '@arg syntax.relation from=$produce to=$bound marker="in"',
      '@bound syntax.nominal ' + words);
    assert.deepEqual(features(result), [['bounded_quantity', comparator, unit, amount]]);
    const [reading] = result.ownedResponseConstraints;
    assert.equal(field(reading, 'goal'), result.roots[0].id);
    assert.equal(field(reading, 'owner'), 'artifact');
    assert.equal(field(reading, 'operand'), 'bound');
    assert.equal(field(reading, 'relation'), 'arg');
  }
});

test('native comparison markers and explicitly scoped limit predicates retain bound evidence', () => {
  const complex = interpret(producer, [
    '@one syntax.relation from=$produce to=$lower marker="in" marker="at" marker="least"',
    '@lower syntax.nominal dependent="20" head="words"',
    '@two syntax.relation from=$artifact to=$upper marker="in" marker="no" marker="more" marker="than"',
    '@upper syntax.nominal dependent="30" head="words"',
  ].join('\n'));
  assert.deepEqual(features(complex), [
    ['bounded_quantity', 'at_least', 'word', '20'],
    ['bounded_quantity', 'at_most', 'word', '30'],
  ]);
  const limited = interpret(question, [
    '@limit syntax.clause form=imperative verb="limit" complement=$response',
    '@response syntax.nominal dependent="your" head="reply"',
    '@to syntax.relation from=$limit to=$max marker="to"',
    '@max syntax.nominal dependent="five" head="sentences"',
  ].join('\n'));
  assert.deepEqual(features(limited), [['bounded_quantity', 'at_most', 'sentence', '5']]);
  const [bound] = limited.responseConstraints;
  assert.equal(field(bound, 'owner'), 'response');
  assert.equal(field(limited.circuit.get(field(bound, 'target')), 'clause'), 'question');
});

test('directly produced text units and explicit deontic output properties carry native owners', () => {
  const direct = interpret('@create syntax.clause form=imperative verb="compose" complement=$bound',
    '@bound syntax.nominal dependent="at least" dependent="one" head="sentence"');
  assert.deepEqual(features(direct), [['bounded_quantity', 'at_least', 'sentence', '1']]);
  assert.equal(field(direct.ownedResponseConstraints[0], 'owner'), 'bound');
  assert.equal(field(direct.ownedResponseConstraints[0], 'relation'), undefined);
  const property = interpret(producer, [
    '@restrict syntax.clause form=declarative verb="exceed" auxiliary="must" negation="not" subject=$reply complement=$cap',
    '@reply syntax.nominal dependent="your" head="response"',
    '@cap syntax.nominal dependent="12" head="lines"',
  ].join('\n'));
  assert.deepEqual(features(property), [['bounded_quantity', 'at_most', 'line', '12']]);
  const [reading] = property.ownedResponseConstraints;
  assert.equal(field(reading, 'producer'), 'produce');
  assert.equal(field(reading, 'clause'), 'restrict');
  assert.equal(field(reading, 'owner'), 'reply');
});

test('a bounded reading cannot silently become exact or survive contradictory wording', () => {
  const nominal = (words, marker = 'marker="in"') => interpret(producer,
    '@arg syntax.relation from=$produce to=$bound ' + marker, '@bound syntax.nominal ' + words);
  assert.deepEqual(features(nominal('dependent="exactly" dependent="four" head="paragraphs"')),
    [['exact_quantity', null, 'paragraph', '4']]);
  assert.deepEqual(features(nominal('dependent="four" head="paragraphs"', 'marker="under"')),
    [['bounded_quantity', 'less_than', 'paragraph', '4']]);
  for (const result of [
    nominal('dependent="exactly" dependent="four" head="paragraphs"', 'marker="under"'),
    nominal('dependent="at least" dependent="four" head="paragraphs"', 'marker="under"'),
    nominal('dependent="than" dependent="less" dependent="four" head="paragraphs"'),
    nominal('dependent="around" dependent="four" head="paragraphs"'),
    nominal('dependent="more" dependent="than" dependent="four" dependent="or" dependent="six" head="paragraphs"'),
    nominal('dependent="under" dependent="four" head="paragraphs"', 'marker="in" negation="not"'),
  ]) assert.deepEqual(features(result), []);
});

test('deadlines and quantities in topic or input ports do not become response bounds', () => {
  for (const parts of [
    [producer, '@time syntax.relation from=$produce to=$unit marker="within"',
      '@unit syntax.nominal dependent="10" head="minutes"'],
    [producer, '@about syntax.relation from=$artifact to=$topic marker="about"',
      '@topic syntax.nominal head="regulations"',
      '@topic_size syntax.relation from=$topic to=$size marker="in"',
      '@size syntax.nominal dependent="at" dependent="least" dependent="10" head="paragraphs"'],
    ['@summarize syntax.clause form=imperative verb="summarize" complement=$source',
      '@source syntax.nominal dependent="at" dependent="least" dependent="10" head="sentences"'],
    [producer, '@condition syntax.clause form=declarative auxiliary="should" verb="contain" subject=$sample complement=$measure',
      '@sample syntax.nominal dependent="the" head="source"',
      '@measure syntax.nominal dependent="at" dependent="least" dependent="5" head="words"'],
    [producer, '@condition syntax.clause form=declarative auxiliary="must" verb="exceed" subject=$reply complement=$measure',
      '@reply syntax.nominal dependent="your" head="reply"',
      '@measure syntax.nominal dependent="5" head="words"'],
  ]) assert.deepEqual(features(interpret(...parts)), []);
});

test('bounded evidence is deterministically rebuilt rather than trusting its comparator on replay', () => {
  const source = producer + '\n@size syntax.relation from=$produce to=$cap marker="within"\n'
    + '@cap syntax.nominal dependent="ten" head="words"';
  const result = interpret(source);
  assert.deepEqual(features(result), [['bounded_quantity', 'at_most', 'word', '10']]);
  assert.deepEqual(interpretSemanticGoals(result.circuit).circuit.wires, result.circuit.wires);
  const altered = structuredClone(result.circuit.wires);
  altered.find(({ type }) => type === 'sem.owned_response_constraint_candidate').attrs.comparator = ['less_than'];
  assert.throws(() => interpretSemanticGoals(altered), /conflicting syntax-only goal projection/u);
});
