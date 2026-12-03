import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { parseGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { splitSentencesClean } from '../../../src/nlu/reader.mjs';
import { composeBounded } from '../src/bounded-composition.mjs';
import { executeStatePlan, searchStateSpace } from '../../execution/src/state-space.mjs';

const read = (path) => readFileSync(new URL('../../../knowledge/' + path, import.meta.url), 'utf8');
const world = parseSop(read('preferences/defaults/story-world.sop'));
const templates = parseSop(read('cnl/story.sop') + '\n' + read('cnl/bounded-story.sop'));
const rules = parseGraphRules(read('stages/result-to-reply/story.sop') + '\n'
  + read('stages/result-to-reply/bounded-story.sop'));

function fixture(count, { second, actor = 'Mira', role = 'a hero', domain = 'named_character', catalog = templates } = {}) {
  const problem = world.find((wire) => wire.type === 'state.problem' && attrFirst(wire, 'domain') === domain);
  const actions = world.filter((wire) => wire.type === 'state.action' && attrFirst(wire, 'domain') === domain);
  const [goal, policy, binding, ...bounds] = parseSop([
    '@goal plan.artifact_goal artifact=story source=$clause object=$object',
    '@policy state.search_policy max_actions=32 max_states=128 max_steps=12',
    '@actor plan.actor_binding goal=$goal domain=' + domain + ' actor=' + JSON.stringify(actor)
      + (role ? ' role=' + JSON.stringify(role) : ''),
    ...[count, second].flatMap((limit, index) => limit ? [
      '@bound' + index + ' plan.output_bound goal=$goal source=$count unit=sentence min=' + limit + ' max=' + limit,
    ] : []),
  ].join('\n'));
  const { add } = searchStateSpace([goal, policy, problem, binding, ...actions], { id: 'search' });
  const plan = add.find(({ type }) => type === 'plan.state_plan');
  const steps = add.filter(({ type }) => type === 'plan.state_step');
  const [result] = executeStatePlan([plan, problem, binding, ...steps, ...actions], { id: 'execute' }).add;
  const { wires } = runGraphProgram([goal, problem, binding, ...bounds, ...actions, ...steps, result, ...catalog], rules);
  const activations = wires.filter(({ type }) => type === 'cnl.bounded_compose');
  const byId = new Map(wires.map((wire) => [wire.id, wire]));
  const [node] = activations;
  const inputs = node && attrValues(node, 'input').map((id) => byId.get(id));
  return { wires, activations, node, inputs, result };
}

test('bounded rules select one activation and preserve named role, all events, order and observable count', () => {
  for (const count of [3, 4, 6]) {
    const { activations, wires, inputs, node, result } = fixture(count);
    assert.equal(activations.length, 1);
    assert.equal(wires.filter(({ type }) => type === 'cnl.compose').length, 0);
    assert.deepEqual(attrValues(node, 'part'), attrValues(result, 'step'));
    const [reply] = composeBounded(inputs, node).add;
    assert.equal(attrFirst(reply, 'result'), 'state_found');
    assert.equal(attrFirst(reply, 'source'), result.id);
    const text = attrFirst(reply, 'text');
    assert.equal(splitSentencesClean(text, { sentenceBreaks: '.!?', unspacedBreaks: '' }).length, count);
    assert.match(text, /^Mira was a hero[.;].*thin whine.*strong branch.*raised the roots.*run toward the trees/u);
  }
});

test('no feasible count or incompatible bound definitions decline without an ordinary story', () => {
  for (const count of [1, 2, 7]) {
    const { inputs, node } = fixture(count);
    assert.equal(attrFirst(composeBounded(inputs, node).add[0], 'result'), 'count_infeasible');
  }
  const conflict = fixture(2, { second: 3 });
  assert.equal(conflict.activations.length, 0);
  assert.equal(conflict.wires.filter(({ type }) => type === 'cnl.compose').length, 0);
  const refusals = conflict.wires.filter(({ type }) => type === 'cnl.render');
  assert.equal(refusals.length, 1);
  assert.ok(attrValues(refusals[0], 'input').includes('bounded.story_infeasible'));
});

test('changed clause content and broken provenance never produce a verified story', () => {
  const { inputs, node } = fixture(3);
  const missingStep = inputs.filter((wire) => wire.id !== attrValues(node, 'part')[0]);
  assert.equal(attrFirst(composeBounded(missingStep, node).add[0], 'result'), 'state_invalid');
  const alteredTemplates = inputs.map((wire) => wire.id === 'story.answer'
    ? parseSop('@story.answer cnl.template scope=story status=state_found pattern="First. {content}"')[0]
    : wire);
  assert.equal(attrFirst(composeBounded(alteredTemplates, node).add[0], 'result'), 'count_infeasible');
});

test('unbounded story still goes through ordinary composition', () => {
  const { activations, wires } = fixture(undefined);
  assert.equal(activations.length, 0);
  assert.equal(wires.filter(({ type }) => type === 'cnl.compose').length, 1);
});

test('the generic CNL port also assembles ordered report fragments with different fields', () => {
  const data = parseSop(`
@report tool.result step=$a status=found label="Station audit" relation=description
@a plan.step
@b plan.step
@bound plan.output_bound goal=$report_goal source=$count unit=sentence min=2 max=2
@intro cnl.template scope=report_intro status=found pattern="Audit for {region}."
@answer cnl.template scope=report status=found pattern="{content}"
@failure cnl.template scope=report status=count_infeasible pattern="The requested report length is infeasible."
@invalid cnl.template scope=report status=invalid pattern="The report inputs are invalid."
@policy cnl.sentence_policy separator="; " terminator="." joiner=" " max_clauses_per_sentence=2 lower_prefix="The "
@row cnl.fragment_template event=measurement pattern="The {meter} registered {reading}."
@second cnl.fragment group=$report source=$b template=$row position=2 field.meter="east gauge" field.reading="30 mm"
@first cnl.fragment group=$report source=$a template=$row position=1 field.meter="west gauge" field.reading="18 mm"
@assemble cnl.bounded_compose input=$report input=$a input=$b input=$first input=$second input=$row input=$bound input=$policy input=$intro input=$answer input=$failure input=$invalid group=$report bound=$bound policy=$policy template=$answer failure=$failure invalid=$invalid intro=$intro part=$a part=$b field.region="Pier 4"
`);
  const node = data.at(-1);
  const validator = new SchemaValidator(['dialogue/bounded-composition.sop', 'dialogue/composition.sop']
    .map((path) => new URL('../../../knowledge/schema/' + path, import.meta.url)));
  const check = validator.validate(data.filter((wire) => wire.type === 'cnl.bounded_compose'
    || wire.type === 'cnl.sentence_policy' || wire.type === 'cnl.fragment' || wire.type === 'cnl.fragment_template'), {
    strictUnknownTypes: true, referenceWires: data,
  });
  assert.deepEqual(check.violations, []);
  const [reply] = composeBounded(attrValues(node, 'input').map((id) => data.find((wire) => wire.id === id)), node).add;
  assert.equal(attrFirst(reply, 'source'), 'report');
  assert.equal(attrFirst(reply, 'text'),
    'Audit for Pier 4; the west gauge registered 18 mm. The east gauge registered 30 mm.');
});


test('catalog additions and removals outside selected fragments leave both story activations identical', () => {
  const [extra] = parseSop('@extension cnl.fragment_template event=alternate pattern="An alternative event occurred."');
  for (const count of [undefined, 3]) {
    const expected = count ? 'cnl.bounded_compose' : 'cnl.compose';
    const base = fixture(count).wires;
    const fragments = base.filter(({ type }) => type === 'cnl.fragment');
    const used = new Set(fragments.map((wire) => attrFirst(wire, 'template')));
    const baseActivation = base.find(({ type }) => type === expected);
    const dependencies = attrValues(baseActivation, 'input');
    assert.ok(used.size > 1);
    assert.deepEqual(dependencies.filter((id) => templates.some((wire) => wire.id === id
      && wire.type === 'cnl.fragment_template')).sort(), [...used].sort());
    const withoutUnused = templates.filter((wire) => wire.type !== 'cnl.fragment_template' || used.has(wire.id));
    assert.ok(withoutUnused.length < templates.length);
    for (const catalog of [withoutUnused, [...templates, extra]]) {
      const result = fixture(count, { catalog }).wires.find(({ type }) => type === expected);
      assert.deepEqual(result, baseActivation);
    }
  }
});
