import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';

const interpret = sop => interpretSemanticGoals(parseSop(sop));
const labelled = [
  '@stem syntax.clause form=fragment complement=$items',
  '@items syntax.nominal dependent="two" head="items"',
  '@set syntax.relation from=$items to=$type marker="of"',
  '@type syntax.nominal dependent="Which" head="kind"',
  '@command syntax.clause form=imperative verb="transfer" complement=$call',
  '@call syntax.nominal head="data"',
  '@candidate syntax.clause form=nonfinite verb="storing" complement=$label',
  '@label syntax.nominal dependent="A" head="logs"',
  '@choice syntax.coordination conjunction="and" conjunct=$command conjunct=$candidate',
  '@other syntax.coordination conjunction="and" conjunct=$redundancy conjunct=$duration',
  '@redundancy syntax.nominal dependent="redundant" head="copies"',
  '@duration syntax.nominal dependent="brief" head="B"',
].join('\n');

const sequence = [
  '@query syntax.clause form=interrogative verb="holds" subject=$which',
  '@which syntax.nominal dependent="Which" head="ordering"',
  '@possible syntax.clause form=imperative verb="sort" complement=$first complement=$second',
  '@first syntax.nominal head="wax"',
  '@first_end syntax.nominal head="wood"',
  '@first_edge syntax.relation from=$first to=$first_end marker="→"',
  '@second syntax.nominal head="clay"',
  '@second_end syntax.nominal head="stone"',
  '@second_edge syntax.relation from=$second to=$second_end marker="→"',
  '@third syntax.nominal head="sponge"',
  '@third_end syntax.nominal head="cotton"',
  '@third_edge syntax.relation from=$third to=$third_end marker="→"',
  '@unrelated syntax.clause form=imperative verb="explain" complement=$evidence',
  '@evidence syntax.nominal head="evidence"',
].join('\n');

test('a labelled composite retains its request hypothesis and a separate option-material interpretation', () => {
  const result = interpret(labelled);
  const [root, ...other] = result.roots;
  assert.deepEqual(other, []);
  assert.equal(field(root, 'coordination'), 'choice');
  assert.equal(result.status, 'goal_hypotheses');
  assert.deepEqual(result.informationDemands, []);
  const [reading, ...extras] = result.goalRoleAlternatives;
  assert.deepEqual(extras, []);
  assert.equal(field(reading, 'goal'), root.id);
  assert.equal(field(reading, 'role'), 'answer_option_material');
  assert.equal(field(reading, 'activation'), 'unresolved');
  assert.equal(field(reading, 'shape'), 'parallel_labelled_coordination');
  assert.equal(field(reading, 'selector'), 'type');
  assert.equal(field(reading, 'fragment'), 'stem');
  assert.equal(field(reading, 'selector_relation'), 'set');
  assert.equal(field(reading, 'focus'), 'choice');
  assert.equal(field(reading, 'focus_label'), 'label');
  assert.deepEqual(attrValues(reading, 'peer'), ['other']);
  assert.deepEqual(attrValues(reading, 'peer_label'), ['duration']);
  assert.equal(result.goalCircuits[0].get(reading.id), null);
  assert.equal(result.goalCircuits[0].get('other'), null);
});

test('only the request whose direct ports overlap parallel sequences receives the alternate role', () => {
  const result = interpret(sequence);
  assert.equal(result.roots.length, 3);
  const byClause = new Map(result.roots.map(root => [field(root, 'clause'), root]));
  const [reading, ...extra] = result.goalRoleAlternatives;
  assert.deepEqual(extra, []);
  assert.equal(field(reading, 'goal'), byClause.get('possible').id);
  assert.equal(field(reading, 'shape'), 'parallel_sequences');
  assert.equal(field(reading, 'selector'), 'which');
  const selection = result.circuit.get(field(reading, 'selection'));
  assert.equal(field(selection, 'goal'), byClause.get('query').id);
  assert.deepEqual(attrValues(reading, 'focus').sort(), ['first_edge', 'second_edge']);
  assert.deepEqual(attrValues(reading, 'peer'), ['third_edge']);
  assert.ok(result.goalCircuits.every(slice => !slice.get(reading.id)));
  assert.deepEqual(interpretSemanticGoals(result.circuit).circuit.wires, result.circuit.wires);
  assert.deepEqual(interpretSemanticGoals(parseSop(sequence).reverse()).goalRoleAlternatives, result.goalRoleAlternatives);
  const forged = structuredClone(result.circuit.wires);
  forged.find(wire => wire.id === reading.id).attrs.goal = ['$' + byClause.get('unrelated').id];
  assert.throws(() => interpretSemanticGoals(forged), /conflicting syntax-only goal projection/u);
});

test('unlabelled, reused, competing and nonparallel coordination never supports an option interpretation', () => {
  const foil = [
    labelled.replace('dependent="Which"', 'dependent="Both"'),
    labelled.replace('dependent="A" head="logs"', 'dependent="a" head="logs"'),
    labelled.replace('head="B"', 'head="A"'),
    labelled.replace('head="B"', 'head="2"'),
    labelled.replace('dependent="brief" head="B"', 'dependent="C" head="B"'),
    labelled.replace('conjunct=$redundancy conjunct=$duration', 'conjunct=$redundancy conjunct=$duration conjunct=$call'),
    labelled.replace('conjunct=$redundancy conjunct=$duration', 'conjunct=$redundancy conjunct=$label'),
    labelled.replace('from=$items to=$type marker="of"', 'from=$items to=$type marker="of" attachment=ambiguous'),
    labelled.replace('from=$items to=$type marker="of"', 'from=$items to=$type marker="inside"'),
  ];
  for (const input of foil) {
    const result = interpret(input);
    assert.equal(result.roots.length, 1);
    assert.deepEqual(result.goalRoleAlternatives, [], input);
  }
});

test('a genuine command and a selection remain distinct when there is no independent parallel sequence proof', () => {
  const cases = [
    sequence.replace('complement=$first complement=$second', 'complement=$first'),
    sequence.replace('marker="→"\n@unrelated', 'marker="then"\n@unrelated'),
    sequence.replace('marker="→"\n@unrelated', 'marker="→" attachment=ambiguous\n@unrelated'),
    sequence.replace('dependent="Which"', 'dependent="The"'),
    sequence.replace('from=$third to=$third_end', 'from=$first_end to=$third_end'),
    sequence.replace('verb="sort" complement=$first complement=$second',
      'verb="sort" complement=$first complement=$second complement=$third'),
  ];
  for (const input of cases) {
    const result = interpret(input);
    assert.equal(result.roots.length, 3);
    assert.deepEqual(result.goalRoleAlternatives, [], input);
  }
});

test('a genuine selection demand can anchor labelled numeric branches without a fragment fallback', () => {
  const input = labelled
    .replace('@stem syntax.clause form=fragment complement=$items\n', '')
    .replace('@items syntax.nominal dependent="two" head="items"\n', '')
    .replace('@set syntax.relation from=$items to=$type marker="of"\n',
      '@query syntax.clause form=interrogative verb="qualifies" subject=$type\n')
    .replace('dependent="A" head="logs"', 'dependent="4" head="logs"')
    .replace('head="B"', 'head="5"');
  const result = interpret(input);
  const [reading, ...extra] = result.goalRoleAlternatives;
  assert.deepEqual(extra, []);
  assert.equal(result.roots.length, 2);
  assert.equal(field(reading, 'shape'), 'parallel_labelled_coordination');
  assert.equal(field(reading, 'selection'), result.informationDemands[0].id);
  assert.equal(field(reading, 'fragment'), undefined);
  assert.equal(field(result.circuit.get(field(reading, 'goal')), 'coordination'), 'choice');
});
