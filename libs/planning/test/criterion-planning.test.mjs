import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const stageNames = ['syntax_to_plan', 'plan_refinement', 'plan_to_tool'];
const stages = new Map(stageNames.map(name => [name, compileWireProgram(null, name)]));

function compileStage(name, input, { preferences = '', replaceMethods = false } = {}) {
  const { validator, program: [{ stage, registry, defaults, limits }] } = stages.get(name);
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const retained = defaults.filter(wire => !replaceMethods || wire.type !== 'plan.method');
  return executeWireStage([...input, ...retained, ...parseSop(preferences)], stage, registry, { ...limits, schemas });
}

// Captured from BrainVSS for "Compare Paris and Rome by country".
const coordinated = `
@x0 syntax.clause form=imperative verb="Compare" complement=$x2
@x1 syntax.nominal head="Paris"
@x2 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x3
@x3 syntax.nominal head="Rome"
@x4 syntax.relation attachment=ambiguous marker="by" from=$x0 to=$x5
@x5 syntax.nominal head="country"
`;

// Captured from BrainVSS for "Compare Paris with Rome by country".
const marked = coordinated
  .replace('complement=$x2', 'complement=$x1')
  .replace('@x2 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x3',
    '@x2 syntax.relation attachment=ambiguous marker="with" from=$x0 to=$x3');

// Captured from BrainVSS for "Compare Galileo Galilei and Isaac Newton by birthplace".
const birthplace = coordinated
  .replace('head="Paris"', 'dependent="Galileo" head="Galilei"')
  .replace('head="Rome"', 'dependent="Isaac" head="Newton"')
  .replace('attachment=ambiguous marker="by"', 'marker="by"')
  .replace('head="country"', 'head="birthplace"');

const predicatePrefix = 'http://www.wikidata.org/prop/direct/';
const entityNamespace = 'http://www.wikidata.org/entity/';
const fields = (wire, keys) => keys.map((key) => attrFirst(wire, key));

test('lexical criteria compile from both pair forms to two ordered lookups on one predicate', () => {
  for (const [syntax, labels, criterion, property] of [
    [coordinated, ['Paris', 'Rome'], 'country', 'P17'],
    [marked, ['Paris', 'Rome'], 'country', 'P17'],
    [coordinated.replace('conjunct=$x1 conjunct=$x3', 'conjunct=$x3 conjunct=$x1'), ['Rome', 'Paris'], 'country', 'P17'],
    [birthplace, ['Galileo Galilei', 'Isaac Newton'], 'birthplace', 'P19'],
  ]) {
    const grounding = compileStage('syntax_to_plan', parseSop(syntax));
    assert.equal(grounding.status, 'quiescent');
    assert.equal(grounding.outputs.length, 1);
    const [goal] = grounding.outputs;
    assert.deepEqual(fields(goal, ['source', 'label', 'right_label', 'relation', 'criterion']),
      ['x0', ...labels, criterion, criterion]);

    const refinement = compileStage('plan_refinement', [...parseSop(syntax), goal]);
    assert.equal(refinement.status, 'quiescent');
    assert.equal(refinement.outputs.length, 3);
    const pair = refinement.outputs.find((wire) => wire.type === 'plan.pair');
    assert.deepEqual(fields(pair, ['goal', 'criterion']), [goal.id, criterion]);
    const steps = ['left', 'right'].map((side) => refinement.outputs.find(({ id }) => id === attrFirst(pair, side)));
    assert.notEqual(steps[0].id, steps[1].id);
    steps.forEach((step, index) => {
      assert.equal(step.type, 'plan.step');
      assert.deepEqual(fields(step, ['goal', 'method', 'operation', 'label', 'relation', 'predicate', 'subject_namespace', 'limit']),
        [goal.id, `method.graph.${criterion}`, 'graph_lookup', labels[index], criterion,
          predicatePrefix + property, entityNamespace, '8']);
    });

    const lowering = compileStage('plan_to_tool', [...parseSop(syntax), goal, ...refinement.outputs,
      ...stages.get('plan_refinement').program[0].defaults.filter(wire => wire.type === 'plan.method')]);
    assert.equal(lowering.status, 'quiescent');
    assert.deepEqual(lowering.outputs.map(({ type }) => type), ['tool.graph_lookup', 'tool.graph_lookup']);
    assert.deepEqual(lowering.outputs.map((wire) => attrFirst(wire, 'input')).sort(), steps.map(({ id }) => id).sort());
  }
});

test('declared criterion and method preferences can add a relation without changing the rules', () => {
  const syntax = parseSop(coordinated.replace('head="country"', 'head="continent"'));
  const [goal] = compileStage('syntax_to_plan', syntax, {
    preferences: '@criterion.continent ground.criterion marker="by" word="continent" relation=continent',
  }).outputs;
  assert.equal(attrFirst(goal, 'criterion'), 'continent');

  const refinement = compileStage('plan_refinement', [...syntax, goal], {
    preferences: `
      @method.graph.continent plan.method operation=graph_lookup relation=continent predicate="${predicatePrefix}P30" subject_namespace="${entityNamespace}" limit=4
    `,
  });
  const steps = refinement.outputs.filter(({ type }) => type === 'plan.step');
  assert.deepEqual(steps.map((wire) => fields(wire, ['relation', 'predicate', 'limit'])), [
    ['continent', predicatePrefix + 'P30', '4'],
    ['continent', predicatePrefix + 'P30', '4'],
  ]);
});

test('explicit criteria require one eligible scoped graph method and never use text lookup', () => {
  const syntax = parseSop(coordinated);
  const [goal] = compileStage('syntax_to_plan', syntax).outputs;
  const lookup = '@fallback plan.method operation=lookup limit=8';
  const scopedLookup = '@scoped plan.method operation=lookup relation=country limit=2';
  const graph = (id, relation = 'country') => `@${id} plan.method operation=graph_lookup relation=${relation} predicate="${predicatePrefix}P17" subject_namespace="${entityNamespace}" limit=8`;
  const incomplete = graph('incomplete').replace(' subject_namespace="http://www.wikidata.org/entity/"', '');
  for (const methods of [[], [graph('different', 'birthplace')], [incomplete], [graph('graph1'), graph('graph2')]]) {
    const refinement = compileStage('plan_refinement', [...syntax, goal], {
      preferences: [lookup, scopedLookup, ...methods].join('\n'),
      replaceMethods: true,
    });
    assert.equal(refinement.status, 'quiescent');
    assert.deepEqual(refinement.outputs, []);
  }
});

test('negation, additional criteria, comparator requests, and unsupported criteria abstain', () => {
  for (const syntax of [
    coordinated.replace('verb="Compare"', 'auxiliary="Do" negation="not" verb="compare"'),
    coordinated.replace('marker="by"', 'negation="not" marker="by"'),
    coordinated.replace('to=$x5', 'to=$x6') + `
      @x6 syntax.coordination conjunction="and" conjunct=$x5 conjunct=$x7
      @x7 syntax.nominal head="birthplace"
    `,
    coordinated + `
      @x6 syntax.relation marker="by" from=$x0 to=$x7
      @x7 syntax.nominal head="birthplace"
    `,
    coordinated.replace('form=imperative verb="Compare"', 'form=interrogative verb="is" modifier="bigger"'),
    coordinated.replace('head="country"', 'dependent="country" head="size"'),
    coordinated.replace('head="country"', 'head="mass"'),
  ]) {
    const grounding = compileStage('syntax_to_plan', parseSop(syntax));
    assert.equal(grounding.status, 'quiescent');
    assert.deepEqual(grounding.outputs, []);
  }
});
