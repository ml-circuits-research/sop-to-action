import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { preflightGraphRules } from '../../kernel/src/graph-rule-preflight.mjs';
import { graphRulePrimitive, parseGraphRules } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage, parseWireStages } from '../../kernel/src/wire-stages.mjs';

const knowledge = new URL('../../../knowledge/', import.meta.url);
const read = (file) => readFileSync(new URL(file, knowledge), 'utf8');
const stage = parseWireStages(read('stages/program.sop')).get('plan_refinement');
const rules = parseGraphRules(read(`stages/${stage.ruleWorld}`));
const validator = new SchemaValidator([
  fileURLToPath(new URL('schema/planning/plan.sop', knowledge)),
  fileURLToPath(new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url)),
]);
const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
const registry = new Map([[stage.entry, graphRulePrimitive(rules)]]);
preflightGraphRules(rules, stage, { schemaValidator: validator, world: stage.ruleWorld });

const preferences = parseSop(read(`preferences/${stage.preferenceWorld}`));
const defaultMethod = preferences.find((wire) => wire.type === 'plan.method');
const priority = preferences.find((wire) => wire.type === 'plan.method_preference');
const goal = parseSop([
  '@clause syntax.clause form=interrogative verb="is"',
  '@goal plan.goal source=$clause relation=location label="Sample Site"',
].join('\n'));
const preferred = '@method.location plan.method operation=lookup limit=2 relation=location';
const unrelated = '@method.description plan.method operation=lookup limit=4 relation=description';
const otherOperation = '@method.inspect plan.method operation=inspect limit=1 relation=location';
const competingDefault = '@method.generic plan.method operation=lookup limit=3';
const competingPreferred = '@method.location.alternative plan.method operation=lookup limit=3 relation=location';

function refine(alternatives, { fallback = true, reverse = false } = {}) {
  const methods = [...(fallback ? [defaultMethod] : []), ...parseSop(alternatives.join('\n'))];
  return executeWireStage([...goal, priority, ...(reverse ? methods.reverse() : methods)], stage, registry, { schemas });
}

function assertStep(outcome, method, limit) {
  assert.equal(outcome.status, 'quiescent');
  assert.equal(outcome.outputs.length, 1);
  const [step] = outcome.outputs;
  assert.equal(step.type, 'plan.step');
  assert.deepEqual(step.attrs.goal, ['$goal']);
  assert.deepEqual(step.attrs.method, [`$${method}`]);
  assert.deepEqual(['operation', 'relation', 'label', 'limit'].map((slot) => attrFirst(step, slot)),
    ['lookup', 'location', 'Sample Site', limit]);
  const evidence = outcome.waves.flatMap((wave) => wave.firings.flatMap((firing) => firing.evidence ?? []));
  const enumeration = evidence.find((firing) => firing.witnesses[0] === 'goal' && firing.witnesses[1] === method);
  assert.equal(enumeration.rule, method === defaultMethod.id ? 'refine.lookup' : 'refine.scoped_lookup');
  assert.equal(enumeration.stage, 0);
  const [candidate] = enumeration.produced;
  assert.equal(candidate.type, 'plan.method_candidate');
  assert.equal(attrFirst(candidate, 'tier'), method === defaultMethod.id ? 'default' : 'scoped');
  const survived = evidence.find(({ rule }) => rule === 'refine.survives');
  assert.deepEqual(survived.witnesses, [candidate.id]);
  const [survivor] = survived.produced;
  const [selection, expansion] = evidence.slice(-2);
  assert.equal(selection.rule, 'refine.select');
  assert.deepEqual(selection.witnesses, [survivor.id, candidate.id]);
  const [chosen] = selection.produced;
  assert.equal(chosen.type, 'plan.selection');
  assert.equal(expansion.rule, 'refine.step');
  assert.deepEqual(expansion.witnesses, [chosen.id, 'goal', method]);
}

test('a unique applicable scoped lookup takes precedence over unscoped lookups regardless of input order', () => {
  const alternatives = [unrelated, competingDefault, otherOperation, preferred];
  for (const reverse of [false, true]) {
    assertStep(refine(alternatives, { reverse }), 'method.location', '2');
  }
});

test('the existing default lookup is used when no scoped lookup applies', () => {
  assertStep(refine([unrelated, otherOperation]), defaultMethod.id, '8');
});

test('competing eligible methods abstain without falling through to a lower tier', () => {
  for (const alternatives of [[preferred, competingPreferred], [competingDefault, unrelated]]) {
    for (const reverse of [false, true]) {
      const outcome = refine(alternatives, { reverse });
      assert.equal(outcome.status, 'quiescent');
      assert.deepEqual(outcome.outputs, []);
    }
  }
});

test('no eligible method leaves the goal without a lookup step', () => {
  const outcome = refine([unrelated, otherOperation], { fallback: false });
  assert.equal(outcome.status, 'quiescent');
  assert.deepEqual(outcome.outputs, []);
});
