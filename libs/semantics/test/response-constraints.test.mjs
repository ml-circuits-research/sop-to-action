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

const artifact = [
  '@create syntax.clause form=imperative verb="draft" complement=$artifact',
  '@artifact syntax.nominal dependent="a" head="report"',
].join('\n');

function ownedReadings(result) {
  return result.ownedResponseConstraints.map(wire => [
    field(wire, 'dimension'), field(wire, 'value'), field(wire, 'amount') ?? null, field(wire, 'scope'),
  ]).sort();
}

test('a rendering clause with an overt output object qualifies another root even when the native adjunct is tentative', () => {
  const result = interpret(question, [
    '@render syntax.clause form=imperative verb="encode" complement=$output',
    '@output syntax.nominal dependent="the" dependent="complete" head="response"',
    '@edge syntax.relation from=$render to=$format marker="as" attachment=ambiguous',
    '@format syntax.nominal dependent="an" dependent="XML" head="document"',
  ].join('\n'));
  assert.deepEqual(readings(result), [['format', 'xml', null]]);
  const [candidate] = result.responseConstraints;
  assert.equal(field(candidate, 'relation'), 'edge');
  assert.equal(field(result.circuit.get('edge'), 'attachment'), 'ambiguous');
  assert.equal(field(result.circuit.get(field(candidate, 'target')), 'clause'), 'question');
});

test('an anchored partition specifies a literal output unit and an independently evidenced exact quantity', () => {
  const result = interpret(artifact, [
    '@divide syntax.clause form=imperative verb="divide" complement=$target',
    '@target syntax.nominal head="it"',
    '@into syntax.relation from=$divide to=$parts marker="into"',
    '@parts syntax.nominal head="sections" dependent="exactly" dependent="five"',
  ].join('\n'));
  assert.deepEqual(readings(result), [['exact_quantity', 'section', '5']]);
  assert.equal(result.ownedResponseConstraints.length, 0);
});

test('response format and exact quantity can belong to one actual producer without creating a second goal', () => {
  const result = interpret(artifact, [
    '@style syntax.relation from=$create to=$output marker="as"',
    '@output syntax.nominal dependent="a" dependent="YAML" head="document"',
    '@size syntax.relation from=$artifact to=$parts marker="in" attachment=ambiguous',
    '@parts syntax.nominal dependent="exactly" dependent="4" head="paragraphs"',
  ].join('\n'));
  assert.equal(result.roots.length, 1);
  assert.equal(field(result.outcome, 'goal_group'), undefined);
  assert.deepEqual(ownedReadings(result), [
    ['exact_quantity', 'paragraph', '4', 'inline'],
    ['format', 'yaml', null, 'inline'],
  ]);
  for (const reading of result.ownedResponseConstraints) {
    assert.equal(field(reading, 'goal'), result.roots[0].id);
    assert.equal(field(reading, 'producer'), 'create');
    assert.equal(field(reading, 'owner'), 'artifact');
    assert.deepEqual(result.goalCircuits[0].get(reading.id), reading);
    assert.ok(result.goalCircuits[0].get(field(reading, 'relation')));
  }
  assert.deepEqual(interpretSemanticGoals(result.circuit).circuit.wires, result.circuit.wires);
});

test('unembedded output properties preserve their evidence clause under one producer', () => {
  const existence = [
    '@exist syntax.clause form=declarative auxiliary="should" verb="be" subject=$there complement=$size',
    '@there syntax.nominal head="There"',
    '@size syntax.nominal dependent="exactly" dependent="six" head="paragraphs"',
    '@divider syntax.relation from=$size to=$layout',
    '@layout syntax.clause form=nonfinite verb="separated"',
  ].join('\n');
  const format = [
    '@require syntax.clause form=declarative auxiliary="must" modifier="only" verb="contain" subject=$output complement=$format',
    '@output syntax.nominal dependent="your" head="response"',
    '@format syntax.nominal dependent="a" dependent="CSV" head="document"',
  ].join('\n');
  const result = interpret(artifact, existence, format);
  assert.equal(result.roots.length, 1);
  assert.deepEqual(ownedReadings(result), [
    ['exact_quantity', 'paragraph', '6', 'response_property'],
    ['format', 'csv', null, 'response_property'],
  ]);
  const exact = result.ownedResponseConstraints.find(wire => field(wire, 'dimension') === 'exact_quantity');
  assert.equal(field(exact, 'clause'), 'exist');
  assert.equal(field(exact, 'producer'), 'create');
  assert.deepEqual(ownedReadings(interpret(artifact, existence, '')),
    [['exact_quantity', 'paragraph', '6', 'response_property']]);
  assert.deepEqual(ownedReadings(interpret(artifact, existence, [
    '@else syntax.clause form=imperative verb="compose" complement=$note',
    '@note syntax.nominal head="note"',
  ].join('\n'))), []);
  assert.deepEqual(ownedReadings(interpret(artifact, format.replace('modifier="only" ', ''))), []);
});

test('an and-coordinated producer retains directly owned format and deontic count evidence', () => {
  const rendering = [
    '@render syntax.clause form=imperative verb="wrap" complement=$output',
    '@output syntax.nominal dependent="your" head="reply"',
    '@edge syntax.relation from=$render to=$format marker="in" attachment=ambiguous',
    '@format syntax.nominal dependent="JSON" head="format"',
  ].join('\n');
  const quantity = [
    '@require syntax.clause form=declarative auxiliary="should" verb="have" subject=$output complement=$size',
    '@output syntax.nominal dependent="this" head="report"',
    '@size syntax.nominal dependent="exactly" dependent="3" head="paragraphs"',
  ].join('\n');
  const renderGroup = '@joint syntax.coordination conjunct=$create conjunct=$render conjunction="and"';
  const countGroup = '@joint syntax.coordination conjunct=$create conjunct=$require conjunction="and"';
  const formatted = interpret(artifact, rendering, renderGroup);
  assert.equal(formatted.roots.length, 1);
  assert.equal(field(formatted.roots[0], 'coordination'), 'joint');
  assert.deepEqual(ownedReadings(formatted), [['format', 'json', null, 'coordinated']]);
  const counted = interpret(artifact, quantity, countGroup);
  assert.deepEqual(ownedReadings(counted), [['exact_quantity', 'paragraph', '3', 'coordinated_property']]);
  assert.deepEqual(ownedReadings(interpret(artifact, rendering, renderGroup.replace('"and"', '"or"'))), []);
  assert.deepEqual(ownedReadings(interpret(artifact, quantity.replace('head="report"', 'head="appendix"'), countGroup)), []);
});

test('data formats, non-exact counts and native topic or source restrictions do not become answer constraints', () => {
  const format = '@format syntax.nominal dependent="JSON" head="format"';
  const output = '@edge syntax.relation from=$create to=$format marker="in"';
  const count = '@format syntax.nominal dependent="at" dependent="most" dependent="3" head="paragraphs"';
  const condition = [
    '@require syntax.clause form=declarative auxiliary="should" verb="be" subject=$there complement=$size',
    '@there syntax.nominal head="there"',
    '@size syntax.nominal dependent="exactly" dependent="5" head="sentences"',
    '@origin syntax.relation from=$require to=$input marker="in"',
    '@input syntax.nominal dependent="the" head="source"',
  ].join('\n');
  const distractors = [
    [artifact, output, format.replace('dependent="JSON"', 'dependent="JSON" dependent="input"')],
    [artifact, output, count],
    [artifact.replace('verb="draft"', 'verb="inspect"'), output, format],
    [artifact.replace('verb="draft"', 'verb="draft" auxiliary="do" negation="not"'), output, format],
    [artifact, output.replace('from=$create', 'from=$topic'), format,
      '@about syntax.relation from=$artifact to=$topic marker="about"\n@topic syntax.nominal head="data"'],
    [artifact, condition],
    [question, format, output.replace('from=$create', 'from=$wrap'), [
      '@wrap syntax.clause form=imperative verb="wrap" complement=$box',
      '@box syntax.nominal dependent="the" head="parcel"',
    ].join('\n')],
  ];
  for (const input of distractors) {
    const result = interpret(...input);
    assert.deepEqual([...readings(result), ...ownedReadings(result)], [], input.join('\n'));
  }
});
