import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues as values } from '../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../src/interpret-legacy-goals.mjs';
import { interpretGoverningSemanticGoals } from '../src/governing-goals.mjs';

const matrix = '@matrix syntax.clause form=imperative verb="Prepare"';
const child = '@training syntax.clause form=nonfinite verb="train"';
const edge = '@purpose syntax.relation from=$matrix to=$training marker="to"';
const simple = [matrix, child, edge];
const interrogative = [
  '@matrix syntax.clause form=interrogative verb="check" auxiliary="Could" subject=$you',
  '@you syntax.nominal head="you"',
  '@child syntax.clause form=declarative verb="rained" subject=$it',
  '@it syntax.nominal head="it"',
  '@whether syntax.relation from=$matrix to=$child marker="whether"',
];
const runtime = createDialogueSemantics({ knowledgeStore: null });
test.after(() => runtime.close());

function reading(text, lines) {
  return runtime.createConversation(text).turn({ text, parse: { sop: lines.join('\n') } }).semantics;
}

test('an opening directive preserves two levels of attached clauses through exact source citations', () => {
  const text = 'Prepare to train before racing.';
  const current = reading(text, [
    ...simple,
    '@race syntax.clause form=nonfinite verb="racing"',
    '@time syntax.relation from=$training to=$race marker="before"',
  ]);
  assert.equal(interpretLegacySemanticGoals(current, { strategy: 'evidence-first' }).status, 'no_licensed_goal');
  const original = structuredClone(current.wires);
  const result = interpretGoverningSemanticGoals(current);
  assert.equal(result.status, 'goal_hypotheses');
  assert.deepEqual(current.wires, original);
  assert.deepEqual(result.circuit.wires.slice(0, original.length), original);
  const [root] = result.roots;
  const [goal] = result.goalCircuits;
  assert.equal(result.roots.length, 1);
  assert.equal(result.goalCircuits.length, 1);
  assert.equal(field(root, 'form'), 'imperative');
  assert.equal(field(root, 'clause'), 'matrix');
  assert.equal(field(root, 'opening_span'), field(root, 'verb_span'));
  const dependents = values(root, 'dependent').map(id => goal.get(id));
  assert.deepEqual(dependents.map(wire => [
    field(wire, 'clause'), field(wire, 'governor'), field(wire, 'relation'), field(wire, 'role'),
  ]).sort(), [['race', 'training', 'time', 'unclassified'], ['training', 'matrix', 'purpose', 'unclassified']]);
  for (const wire of dependents) {
    for (const [citation, owner] of [['verb_span', 'clause'], ['marker_span', 'relation']]) {
      const span = goal.get(field(wire, citation));
      assert.equal(field(span, 'source'), field(wire, owner));
      assert.equal(field(span, 'text'), text.slice(Number(field(span, 'start')), Number(field(span, 'end'))));
    }
  }
  assert.deepEqual(result.circuit.wires.slice(original.length).map(wire => wire.type).sort(), [
    'sem.governing_dependent', 'sem.governing_dependent', 'sem.governing_request',
  ]);
});

test('an inverted question retains one root and separately cites the opener and predicate', () => {
  const result = interpretGoverningSemanticGoals(reading('Could you check whether it rained?', interrogative));
  const [root] = result.roots;
  const [goal] = result.goalCircuits;
  assert.equal(field(root, 'form'), 'interrogative');
  assert.equal(field(goal.get(field(root, 'opening_span')), 'text'), 'Could');
  assert.equal(field(goal.get(field(root, 'verb_span')), 'text'), 'check');
  assert.equal(values(root, 'dependent').length, 1);
});

test('a marked embedded interrogative stays attached to its governing directive', () => {
  const result = interpretGoverningSemanticGoals(reading('Explain why metal rusts.', [
    '@matrix syntax.clause form=imperative verb="Explain"',
    '@child syntax.clause form=interrogative verb="rusts" subject=$metal',
    '@metal syntax.nominal head="metal"',
    '@why syntax.relation from=$matrix to=$child marker="why"',
  ]));
  assert.equal(result.status, 'goal_hypotheses');
  assert.equal(result.roots.length, 1);
  assert.equal(field(result.roots[0], 'form'), 'imperative');
});

test('a wh question can retain a markerless clause without interpreting its role', () => {
  const result = interpretGoverningSemanticGoals(reading('Why did you suggest we wait?', [
    '@matrix syntax.clause form=interrogative verb="suggest" modifier="Why" auxiliary="did" subject=$you',
    '@you syntax.nominal head="you"',
    '@child syntax.clause form=declarative verb="wait" subject=$we',
    '@we syntax.nominal head="we"',
    '@edge syntax.relation from=$matrix to=$child',
  ]));
  assert.equal(result.status, 'goal_hypotheses');
  const [root] = result.roots;
  const child = result.circuit.get(field(root, 'dependent'));
  assert.equal(field(child, 'marker_span'), undefined);
  assert.equal(field(child, 'role'), 'unclassified');
});

test('missing, ambiguous, joined, or quoted governance abstains without inserting wires', () => {
  const examples = [
    reading('Prepare to train.', [matrix, child]),
    reading('Prepare to train.', [...simple, '@second syntax.relation from=$matrix to=$training']),
    reading('Prepare to train.', [matrix, child, edge + ' attachment=ambiguous']),
    reading('Prepare to train.', [...simple, '@back syntax.relation from=$training to=$matrix']),
    reading('Prepare. To train.', simple),
    reading('Prepare "to train".', simple),
    reading('Prepare: to train.', simple),
    reading('Prepare to train and race.', [
      ...simple,
      '@race syntax.clause form=nonfinite verb="race"',
      '@pair syntax.coordination conjunction="and" conjunct=$training conjunct=$race',
    ]),
    reading('Prepare to train.', [matrix.replace('form=imperative', 'form=declarative'), child, edge]),
    reading('Prepare to train.', [matrix, child.replace('form=nonfinite', 'form=imperative'), edge]),
  ];
  for (const current of examples) {
    const result = interpretGoverningSemanticGoals(current);
    assert.equal(result.status, 'unsupported');
    assert.deepEqual(result.circuit.wires, current.wires);
    assert.deepEqual(result.roots, []);
  }
});

test('a missing, foreign, or rewritten source citation cannot license a dependent', () => {
  const { wires } = reading('Prepare to train.', simple);
  const span = wires.find(wire => wire.type === 'turn.lexical_span' && field(wire, 'source') === 'purpose');
  for (const variant of [
    wires.filter(wire => wire !== span),
    wires.map(wire => wire === span ? { ...wire, attrs: { ...wire.attrs, turn: ['$other.turn'] } } : wire),
    wires.map(wire => wire === span ? { ...wire, attrs: { ...wire.attrs, start: ['1'] } } : wire),
  ]) {
    assert.equal(interpretGoverningSemanticGoals(variant).status, 'unsupported');
  }
});

test('reader verification rejects duplicate occurrences and altered multiword geometry', () => {
  const { wires } = reading('Prepare to train beside a field station.', [
    ...simple,
    '@station syntax.nominal dependent="a" head="field station"',
    '@location syntax.relation from=$training to=$station marker="beside"',
  ]);
  assert.equal(interpretGoverningSemanticGoals(wires).status, 'goal_hypotheses');
  const head = wires.find(wire => wire.type === 'turn.lexical_span' && field(wire, 'source') === 'station'
    && field(wire, 'field') === 'head');
  assert.ok(field(head, 'penultimate_end'));
  const verb = wires.find(wire => wire.type === 'turn.lexical_span' && field(wire, 'source') === 'training');
  for (const variant of [
    wires.map(wire => wire === head ? { ...wire, attrs: { ...wire.attrs, penultimate_end: ['1'] } } : wire),
    wires.map(wire => wire === verb ? { ...head, id: verb.id } : wire),
  ]) {
    assert.equal(interpretGoverningSemanticGoals(variant).status, 'unsupported');
  }
});

test('reader verification retains custom observation addresses independent of wire order', () => {
  const { wires } = reading('Prepare to train.', simple);
  const renamed = wires.map(wire => wire.type === 'turn.lexical_span' ? { ...wire, id: 'custom.' + wire.id } : wire).reverse();
  const result = interpretGoverningSemanticGoals(renamed);
  assert.equal(result.status, 'goal_hypotheses');
  assert.ok(field(result.roots[0], 'verb_span').startsWith('custom.'));
  assert.deepEqual(result.circuit.wires.slice(0, renamed.length), renamed);
});
