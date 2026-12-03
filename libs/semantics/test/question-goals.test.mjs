import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { explainPlanningArguments } from '../../planning/src/index.mjs';
import { projectCommandCandidates } from '../src/command-candidate.mjs';
import { projectCommandRoles } from '../src/command-roles.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';
import { semanticGoalCircuits } from '../src/goal-circuits.mjs';
import { projectQuestionGoals } from '../src/question-goals.mjs';

const goal = 'sem.request_goal';
const question = 'sem.question_candidate';
const polar = [
  '@q syntax.clause form=interrogative auxiliary="Can" verb="frobnicate" subject=$person complement=$item',
  '@person syntax.nominal head="you"',
  '@item syntax.nominal head="sensor" dependent="the"',
];
const where = [
  '@q syntax.clause form=interrogative modifier="Where" auxiliary="did" verb="unseal" subject=$person complement=$item',
  '@person syntax.nominal head="they"',
  '@item syntax.nominal head="sample" dependent="the"',
  '@shipping syntax.nominal head="warehouse" dependent="the"',
  '@edge syntax.relation from=$q to=$shipping marker="near"',
];

function reader(t) {
  const dialogue = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => dialogue.close());
  const conversation = dialogue.createConversation(t.name);
  return (text, sop) => new Circuit(conversation.turn({
    text, parse: { status: 'parsed', candidateCount: 1, sop: sop.join('\n') },
  }).semantics.wires);
}

function only(circuit, type) {
  const wires = circuit.byType(type);
  assert.equal(wires.length, 1, type);
  return wires[0];
}

function exactSpan(circuit, witness, slot, expected) {
  const span = circuit.get(attrFirst(witness, slot));
  assert.equal(span?.type, 'turn.lexical_span');
  const source = circuit.get(attrFirst(span, 'turn'));
  const start = Number(attrFirst(span, 'start'));
  const end = Number(attrFirst(span, 'end'));
  assert.equal(attrFirst(source, 'text').slice(start, end), expected);
  assert.equal(attrFirst(span, 'text'), expected);
  return span;
}

test('polar goals preserve an unknown verb and a proposition that remains unsettled', t => {
  const read = reader(t);
  const syntax = read('Can you frobnicate the sensor?', polar);
  const result = projectQuestionGoals(syntax);
  const candidate = only(result, question);
  assert.equal(attrFirst(candidate, 'target'), 'proposition_truth');
  assert.equal(attrFirst(candidate, 'intent'), 'question_or_request');
  exactSpan(result, candidate, 'opening_span', 'Can');
  exactSpan(result, candidate, 'verb_span', 'frobnicate');
  exactSpan(result, candidate, 'subject_span', 'you');
  assert.deepEqual(result.wires.slice(0, syntax.wires.length), syntax.wires);
  const [graph] = semanticGoalCircuits(result);
  const projected = only(graph, goal);
  assert.equal(attrFirst(projected, 'candidate'), candidate.id);
  assert.equal(attrFirst(projected, 'turn'), attrFirst(candidate, 'turn'));
  assert.equal(attrFirst(projected, 'clause'), attrFirst(candidate, 'clause'));
});

test('direct WH goals retain a marked relation with attested spans', t => {
  const syntax = reader(t)('Where did they unseal the sample near the warehouse?', where);
  const result = projectQuestionGoals(syntax);
  const candidate = only(result, question);
  assert.equal(attrFirst(candidate, 'target'), 'unknown_value');
  assert.equal(attrFirst(candidate, 'intent'), 'underdetermined');
  exactSpan(result, candidate, 'opening_span', 'Where');
  exactSpan(result, candidate, 'verb_span', 'unseal');
  const relation = only(result, 'sem.question_relation');
  assert.deepEqual(attrValues(candidate, 'relation'), [relation.id]);
  assert.equal(attrFirst(relation, 'edge'), 'edge');
  exactSpan(result, relation, 'owner_span', 'unseal');
  exactSpan(result, relation, 'marker_span', 'near');
  exactSpan(result, relation, 'target_span', 'warehouse');
  assert.equal(only(semanticGoalCircuits(result)[0], 'sem.question_relation').id, relation.id);
});

test('an exact question survives when its marked relation has a stale witness', t => {
  const syntax = reader(t)('Where did they unseal the sample near the warehouse?', where);
  const marker = syntax.byType('turn.lexical_span').find(wire => attrFirst(wire, 'source') === 'edge');
  assert.ok(marker);
  syntax.rewriteWire(marker.id, { start: ['0'] }, { replace: false });
  const result = projectQuestionGoals(syntax);
  assert.equal(attrFirst(only(result, question), 'target'), 'unknown_value');
  assert.deepEqual(attrValues(only(result, question), 'relation'), []);
  assert.deepEqual(result.byType('sem.question_relation'), []);
});

test('WH subjects, WH determiners, and copular polar openings use grammar and exact surface anchors', t => {
  const read = reader(t);
  const fixtures = [
    ['Who called?', 'unknown_value', [
      '@q syntax.clause form=interrogative verb="called" subject=$person',
      '@person syntax.nominal head="Who"',
    ]],
    ['Which device works?', 'unknown_value', [
      '@q syntax.clause form=interrogative verb="works" subject=$device',
      '@device syntax.nominal head="device" dependent="Which"',
    ]],
    ['Is the sensor awake?', 'proposition_truth', [
      '@q syntax.clause form=interrogative verb="Is" subject=$item modifier="awake"',
      '@item syntax.nominal head="sensor" dependent="the"',
    ]],
  ];
  for (const [text, expected, sop] of fixtures) {
    const graph = projectQuestionGoals(read(text, sop));
    const candidate = only(graph, question);
    assert.equal(attrFirst(candidate, 'target'), expected, text);
    exactSpan(graph, candidate, 'opening_span', text.split(' ')[0]);
  }
});

test('structural counterexamples cannot produce question goals', t => {
  const read = reader(t);
  for (const [text, sop] of [
    ['“Can you frobnicate the sensor?”', polar],
    ['They asked. Can you frobnicate the sensor?', polar],
    ['Can you frobnicate the sensor.', polar],
    ['Can you frobnicate the sensor? Are you trained?', [...polar, '@second syntax.clause form=interrogative verb="Are"']],
    ['Can you frobnicate the sensor?', [polar[0].replace('interrogative', 'declarative'), ...polar.slice(1)]],
    ['You can frobnicate the sensor?', [polar[0].replace('"Can"', '"can"'), ...polar.slice(1)]],
    ['Can you frobnicate the sensor?', [...polar, '@reported syntax.relation from=$item to=$q marker="if"']],
  ]) {
    assert.deepEqual(projectQuestionGoals(read(text, sop)).byType(goal), [], text);
  }
  const input = read('Can you frobnicate the sensor?', polar);
  const speaker = input.byType('dialogue.current')[0];
  input.rewriteWire(speaker.id, { speaker: ['assistant'] }, { replace: false });
  assert.deepEqual(projectQuestionGoals(input).byType(goal), []);
  input.rewriteWire(speaker.id, { speaker: ['user'] }, { replace: false });
  const verb = input.byType('turn.lexical_span').find(wire => attrFirst(wire, 'field') === 'verb');
  input.rewriteWire(verb.id, { start: ['0'] }, { replace: false });
  assert.deepEqual(projectQuestionGoals(input).byType(goal), []);
});

test('a question pass preserves existing command goals and isolates goal addresses', t => {
  const read = reader(t);
  const commands = projectCommandRoles(projectCommandCandidates(read('Calibrate the sensor.', [
    '@q syntax.clause form=imperative verb="Calibrate" complement=$item',
    '@item syntax.nominal head="sensor" dependent="the"',
  ]).wires));
  assert.deepEqual(projectQuestionGoals(commands).wires, commands.wires);
  const input = projectCommandRoles(projectCommandCandidates(read('Can you frobnicate the sensor?', polar).wires));
  assert.equal(input.byType(goal).length, 0);
  const interpreted = projectQuestionGoals(input);
  assert.equal(interpreted.byType(goal).length, 1);
  assert.throws(() => projectQuestionGoals(interpreted), /derived by this entry/u);
});

test('a standalone question goal slice retains the evidence needed to recheck an available property reading', t => {
  const portugal = 'http://www.wikidata.org/entity/Q45';
  const capital = 'http://www.wikidata.org/prop/direct/P36';
  const store = openKnowledgeStore({
    storage: 'memory',
    aliases: [[portugal, 'Portugal']],
    edges: parseSop('@lisbon kb.edge subject="' + portugal + '" predicate="' + capital
      + '" object="http://www.wikidata.org/entity/Q597" source=wikidata5m source_id="fixture:lisbon"'),
  });
  const runtime = createDialogueSemantics({ knowledgeStore: store });
  t.after(() => { runtime.close(); store.close(); });
  const conversation = runtime.createConversation(t.name);
  conversation.turn({
    text: 'Describe Portugal.',
    parse: { sop: '@topic syntax.nominal head="Portugal"\n@description syntax.clause form=imperative verb="Describe" complement=$topic' },
  });
  const { semantics } = conversation.turn({
    text: 'What is its capital?',
    parse: { sop: [
      '@wh syntax.nominal head="What"',
      '@property syntax.nominal dependent="its" head="capital"',
      '@q syntax.clause form=interrogative verb="is" subject=$property complement=$wh',
    ].join('\n') },
  });
  const graph = projectQuestionGoals(semantics.wires);
  const [slice] = semanticGoalCircuits(graph);
  const unchanged = slice.toSop();
  assert.equal(attrFirst(only(slice, 'relation.demand'), 'predicate'), capital);
  assert.equal(attrFirst(only(slice, 'relation.result'), 'status'), 'assumed');
  only(slice, 'sem.candidate_license');

  const full = explainPlanningArguments(graph.wires);
  const fromSlice = explainPlanningArguments(slice.wires);
  for (const result of [full, fromSlice]) {
    const admission = only(result, 'plan.argument_admission');
    assert.equal(attrFirst(admission, 'status'), 'admitted');
    assert.equal(attrFirst(admission, 'entity'), portugal);
  }

  const unrelated = parseSop('@alternate plan.read_only_argument_consumer use=read_only_lookup predicate="urn:unrelated"');
  const unrelatedPlan = explainPlanningArguments(slice.wires, { consumers: unrelated });
  assert.deepEqual(unrelatedPlan.byType('plan.argument_request'), []);
  assert.equal(slice.toSop(), unchanged);
  assert.equal(semanticGoalCircuits(projectQuestionGoals(semantics.wires))[0].toSop(), unchanged);
});
