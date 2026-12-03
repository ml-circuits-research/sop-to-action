import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';

const question = '@question syntax.clause form=interrogative verb="fly" subject=$birds\n'
  + '@birds syntax.nominal head="penguins"';
const second = '@other syntax.clause form=imperative verb="explain" complement=$reason\n'
  + '@reason syntax.nominal head="navigation"';
const count = [
  '@format syntax.clause form=imperative verb="REPLY"',
  '@way syntax.relation from=$format marker="in" to=$size',
  '@size syntax.nominal head="sentences" dependent="only" dependent="3"',
].join('\n');

function interpret(...pieces) {
  return interpretSemanticGoals(parseSop(pieces.join('\n')));
}

function readings(result) {
  return result.responseConstraints.map(wire => [
    field(wire, 'dimension'), field(wire, 'value'), field(wire, 'amount') ?? null,
  ]).sort();
}

test('an exact response quantity cites its attached operand and preserves independent roots', () => {
  const result = interpret(count, question);
  assert.deepEqual(readings(result), [['exact_quantity', 'sentence', '3']]);
  const [reading] = result.responseConstraints;
  const group = result.circuit.get(field(reading, 'group'));
  assert.equal(field(group, 'status'), 'relationship_unresolved');
  assert.equal(result.circuit.get(field(reading, 'source')).type, 'sem.request_goal');
  assert.equal(field(result.circuit.get(field(reading, 'source')), 'clause'), 'format');
  assert.equal(field(result.circuit.get(field(reading, 'target')), 'clause'), 'question');
  assert.equal(field(reading, 'clause'), 'format');
  assert.equal(field(reading, 'operand'), 'size');
  assert.equal(field(reading, 'relation'), 'way');
  assert.equal(field(reading, 'scope'), 'single_possible_target');
  assert.equal(result.roots.length, 2);
  assert.ok(result.goalCircuits.every(slice => !slice.get(reading.id)));

  assert.deepEqual(interpretSemanticGoals(result.circuit).circuit.wires, result.circuit.wires);
  assert.deepEqual(interpret(question, count).responseConstraints, result.responseConstraints);
  const forged = structuredClone(result.circuit.wires);
  forged.find(wire => wire.id === reading.id).attrs.scope = ['multiple_possible_targets'];
  assert.throws(() => interpretSemanticGoals(forged), /conflicting syntax-only goal projection/u);
});

test('format and style candidates support multiple possible targets and exclude other qualifying sources', () => {
  const result = interpret(question, second, [
    '@form syntax.clause form=imperative verb="present" complement=$it',
    '@it syntax.nominal head="it"',
    '@as syntax.relation from=$form marker="as" to=$table',
    '@table syntax.nominal head="Table" dependent="a"',
    '@style syntax.clause form=imperative verb="answer" modifier="concisely"',
  ].join('\n'));
  assert.deepEqual(readings(result), [['format', 'table', null], ['style', 'brief', null]]);
  for (const reading of result.responseConstraints) {
    assert.equal(field(reading, 'scope'), 'multiple_possible_targets');
    const candidates = attrValues(reading, 'target').map(id => field(result.circuit.get(id), 'clause'));
    assert.deepEqual(candidates.sort(), ['other', 'question']);
  }
  assert.equal(result.roots.length, 4);
});

test('shared native response object provides a scope link independent of input order', () => {
  const result = interpret(question, second, [
    '@what syntax.nominal head="What"',
    '@ask syntax.clause form=interrogative verb="is" complement=$what',
    '@form syntax.clause form=imperative verb="answer" complement=$what',
    '@with syntax.relation from=$form marker="with" to=$number',
    '@number syntax.nominal head="number" dependent="only" dependent="the"',
  ].join('\n'));
  assert.deepEqual(readings(result), [['format', 'numeric', null]]);
  const [reading] = result.responseConstraints;
  const target = result.circuit.get(field(reading, 'target'));
  assert.equal(field(target, 'clause'), 'ask');
  assert.equal(field(reading, 'scope'), 'single_possible_target');
});

const choices = [
  '@choices syntax.coordination conjunct=$yes conjunct=$no conjunction="or"',
  '@yes syntax.nominal head="YES"',
  '@no syntax.nominal head="no"',
].join('\n');

test('native binary choices license an answer format while preserving a separate quantity reading', () => {
  const direct = interpret(question, '@respond syntax.clause form=imperative verb="Answer" complement=$choices', choices);
  assert.deepEqual(readings(direct), [['format', 'yes_no', null]]);
  const nested = interpret(question, choices,
    count.replace('head="sentences" dependent="only" dependent="3"', 'head="word" dependent="one"'),
    '@examples syntax.relation from=$size to=$choices');
  assert.deepEqual(readings(nested), [['exact_quantity', 'word', '1'], ['format', 'yes_no', null]]);
  const format = nested.responseConstraints.find(wire => field(wire, 'dimension') === 'format');
  assert.equal(field(format, 'operand'), 'choices');
  assert.equal(field(format, 'relation'), 'examples');
});

test('predicate, ownership, negation, native attachment and lexical distractors abstain', () => {
  const base = [
    '@response syntax.clause form=imperative verb="reply"',
    '@manner syntax.relation from=$response to=$output marker="with"',
    '@output syntax.nominal head="words" dependent="two"',
  ].join('\n');
  for (const candidate of [
    base.replace('verb="reply"', 'verb="delete"'),
    base.replace('verb="reply"', 'verb="keep" complement=$thing')
      + '\n@thing syntax.nominal head="it"',
    base.replace('verb="reply"', 'verb="reply" negation="not"'),
    base.replace('verb="reply"', 'verb="reply" modifier="never"'),
    base.replace('imperative', 'interrogative'),
    base.replace('marker="with"', 'marker="with" attachment=ambiguous'),
    base.replace('marker="with"', 'marker="with" negation="not"'),
    base.replace('marker="with"', 'marker="after"'),
    base.replace('head="words" dependent="two"', 'head="phrase" dependent="transformed"'),
    base.replace('dependent="two"', 'dependent="two" dependent="or" dependent="three"'),
    base.replace('dependent="two"', 'dependent="at" dependent="most" dependent="two"'),
    base + '\n@owner syntax.relation from=$question to=$output marker="with"',
    base + '\n@owner syntax.relation from=$question to=$response marker="that"',
    base + '\n@joint syntax.coordination conjunct=$question conjunct=$response conjunction="and"',
    base + '\n@qualifier syntax.relation from=$output to=$language marker="of"\n@language syntax.nominal head="Spanish"',
    '@response syntax.clause form=imperative verb="answer" complement=$choices\n'
      + choices.replace('conjunction="or"', 'conjunction="and"'),
    '@response syntax.clause form=imperative verb="answer" complement=$choices\n'
      + choices.replace('head="no"', 'head="maybe"'),
    '@response syntax.clause form=imperative verb="answer" complement=$output\n'
      + '@output syntax.nominal head="question"',
  ]) {
    assert.deepEqual(interpret(question, candidate).responseConstraints, [], candidate);
  }
  assert.deepEqual(interpret(base).responseConstraints, []);
});
