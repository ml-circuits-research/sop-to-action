import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const namespace = 'http://www.wikidata.org/entity/';
const resource = (id) => namespace + id;
const records = parseSop([
  '@record.france kb.record label="France" relation=description value="Description of France." source=fixture source_id="fixture:france"',
  '@record.portugal kb.record label="Portugal" relation=description value="Description of Portugal." source=fixture source_id="fixture:portugal"',
].join('\n'));
const edges = parseSop([
  '@edge.france kb.edge subject="' + resource('Q142') + '" predicate="http://www.wikidata.org/prop/direct/P36" object="' + resource('Q90') + '" source=fixture source_id="fixture:paris"',
  '@edge.portugal kb.edge subject="' + resource('Q45') + '" predicate="http://www.wikidata.org/prop/direct/P36" object="' + resource('Q597') + '" source=fixture source_id="fixture:lisbon"',
  '@edge.belgium kb.edge subject="' + resource('Q31') + '" predicate="http://www.wikidata.org/prop/direct/P36" object="' + resource('Q239') + '" source=fixture source_id="fixture:brussels"',
].join('\n'));
const aliases = [
  ['Q142', 'France'], ['Q45', 'Portugal'], ['Q31', 'Belgium'],
  ['Q90', 'Paris'], ['Q597', 'Lisbon'], ['Q239', 'Brussels'],
].map(([id, label]) => [resource(id), label]);

const description = [
  '@what syntax.nominal head="What"',
  '@original syntax.clause form=interrogative verb="is" subject=$entity complement=$what',
  '@entity syntax.nominal head="France"',
].join('\n');
const capital = [
  '@what syntax.nominal head="What"',
  '@original syntax.clause form=interrogative verb="is" subject=$attribute complement=$what',
  '@attribute syntax.nominal dependent="the" head="capital"',
  '@of syntax.relation marker="of" from=$attribute to=$entity',
  '@entity syntax.nominal head="France"',
].join('\n');
const and = (label, clauseFields = ' discourse="And"') => [
  '@fragment syntax.clause form=fragment complement=$entity' + clauseFields,
  '@entity syntax.nominal head=' + JSON.stringify(label),
].join('\n');
const about = (label, clauseFields = '') => [
  '@what syntax.nominal head="What"',
  '@fragment syntax.clause form=fragment complement=$what' + clauseFields,
  '@about syntax.relation marker="about" from=$fragment to=$entity',
  '@entity syntax.nominal head=' + JSON.stringify(label),
].join('\n');
const turn = (session, text, syntaxSopOverride) => session.turn(text, { syntaxSopOverride, captureStages: true });
const prime = (session) => turn(session, 'What is France?', description);

async function open(t) {
  const synth = await createSynthesizer({
    storage: 'memory', records, edges, aliases, nluReader: { name: 'followup-fixture' },
  });
  t.after(() => synth.close());
  return synth;
}

function contextGoal(result, kind, relation, previous, entity) {
  const { circuit } = result;
  const [goal] = circuit.byType('plan.goal');
  const focused = circuit.get(attrFirst(goal, 'context'));
  assert.equal(focused.type, 'session.focus');
  assert.deepEqual(['kind', 'relation', 'entity'].map((key) => attrFirst(focused, key)), [kind, relation, previous]);
  assert.deepEqual(['source', 'label', 'relation'].map((key) => attrFirst(goal, key)), ['fragment', entity, relation]);
  assert.equal(attrFirst(goal, 'property_source'), kind === 'property' ? focused.id : undefined);
  return { goal, focused };
}

test('a descriptive follow-up uses the new nominal and keeps one sourced lookup', async (t) => {
  const synth = await open(t);
  const session = synth.createSession();
  assert.equal((await prime(session)).meta.status, 'found');
  const result = await turn(session, 'And Portugal?', and('Portugal'));
  const { goal } = contextGoal(result, 'description', 'description', 'France', 'Portugal');
  assert.equal(result.reply, 'Description of Portugal.');
  const [step] = result.circuit.byType('plan.step');
  assert.equal(attrFirst(step, 'goal'), goal.id);
  assert.equal(attrFirst(step, 'operation'), 'lookup');
  assert.deepEqual(attrValues(result.circuit.byType('tool.result')[0], 'evidence'), ['record.portugal']);
  assert.equal(result.circuit.byType('syntax.relation').length, 0);
});

test('property follow-ups inherit the selected relation and attribute across successive new entities', async (t) => {
  const synth = await open(t);
  const session = synth.createSession();
  assert.equal((await turn(session, 'What is the capital of France?', capital)).meta.status, 'found');
  for (const [text, syntax, entity, previous, evidence, value] of [
    ['What about Portugal?', about('Portugal'), 'Portugal', 'France', 'edge.portugal', 'Lisbon'],
    ['And what about Belgium?', about('Belgium', ' discourse="And"'), 'Belgium', 'Portugal', 'edge.belgium', 'Brussels'],
  ]) {
    const result = await turn(session, text, syntax);
    const { goal, focused } = contextGoal(result, 'property', 'capital', previous, entity);
    assert.equal(attrFirst(focused, 'attribute'), 'capital');
    const [step] = result.circuit.byType('plan.step');
    assert.deepEqual(['goal', 'label', 'operation', 'predicate'].map((key) => attrFirst(step, key)),
      [goal.id, entity, 'graph_lookup', 'http://www.wikidata.org/prop/direct/P36']);
    const [statement] = result.circuit.byType('cnl.property_statement');
    assert.deepEqual(['attribute', 'entity', 'value'].map((key) => attrFirst(statement, key)), ['capital', entity, value]);
    assert.deepEqual(attrValues(result.circuit.byType('tool.result')[0], 'evidence'), [evidence]);
    assert.equal(result.circuit.byType('syntax.relation').some((wire) => attrFirst(wire, 'marker') === 'of'), false);
    assert.equal(result.meta.status, 'found');
  }
});

test('an unrelated arithmetic turn leaves the factual topic available, with its original turn', async (t) => {
  const synth = await open(t);
  const session = synth.createSession();
  assert.equal((await turn(session, 'What is the capital of France?', capital)).meta.status, 'found');
  const arithmetic = await turn(session, 'What is 3 + 4?', description.replace('France', '3 + 4'));
  assert.equal(arithmetic.reply, '7');
  assert.equal(arithmetic.stages.find(({ name }) => name === 'session_export').outputCount, 0);

  const next = await turn(session, 'What about Portugal?', about('Portugal'));
  const { goal, focused } = contextGoal(next, 'property', 'capital', 'France', 'Portugal');
  const view = next.circuit.get('session.history_view');
  assert.equal(attrFirst(focused, 'turn'), '1');
  assert.equal(attrFirst(view, 'source_turn'), '1');
  assert.equal(attrFirst(view, 'current_turn'), '3');
  assert.ok(attrValues(view, 'input').includes(focused.id));
  const [step] = next.circuit.byType('plan.step');
  assert.equal(attrFirst(step, 'goal'), goal.id);
  assert.deepEqual(attrValues(next.circuit.byType('tool.result')[0], 'evidence'), ['edge.portugal']);
  assert.equal(next.reply, 'The capital of Portugal is Lisbon.');
});

test('an explicit new description replaces the older property when a later fragment is interpreted', async (t) => {
  const synth = await open(t);
  const session = synth.createSession();
  await turn(session, 'What is the capital of Portugal?', capital.replace('France', 'Portugal'));
  await prime(session);
  const unrelated = await turn(session, 'Thanks for the explanation.', '');
  assert.equal(unrelated.stages.find(({ name }) => name === 'session_export').outputCount, 0);
  const next = await turn(session, 'And Portugal?', and('Portugal'));
  const { focused } = contextGoal(next, 'description', 'description', 'France', 'Portugal');
  assert.equal(attrFirst(focused, 'turn'), '2');
  assert.equal(attrFirst(next.circuit.get('session.history_view'), 'source_turn'), '2');
  assert.equal(next.reply, 'Description of Portugal.');
  assert.equal(next.circuit.byType('session.focus').some(wire => attrFirst(wire, 'turn') === '1'), false);
});

test('a delayed possessive binds to the retained original description and exact mention', async (t) => {
  const synth = await open(t);
  const session = synth.createSession();
  const first = await prime(session);
  const origin = first.circuit.byType('session.focus')[0];
  const gratitude = await turn(session, 'Thanks.', '');
  assert.equal(gratitude.stages.find(({ name }) => name === 'session_export').outputCount, 0);
  await turn(session, 'One more question.', '');
  const result = await turn(session, 'What is its capital?', capital
    .replace('dependent="the"', 'dependent="its"')
    .split('\n').filter(line => !line.startsWith('@of ') && !line.startsWith('@entity ')).join('\n'));
  const [reference] = result.circuit.byType('sem.reference');
  const focus = result.circuit.get(attrFirst(reference, 'focus'));
  const view = result.circuit.get('session.history_view');
  const mention = result.circuit.get(attrFirst(reference, 'mention'));
  const span = result.circuit.get(attrFirst(mention, 'span'));
  assert.equal(focus.id, 'carry.1.' + origin.id);
  assert.deepEqual(focus.attrs, origin.attrs);
  assert.equal(attrFirst(view, 'source_turn'), '1');
  assert.equal(attrFirst(view, 'current_turn'), '4');
  assert.equal(attrFirst(span, 'text'), 'its');
  assert.equal(attrFirst(span, 'turn'), 'turn.input');
  assert.equal(attrFirst(result.circuit.byType('plan.goal')[0], 'property_source'), reference.id);
  assert.deepEqual(attrValues(result.circuit.byType('tool.result')[0], 'evidence'), ['edge.france']);
  assert.equal(result.reply, 'Paris');
});

test('a focus does not license bare, quoted, negative, comparative, revision, or qualified fragments', async (t) => {
  const synth = await open(t);
  for (const [text, syntax] of [
    ['Portugal?', and('Portugal', '')],
    ['And Portugal.', and('Portugal')],
    ['“And Portugal?”', and('Portugal')],
    ['And not Portugal?', and('Portugal', ' discourse="And" negation="not"')],
    ['And examples?', and('examples')],
    ['What about it?', about('it')],
    ['What about France?', about('France')],
    ['What about Portugal in 1900?', about('Portugal') + '\n@scope syntax.nominal head="1900"\n@time syntax.relation marker="in" from=$entity to=$scope'],
    ['What about Portugal versus Spain?', about('Portugal') + '\n@other syntax.nominal head="Spain"\n@comparison syntax.relation marker="versus" from=$entity to=$other'],
    ['Is Portugal?', '@polar syntax.clause form=interrogative verb="is" subject=$entity\n@entity syntax.nominal head="Portugal"'],
    ['What about Portugal? Answer briefly.', about('Portugal') + '\n@style syntax.clause form=imperative verb="answer" modifier="briefly"'],
  ]) {
    const session = synth.createSession();
    await prime(session);
    const result = await turn(session, text, syntax);
    assert.deepEqual(result.circuit.byType('plan.goal'), [], text);
    assert.equal(result.meta.status, 'unsupported', text);
  }
});

test('no focus carries across a session boundary or survives an unsuccessful intervening turn', async (t) => {
  const synth = await open(t);
  const session = synth.createSession();
  await prime(session);
  const empty = await turn(synth.createSession(), 'And Portugal?', and('Portugal'));
  assert.deepEqual(empty.circuit.byType('plan.goal'), []);
  const unsuccessful = await turn(session, 'And Norway?', and('Norway'));
  assert.equal(unsuccessful.meta.status, 'missing');
  const [boundary] = unsuccessful.circuit.byType('session.history_boundary');
  const [failedGoal] = unsuccessful.circuit.byType('plan.goal');
  assert.equal(attrFirst(boundary, 'turn'), '2');
  assert.equal(attrFirst(boundary, 'source_id'), failedGoal.id);
  const after = await turn(session, 'And Portugal?', and('Portugal'));
  assert.deepEqual(after.circuit.byType('plan.goal'), []);
  assert.equal(after.meta.status, 'unsupported');

  await prime(session);
  assert.equal((await turn(session, '', '')).meta.status, 'unsupported');
  const afterEmpty = await turn(session, 'And Portugal?', and('Portugal'));
  assert.deepEqual(afterEmpty.circuit.byType('plan.goal'), []);
  assert.equal(afterEmpty.meta.status, 'unsupported');
});

test('a verified one-word property answer exports its factual focus for the next entity', async (t) => {
  const synth = await open(t);
  const session = synth.createSession();
  const format = [
    '@answer syntax.clause form=imperative verb="Answer"',
    '@with syntax.relation from=$answer to=$word marker="with"',
    '@word syntax.nominal head="word" dependent="one"',
  ].join('\n');
  const first = await turn(session, 'What is the capital of France? Answer with one word.', capital + '\n' + format);
  assert.equal(first.reply, 'Paris');
  const next = await turn(session, 'And Portugal?', and('Portugal'));
  contextGoal(next, 'property', 'capital', 'France', 'Portugal');
  assert.deepEqual(attrValues(next.circuit.byType('tool.result')[0], 'evidence'), ['edge.portugal']);
  const missing = await turn(session, 'What is the capital of Atlantis? Answer with one word.',
    capital.replace('France', 'Atlantis') + '\n' + format);
  assert.equal(missing.meta.status, 'missing');
  const afterMissing = await turn(session, 'And Belgium?', and('Belgium'));
  assert.equal(afterMissing.meta.status, 'unsupported');

});
