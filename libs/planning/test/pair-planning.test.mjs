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

const priority = parseSop(read(`preferences/${stage.preferenceWorld}`))
  .find((wire) => wire.type === 'plan.method_preference');

const goal = parseSop(`
  @clause syntax.clause form=imperative verb="Compare"
  @goal plan.goal source=$clause relation=description label="Saturn" right_label="Jupiter"
`);
const defaultMethod = '@fallback plan.method operation=lookup limit=8';
const scopedMethod = '@scoped plan.method operation=lookup relation=description limit=2';
const otherDefault = '@other_fallback plan.method operation=lookup limit=3';
const otherScoped = '@other_scoped plan.method operation=lookup relation=description limit=3';
const unrelated = '@unrelated plan.method operation=lookup relation=coordinates limit=1';

function refine(methods) {
  return executeWireStage([...goal, priority, ...parseSop(methods.join('\n'))], stage, registry, { schemas });
}

function assertPair(outcome, method, limit) {
  assert.equal(outcome.status, 'quiescent');
  assert.equal(outcome.outputs.length, 3);
  const pair = outcome.outputs.find((wire) => wire.type === 'plan.pair');
  assert.ok(pair);
  assert.equal(attrFirst(pair, 'goal'), 'goal');
  const steps = new Map(outcome.outputs.filter((wire) => wire.type === 'plan.step')
    .map((wire) => [wire.id, wire]));
  assert.equal(steps.size, 2);
  assert.notEqual(attrFirst(pair, 'left'), attrFirst(pair, 'right'));
  for (const [side, label] of [['left', 'Saturn'], ['right', 'Jupiter']]) {
    const step = steps.get(attrFirst(pair, side));
    assert.ok(step);
    assert.deepEqual(['goal', 'method', 'operation', 'relation', 'label', 'limit']
      .map((slot) => attrFirst(step, slot)), ['goal', method, 'lookup', 'description', label, limit]);
  }
}

test('a pair uses the same unique method for both steps and preserves operand order', () => {
  assertPair(refine([defaultMethod, scopedMethod, unrelated, otherDefault]), 'scoped', '2');
  assertPair(refine([unrelated, defaultMethod]), 'fallback', '8');
});

test('pair refinement abstains on method ties and absence of an eligible method', () => {
  for (const methods of [[defaultMethod, scopedMethod, otherScoped], [defaultMethod, otherDefault], [unrelated]]) {
    const outcome = refine(methods);
    assert.equal(outcome.status, 'quiescent');
    assert.deepEqual(outcome.outputs, []);
  }
});
