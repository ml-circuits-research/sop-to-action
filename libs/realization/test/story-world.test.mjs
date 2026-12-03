import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { parseGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { composeText } from '../src/composition.mjs';
import { executeStatePlan, searchStateSpace } from '../../execution/src/state-space.mjs';

const read = (path) => readFileSync(new URL('../../../knowledge/' + path, import.meta.url), 'utf8');
const world = parseSop(read('preferences/defaults/story-world.sop'));
const templates = parseSop(read('cnl/story.sop'));
const rules = parseGraphRules(read('stages/result-to-reply/story.sop'));
const [goal, policy] = parseSop('@goal plan.artifact_goal artifact=story source=$clause object=$object\n'
  + '@policy state.search_policy max_actions=32 max_states=128 max_steps=12');

function planned(domain, actor, { remove = [], role } = {}) {
  const problem = structuredClone(world.find((wire) =>
    wire.type === 'state.problem' && attrFirst(wire, 'domain') === domain));
  problem.attrs.initial = problem.attrs.initial.filter((value) => !remove.includes(value));
  const actions = world.filter((wire) => wire.type === 'state.action' && attrFirst(wire, 'domain') === domain);
  const [binding] = parseSop('@actor plan.actor_binding goal=$goal domain=' + domain + ' actor=' + JSON.stringify(actor)
    + (role ? ' role=' + JSON.stringify(role) : ''));
  const { add: planned } = searchStateSpace([goal, binding, problem, policy, ...actions], { id: 'search' });
  const plan = planned.find(({ type }) => type === 'plan.state_plan');
  const steps = planned.filter(({ type }) => type === 'plan.state_step');
  const [result] = executeStatePlan([plan, problem, binding, ...steps, ...actions], { id: 'execute' }).add;
  const actionById = new Map(actions.map((wire) => [wire.id, wire]));
  const events = steps.map((step) => {
    const action = actionById.get(attrFirst(step, 'action'));
    const before = attrValues(step, 'before');
    const after = attrValues(step, 'after');
    assert.ok(attrValues(action, 'requires').every((fact) => before.includes(fact)));
    assert.ok(attrValues(action, 'adds').every((fact) => after.includes(fact)));
    assert.ok(attrValues(action, 'removes').every((fact) => !after.includes(fact)));
    return attrFirst(action, 'event');
  });
  const { wires } = runGraphProgram([problem, binding, ...actions, ...steps, result, ...templates], rules);
  return { result, events, wires };
}

function realize({ result, wires }) {
  const [compose] = wires.filter(({ type }) => type === 'cnl.compose');
  assert.ok(compose);
  const byId = new Map(wires.map((wire) => [wire.id, wire]));
  const inputs = attrValues(compose, 'input').map((id) => byId.get(id));
  const [reply] = composeText(inputs, compose).add;
  assert.equal(attrFirst(reply, 'source'), result.id);
  assert.deepEqual(attrValues(compose, 'part'), attrValues(result, 'step'));
  return { text: attrFirst(reply, 'text'), compose, inputs };
}

test('traveller trajectory uses a different evidenced route when materials are unavailable', () => {
  const repair = planned('traveller', 'The traveller');
  const ferry = planned('traveller', 'The travellers', { remove: ['spare_planks'] });
  assert.deepEqual(repair.events, ['assess_route', 'gather_planks', 'brace_bridge', 'cross_bridge']);
  assert.deepEqual(ferry.events, ['assess_route', 'find_ferry', 'release_ferry', 'cross_ferry']);
  assert.match(realize(repair).text, /The traveller crossed before the light faded[.]/u);
  assert.match(realize(ferry).text, /The travellers reached the opposite bank by pushing/u);
  assert.doesNotMatch(realize(ferry).text, /wedged the planks/u);
  for (const { result } of [repair, ferry]) assert.ok(attrValues(result, 'final').includes('across_river'));
});

test('small-animal and named-hero bindings keep their roles and use their own reachable goals', () => {
  assert.ok(planned('burrower', 'The rabbit').events.includes('trace_gap'));
  assert.ok(planned('named_character', 'Mira').events.includes('brace_roots'));
  const rabbit = planned('burrower', 'The rabbit', { remove: ['grass_trail'] });
  assert.deepEqual(rabbit.events, ['assess_route', 'inspect_bark', 'push_bark', 'gather_greens', 'return_with_food']);
  assert.match(realize(rabbit).text, /The rabbit took the same way back and ate the greens/u);
  const hero = planned('named_character', 'Mira', { role: 'a hero', remove: ['strong_branch'] });
  assert.deepEqual(hero.events, ['locate_cub', 'loosen_soil', 'clear_exit', 'guide_cub_out']);
  const story = realize(hero).text;
  assert.match(story, /^Mira was a hero[.] Mira followed a thin whine/u);
  assert.match(story, /Mira coaxed the fox cub through the opening/u);
  assert.doesNotMatch(story, /The rabbit|The traveller|the branch held/iu);
  assert.ok(attrValues(hero.result, 'final').includes('cub_safe'));
});

test('unreachable worlds use the CNL refusal and generic composition rejects broken provenance', () => {
  const unreachable = planned('traveller', 'The traveller', { remove: ['spare_planks', 'ferry_tethered'] });
  assert.equal(attrFirst(unreachable.result, 'status'), 'state_unreachable');
  assert.equal(unreachable.wires.filter(({ type }) => type === 'cnl.compose').length, 0);
  const [decline] = unreachable.wires.filter(({ type }) => type === 'cnl.render');
  assert.deepEqual(attrValues(decline, 'input'), [unreachable.result.id, 'story.unreachable']);

  const { compose, inputs } = realize(planned('traveller', 'The traveller'));
  const altered = structuredClone(inputs);
  const fragment = altered.find(({ type }) => type === 'cnl.fragment');
  fragment.attrs.source = ['$unrelated'];
  assert.throws(() => composeText(altered, compose), /Invalid CNL fragment/u);
});
