import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const { validator, program: [compiled] } = compileWireProgram(null, 'plan_refinement');
const { stage, registry, defaults, limits } = compiled;
const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
const defaultPolicy = defaults.find((wire) => wire.type === 'plan.method_preference');
const oppositePolicy = '@reverse plan.method_preference preferred=default over=scoped';
const location = [
  '@question syntax.clause form=interrogative verb="is"',
  '@site plan.goal source=$question relation=location label="Sample Site"',
];
const methods = [
  '@generic plan.method operation=lookup limit=8',
  '@scoped plan.method operation=lookup relation=location limit=3',
  '@off_topic plan.method operation=lookup relation=coordinates limit=2',
  '@wrong_operation plan.method operation=graph_lookup relation=location limit=2 predicate="urn:map:region" subject_namespace="urn:site:"',
];

function refine(input, policies = [defaultPolicy]) {
  const outcome = executeWireStage([...parseSop(input.join('\n')), ...policies], stage, registry, { ...limits, schemas });
  assert.equal(outcome.status, 'quiescent');
  return outcome;
}

function ofType(outcome, name) {
  return outcome.wires.filter(({ type }) => type === 'plan.' + name);
}

function fields(wire, ...keys) {
  return keys.map((key) => attrFirst(wire, key));
}

function methodFor(outcome, candidateId) {
  return attrFirst(ofType(outcome, 'method_candidate').find(({ id }) => id === candidateId), 'method');
}

function survivingMethods(outcome) {
  return ofType(outcome, 'method_survivor').map((wire) => methodFor(outcome, attrFirst(wire, 'candidate'))).sort();
}

test('the same eligible lookup methods respond to a reversed preference independently of input order', () => {
  for (const entries of [methods, [...methods].reverse()]) {
    for (const [policy, winner, loser, limit] of [
      [defaultPolicy, 'scoped', 'generic', '3'],
      [parseSop(oppositePolicy)[0], 'generic', 'scoped', '8'],
    ]) {
      const outcome = refine([...location, ...entries], [policy]);
      const candidates = ofType(outcome, 'method_candidate');
      assert.deepEqual(candidates.map((wire) => fields(wire, 'goal', 'method', 'tier')).sort(), [
        ['site', 'generic', 'default'],
        ['site', 'scoped', 'scoped'],
      ]);
      const [dominance] = ofType(outcome, 'method_dominance');
      assert.equal(attrFirst(dominance, 'goal'), 'site');
      assert.equal(attrFirst(dominance, 'preference'), policy.id);
      assert.deepEqual(fields(dominance, 'preferred', 'over').map((id) => methodFor(outcome, id)), [winner, loser]);
      assert.deepEqual(survivingMethods(outcome), [winner]);
      assert.equal(outcome.outputs.length, 1);
      assert.deepEqual(fields(outcome.outputs[0], 'goal', 'method', 'label', 'limit'), ['site', winner, 'Sample Site', limit]);
    }
  }
});

test('missing and conflicting policy preserve candidate evidence and do not select a method', () => {
  const input = [...location, ...methods];
  const missing = refine(input, []);
  assert.deepEqual(ofType(missing, 'method_dominance'), []);
  assert.deepEqual(survivingMethods(missing), ['generic', 'scoped']);
  const conflicting = refine(input, [defaultPolicy, ...parseSop(oppositePolicy)]);
  assert.deepEqual(ofType(conflicting, 'method_dominance').map((wire) => attrFirst(wire, 'preference')).sort(),
    [defaultPolicy.id, 'reverse']);
  assert.deepEqual(survivingMethods(conflicting), []);
  for (const outcome of [missing, conflicting]) {
    assert.equal(ofType(outcome, 'method_candidate').length, 2);
    assert.deepEqual(ofType(outcome, 'selection'), []);
    assert.deepEqual(outcome.outputs, []);
  }
});

test('explicit criteria enumerate complete scoped graph methods and retain ties', () => {
  const input = [
    '@compare syntax.clause form=imperative verb="Compare"',
    '@rivers plan.goal source=$compare relation=watershed criterion=watershed label="Narrow Brook" right_label="Willow Creek"',
    '@fallback plan.method operation=lookup limit=8',
    '@text plan.method operation=lookup limit=8 relation=watershed',
    '@incomplete plan.method operation=graph_lookup relation=watershed predicate="urn:map:watershed" limit=4',
    '@unscoped plan.method operation=graph_lookup predicate="urn:map:watershed" subject_namespace="urn:site:" limit=4',
    '@complete plan.method operation=graph_lookup relation=watershed predicate="urn:map:watershed" subject_namespace="urn:site:" limit=4',
  ];
  const unique = refine(input);
  assert.deepEqual(survivingMethods(unique), ['complete']);
  const [pair] = unique.outputs.filter(({ type }) => type === 'plan.pair');
  const steps = new Map(unique.outputs.filter(({ type }) => type === 'plan.step').map((wire) => [wire.id, wire]));
  assert.deepEqual(fields(pair, 'left', 'right').map((id) =>
    fields(steps.get(id), 'label', 'method', 'predicate', 'subject_namespace')), [
    ['Narrow Brook', 'complete', 'urn:map:watershed', 'urn:site:'],
    ['Willow Creek', 'complete', 'urn:map:watershed', 'urn:site:'],
  ]);

  const tied = refine([...input, input.at(-1).replace('@complete ', '@competing ')]);
  assert.deepEqual(ofType(tied, 'method_candidate').map((wire) => fields(wire, 'goal', 'method', 'tier')), [
    ['rivers', 'complete', 'scoped'],
    ['rivers', 'competing', 'scoped'],
  ]);
  assert.deepEqual(survivingMethods(tied), ['competing', 'complete']);
  assert.deepEqual(ofType(tied, 'method_dominance'), []);
  assert.deepEqual(tied.outputs, []);
});

test('preference edges stay within each goal and multiple goals still prevent selection', () => {
  const outcome = refine([
    ...location,
    '@other plan.goal source=$question relation=coordinates label="Other Site"',
    ...methods,
  ]);
  assert.deepEqual(ofType(outcome, 'method_candidate').map((wire) => fields(wire, 'goal', 'method')).sort(), [
    ['other', 'generic'], ['other', 'off_topic'],
    ['site', 'generic'], ['site', 'scoped'],
  ]);
  const candidates = new Map(ofType(outcome, 'method_candidate').map((wire) => [wire.id, wire]));
  assert.equal(ofType(outcome, 'method_dominance').length, 2);
  for (const edge of ofType(outcome, 'method_dominance')) {
    const [goal, higher, lower] = fields(edge, 'goal', 'preferred', 'over');
    assert.equal(attrFirst(candidates.get(higher), 'goal'), goal);
    assert.equal(attrFirst(candidates.get(lower), 'goal'), goal);
  }
  assert.deepEqual(survivingMethods(outcome), ['off_topic', 'scoped']);
  assert.deepEqual(ofType(outcome, 'selection'), []);
  assert.deepEqual(outcome.outputs, []);
});
