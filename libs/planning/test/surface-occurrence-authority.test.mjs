import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop, writeVal } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { fixtureStore } from '../../../eval/fixtures/discourse-reference/factual-evidence.mjs';

const name = 'Vélis-Nord';
const prompt = 'What is the capital of ' + name + '? Answer in one word.';
const retrieval = [
  '@question syntax.nominal head="What"',
  '@clause syntax.clause form=interrogative verb="is" complement=$question subject=$property',
  '@property syntax.nominal dependent="the" head="capital"',
  '@of syntax.relation marker="of" from=$property to=$entity',
  '@entity syntax.nominal head=' + JSON.stringify(name + '? Answer'),
  '@format syntax.relation attachment=ambiguous marker="in" from=$clause to=$shape',
  '@shape syntax.nominal dependent="one" head="word"',
].join('\n');
const arithmetic = [
  '@question syntax.nominal head="What"',
  '@clause syntax.clause form=interrogative verb="is" complement=$question subject=$expression',
  '@expression syntax.nominal head="13 plus 29? Answer"',
  '@format syntax.relation marker="with" from=$clause to=$shape',
  '@shape syntax.nominal dependent="only" dependent="the" head="number"',
].join('\n');
const nonfiniteArithmetic = [
  '@question syntax.nominal head="What"',
  '@clause syntax.clause form=interrogative verb="is" complement=$question subject=$left',
  '@left syntax.nominal head="72"',
  '@divided syntax.clause form=nonfinite verb="divided"',
  '@by syntax.relation marker="by" from=$divided to=$right',
  '@right syntax.nominal dependent="8" head="Answer"',
  '@format syntax.relation marker="with" from=$left to=$shape',
  '@shape syntax.nominal dependent="just" dependent="the" head="number"',
  '@operator syntax.relation from=$left to=$divided',
].join('\n');

const store = fixtureStore([
  { id: 'right', relation: 'capital', label: name, value: 'Alba' },
  { id: 'other', relation: 'capital', label: 'Malor-Rive', value: 'Wrong' },
  { id: 'short', relation: 'capital', label: 'Vélis', value: 'Truncated' },
  { id: 'mixed', relation: 'capital', label: name + '? Answer', value: 'Unscoped' },
]);

const ref = value => [writeVal(value, 'ref')];
const str = value => [writeVal(value, 'string')];
const atom = value => [writeVal(value)];
const patch = (wire, slots, id = wire.id) => ({ ...wire, id, attrs: { ...wire.attrs, ...slots } });
const one = (wires, type, predicate = () => true) => {
  const matches = wires.filter(wire => wire.type === type && predicate(wire));
  assert.equal(matches.length, 1, type);
  return matches[0];
};
const fromStage = (turn, stage, surface) => parseSop(turn.stages.find(value => value.name === stage)[surface]);

async function run(text = prompt, grammar = retrieval) {
  const app = await createSynthesizer({ ...store, nluReader: { name: 'surface-proof-fixture' } });
  try {
    return await app.createSession().turn(text, { captureStages: true, syntaxSopOverride: grammar });
  } finally {
    await app.close();
  }
}

function planningInput(turn) {
  return fromStage(turn, 'syntax_to_plan', 'input').filter(wire => wire.id !== 'stage.syntax_to_plan.entry');
}

function plan(input) {
  const { validator, program: [{ stage, registry, limits }] } = compileWireProgram(null, 'syntax_to_plan');
  const actual = input.filter(wire => stage.inputTypes.has(wire.type));
  assert.deepEqual(validator.validate(actual, { strictUnknownTypes: true, referenceWires: input }).violations, []);
  const result = executeWireStage(input, stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  });
  assert.equal(result.status, 'quiescent');
  return result;
}

const lookupGoals = wires => wires.filter(wire => wire.type === 'plan.goal');
const verifyOccurrence = wire => attrFirst(wire, 'status') === 'verified';

test('a projected format edge retains its original owner and retrieval uses only the exact original occurrence', async () => {
  const turn = await run();
  assert.equal(turn.reply, 'Alba');
  const planning = planningInput(turn);
  const relation = one(planning, 'sem.surface_relation', wire => attrFirst(wire, 'mode') === 'projected');
  const parserOwner = one(planning, 'syntax.clause');
  const surfaceOwner = one(planning, 'syntax.nominal', wire => attrFirst(wire, 'head') === name + '? Answer');
  const edge = one(planning, 'syntax.relation', wire => attrFirst(wire, 'marker') === 'in');
  assert.equal(attrFirst(edge, 'from'), parserOwner.id);
  assert.equal(attrFirst(relation, 'edge'), edge.id);
  assert.equal(attrFirst(relation, 'parser_owner'), parserOwner.id);
  assert.equal(attrFirst(relation, 'surface_owner'), surfaceOwner.id);
  const occurrence = one(planning, 'tool.surface_occurrence_result', verifyOccurrence);
  assert.equal(attrFirst(occurrence, 'owner'), surfaceOwner.id);
  assert.equal(attrFirst(occurrence, 'text'), name);
  assert.equal(Number(attrFirst(occurrence, 'start')), prompt.indexOf(name));
  assert.equal(Number(attrFirst(occurrence, 'end')), prompt.indexOf(name) + name.length);
  assert.deepEqual(attrValues(one(plan(planning).outputs, 'plan.goal'), 'label'), [name]);
});

test('same-ID occurrence substitutions cannot alter the label or reactivate an unscoped lookup', async () => {
  const turn = await run();
  const input = planningInput(turn);
  const occurrence = one(input, 'tool.surface_occurrence_result', verifyOccurrence);
  const start = Number(attrFirst(occurrence, 'start'));
  const region = one(input, 'tool.request_region_result', verifyOccurrence);
  const foreign = one(input, 'turn.lexical_span', wire => attrFirst(wire, 'text') === 'capital');
  const foreignOwner = attrFirst(foreign, 'source');
  assert.equal(lookupGoals(plan(input).outputs).length, 1);

  for (const [name, changed] of [
    ['same-length alternate label', { text: str('Malor-Rive') }],
    ['shorter actual slice', { end: atom(start + 'Vélis'.length), text: str('Vélis') }],
    ['longer actual slice including punctuation', { end: atom(start + 'Vélis-Nord?'.length), text: str('Vélis-Nord?') }],
    ['crossed owner', { owner: ref(foreignOwner) }],
    ['crossed span', { span: ref(foreign.id) }],
    ['crossed pair with true surface bytes', {
      owner: ref(foreignOwner), span: ref(foreign.id), text: str('capital'),
      start: atom(attrFirst(foreign, 'start')), end: atom(attrFirst(foreign, 'end')),
    }],
    ['unattested result carries a region', { region: ref(region.id) }],
  ]) {
    const result = plan(input.map(wire => wire.id === occurrence.id ? patch(wire, changed) : wire));
    assert.deepEqual(lookupGoals(result.outputs), [], name);
  }

  const original = one(input, 'turn.lexical_span', wire => wire.id === attrFirst(occurrence, 'span'));
  const split = Number(attrFirst(region, 'end'));
  for (const value of ['Vélis', 'Vélis-Nord?']) {
    const end = start + value.length;
    const result = plan(input.map(wire => {
      if (wire.id === original.id) return patch(wire, { penultimate_end: atom(end) });
      if (wire.id === occurrence.id) return patch(wire, {
        end: atom(end), text: str(value), gap: str(prompt.slice(end, split)),
      });
      return wire;
    }));
    assert.deepEqual(lookupGoals(result.outputs), [], 'synchronized endpoint and occurrence edit: ' + value);
  }
});

test('competing paths and an unowned syntax member cannot clear the original graph', async () => {
  const turn = await run();
  const input = planningInput(turn);
  const relation = one(input, 'sem.surface_relation', wire => attrFirst(wire, 'mode') === 'projected');
  const foreign = one(input, 'syntax.nominal', wire => attrFirst(wire, 'head') === 'word');
  const parserOwner = attrFirst(relation, 'parser_owner');
  for (const forged of [
    patch(relation, { parser_owner: ref(foreign.id) }),
    patch(relation, { surface_owner: ref(foreign.id) }),
    patch(relation, { path: [...relation.attrs.path, ...ref(foreign.id)] }),
    patch(relation, { path: relation.attrs.path.filter(value => value !== ref(parserOwner)[0]) }),
    patch(relation, { edge_path: [] }),
  ]) {
    const result = plan(input.map(wire => wire.id === relation.id ? forged : wire));
    assert.deepEqual(lookupGoals(result.outputs), []);
  }
  const original = one(input, 'syntax.relation', wire => attrFirst(wire, 'marker') === 'of');
  const first = one(input, 'turn.lexical_span', wire => attrFirst(wire, 'source') === original.id);
  const second = patch(original, {}, 'fixture.second_owner_edge');
  const duplicatedSpan = patch(first, { source: ref(second.id) }, 'fixture.second_owner_span');
  const extra = parseSop('@extra syntax.nominal head="unclaimed"')[0];
  for (const added of [[second, duplicatedSpan], [extra]]) {
    assert.deepEqual(lookupGoals(plan([...input, ...added]).outputs), []);
  }
});

test('scoped literal arithmetic uses the verified content region and keeps unrelated clauses unresolved', async () => {
  const text = 'What is 13 plus 29? Answer with only the number.';
  const turn = await run(text, arithmetic);
  assert.equal(turn.reply, '42');
  const input = planningInput(turn);
  const relation = one(input, 'sem.surface_relation', wire => attrFirst(wire, 'mode') === 'projected');
  assert.equal(attrFirst(relation, 'parser_owner'), one(input, 'syntax.clause').id);
  assert.equal(attrFirst(relation, 'surface_owner'),
    one(input, 'syntax.nominal', wire => attrFirst(wire, 'head') === '13 plus 29? Answer').id);
  assert.equal(attrFirst(one(input, 'tool.request_region_result', verifyOccurrence), 'text'), 'What is 13 plus 29? ');
  const extra = parseSop('@other_action syntax.clause form=nonfinite verb="divided"')[0];
  const changed = plan([...input, extra]);
  assert.ok(!changed.outputs.some(wire => /^plan\.(?:goal|arithmetic_goal)$/u.test(wire.type)));
});

test('the projected presentation scope coexists with an independently owned nonfinite operator', async () => {
  const text = 'What is 72 divided by 8? Answer with just the number.';
  const turn = await run(text, nonfiniteArithmetic);
  const input = planningInput(turn);
  const relation = one(input, 'sem.surface_relation', wire => attrFirst(wire, 'mode') === 'projected');
  const parserOwner = one(input, 'syntax.nominal', wire => attrFirst(wire, 'head') === '72');
  const surfaceOwner = one(input, 'syntax.nominal', wire => attrFirst(wire, 'head') === 'Answer');
  assert.equal(attrFirst(relation, 'parser_owner'), parserOwner.id);
  assert.equal(attrFirst(relation, 'surface_owner'), surfaceOwner.id);
  assert.equal(attrFirst(one(input, 'tool.request_region_result', verifyOccurrence), 'text'), 'What is 72 divided by 8? ');
  const operator = one(turn.circuit.wires, 'ground.expression_operator_clause');
  const clause = one(input, 'syntax.clause', wire => attrFirst(wire, 'form') === 'nonfinite');
  const argument = one(input, 'syntax.relation', wire => attrFirst(wire, 'marker') === 'by');
  assert.equal(attrFirst(operator, 'clause'), clause.id);
  assert.equal(attrFirst(operator, 'argument'), argument.id);
  assert.equal(attrFirst(operator, 'left'), parserOwner.id);
  assert.equal(attrFirst(operator, 'right'), surfaceOwner.id);
  assert.equal(turn.reply, '9');
});
