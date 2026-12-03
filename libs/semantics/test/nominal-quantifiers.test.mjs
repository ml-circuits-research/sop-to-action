import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues as values, readVal } from '../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../src/interpret-legacy-goals.mjs';
import { projectInterpretationOutcome } from '../src/interpretation-outcome.mjs';

const profile = (input, strategy = 'evidence-first') => interpretLegacySemanticGoals(input, { strategy, quantifiers: true });

function reader(t) {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => runtime.close());
  return (text, ...syntax) => runtime.createConversation(text).turn({ text, parse: { sop: syntax.join('\n') } }).semantics;
}

const command = '@matrix syntax.clause form=imperative verb="Inspect" complement=$object';

function checkCitation(result, expected) {
  const [root] = result.roots;
  const [goal] = result.goalCircuits;
  const evidence = values(root, 'quantifier').map(id => goal.get(id));
  assert.deepEqual(evidence.map(wire => {
    const span = goal.get(field(wire, 'span'));
    const head = goal.get(field(wire, 'head_span'));
    const turn = goal.get(field(root, 'turn'));
    for (const lexical of [span, head]) {
      assert.equal(field(lexical, 'turn'), turn.id);
      assert.equal(field(lexical, 'source'), field(wire, 'nominal'));
      assert.equal(field(lexical, 'text'), field(turn, 'text').slice(Number(field(lexical, 'start')), Number(field(lexical, 'end'))));
    }
    const entry = goal.get(field(wire, 'entry'));
    assert.equal(entry.type, 'source.nominal_quantifier_word');
    assert.equal(field(entry, 'word'), field(span, 'text').toLowerCase());
    assert.equal(field(entry, 'kind'), field(wire, 'kind'));
    assert.equal(field(span, 'field'), 'dependent');
    assert.equal(field(head, 'field'), 'head');
    return [field(wire, 'clause'), field(wire, 'role'), field(wire, 'kind'), field(span, 'text'), field(head, 'text')];
  }).sort(), expected.sort());
  assert.deepEqual(projectInterpretationOutcome(result.circuit).wires, result.circuit.wires);
}

test('opt-in nominal quantifiers preserve original source and canonical goal identity', t => {
  const read = reader(t);
  for (const [input, expected] of [
    [read('Inspect all the gauges.', command, '@object syntax.nominal dependent="all" dependent="the" head="gauges"'),
      [['matrix', 'complement', 'universal', 'all', 'gauges']]],
    [read('Describe all birds.', command.replace('verb="Inspect"', 'verb="Describe"'),
      '@object syntax.nominal dependent="all" head="birds"'),
    [['matrix', 'complement', 'universal', 'all', 'birds']]],
    [read('Are all gauges ready?', '@matrix syntax.clause form=interrogative verb="Are" subject=$object complement=$ready',
      '@object syntax.nominal dependent="all" head="gauges"', '@ready syntax.nominal head="ready"'),
    [['matrix', 'subject', 'universal', 'all', 'gauges']]],
    [read('Did some gauges fail?', '@matrix syntax.clause form=interrogative auxiliary="Did" verb="fail" subject=$object',
      '@object syntax.nominal dependent="some" head="gauges"'),
    [['matrix', 'subject', 'existential', 'some', 'gauges']]],
  ]) {
    const baseline = interpretLegacySemanticGoals(input, { strategy: 'evidence-first' });
    const result = profile(input);
    assert.equal(result.status, 'goal_hypotheses');
    assert.equal(result.roots[0].id, baseline.roots[0].id);
    assert.deepEqual(result.outcome, baseline.outcome);
    assert.deepEqual(result.circuit.wires.slice(0, input.wires.length), input.wires);
    assert.equal(baseline.circuit.byType('sem.nominal_quantifier').length, 0);
    checkCitation(result, expected);
    assert.deepEqual(profile(result.circuit).circuit.wires, result.circuit.wires);
  }
});

test('matrix and conditional dependent qualifiers cite separate local owners', t => {
  const input = reader(t)('Ask each operator if every sample moved.',
    '@matrix syntax.clause form=imperative verb="Ask" complement=$operator',
    '@operator syntax.nominal dependent="each" head="operator"',
    '@condition syntax.clause form=declarative verb="moved" subject=$sample',
    '@sample syntax.nominal dependent="every" head="sample"',
    '@if syntax.relation from=$matrix to=$condition marker="if"');
  const baseline = interpretLegacySemanticGoals(input, { strategy: 'governing-arguments' });
  const result = profile(input, 'governing-arguments');
  assert.equal(result.roots[0].id, baseline.roots[0].id);
  assert.deepEqual(result.outcome, baseline.outcome);
  checkCitation(result, [
    ['matrix', 'complement', 'universal', 'each', 'operator'],
    ['condition', 'subject', 'universal', 'every', 'sample'],
  ]);

  const [goal] = result.goalCircuits;
  const [root] = result.roots;
  const evidence = values(root, 'quantifier').map(id => goal.get(id));
  for (const qualifier of evidence) {
    for (const token of Object.values(qualifier.attrs).flat()) {
      const value = readVal(token);
      if (value.kind === 'ref' && value.v !== field(qualifier, 'entry')) {
        assert.ok(input.wires.some(wire => wire.id === value.v));
      }
    }
  }
  const stale = structuredClone(result.circuit.wires);
  const [left, right] = stale.filter(wire => wire.type === 'sem.nominal_quantifier');
  left.attrs.span = [...right.attrs.span];
  assert.throws(() => projectInterpretationOutcome(stale), /original owned source evidence/u);
});

test('unowned, negated, competing and approximate uses retain their original opaque interpretation', t => {
  const read = reader(t);
  for (const [text, clause, nominal] of [
    ['Inspect all.', command, '@object syntax.nominal head="all"'],
    ['Inspect Every Picture.', command, '@object syntax.nominal head="Every Picture"'],
    ['Inspect not every valve.', command + ' modifier="not"', '@object syntax.nominal dependent="every" head="valve"'],
    ['Inspect all every valve.', command, '@object syntax.nominal dependent="all" dependent="every" head="valve"'],
    ['Inspect some 20 valves.', command, '@object syntax.nominal dependent="some" dependent="20" head="valves"'],
    ['Inspect some TWENTY valves.', command, '@object syntax.nominal dependent="some" dependent="TWENTY" head="valves"'],
    ['Inspect "every valve".', command, '@object syntax.nominal dependent="every" head="valve"'],
    ['Are they all set?', '@matrix syntax.clause form=interrogative verb="Are" subject=$they complement=$object',
      '@they syntax.nominal head="they"\n@object syntax.nominal dependent="all" head="set"'],
    ['Are they all students?', '@matrix syntax.clause form=interrogative verb="Are" subject=$they complement=$object',
      '@they syntax.nominal head="they"\n@object syntax.nominal dependent="all" head="students"'],
  ]) {
    const input = read(text, clause, nominal);
    assert.deepEqual(profile(input), interpretLegacySemanticGoals(input, { strategy: 'evidence-first' }), text);
  }
  const reading = read('Inspect every valve.', command, '@object syntax.nominal dependent="every" head="valve"');
  const damaged = reading.wires.filter(wire => wire.type !== 'turn.lexical_span' || field(wire, 'text') !== 'every');
  assert.deepEqual(profile(damaged), interpretLegacySemanticGoals(damaged, { strategy: 'evidence-first' }));
});
