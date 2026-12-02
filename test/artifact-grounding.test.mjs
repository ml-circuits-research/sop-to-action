import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { executeWireStage } from '../src/core/wire-stages.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { compileWireProgram } from '../src/runtime/program.mjs';

const syntax = [
  '@request syntax.clause form=imperative verb="Draft" complement=$object',
  '@object syntax.nominal dependent="a" head="brief"',
  '@topic syntax.nominal dependent="drought" head="planning"',
  '@link syntax.relation marker="on" from=$request to=$topic',
].join('\n');

test('artifact vocabulary can add a noun without changing the shared grounding rules', () => {
  const { validator, program: [compiled] } = compileWireProgram(null, 'syntax_to_plan');
  const { stage, registry, defaults, limits } = compiled;
  const evidence = parseSop(syntax + '\n@turn turn.input text="Draft a brief on drought planning."');
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const before = executeWireStage([...evidence, ...defaults], stage, registry, { ...limits, schemas });
  assert.deepEqual(before.outputs, []);

  const vocabulary = parseSop('@artifact.test.brief ground.artifact_word role=object word="brief" value=brief number=singular');
  const after = executeWireStage([...evidence, ...defaults, ...vocabulary], stage, registry, { ...limits, schemas });
  assert.equal(after.outputs.length, 1);
  const [goal] = after.outputs;
  assert.equal(goal.type, 'plan.artifact_goal');
  assert.deepEqual(['artifact', 'source', 'object', 'topic', 'topic_source', 'count'].map((key) => attrFirst(goal, key)),
    ['brief', 'request', 'object', 'drought planning', 'topic', undefined]);
});

test('a grounded artifact request carries no downstream execution or realization claim', async (t) => {
  const synthesizer = await createSynthesizer({
    storage: 'memory', records: [], nluReader: { name: 'artifact-syntax-fixture' },
  });
  t.after(() => synthesizer.close());
  const result = await synthesizer.createSession().turn('Draft an outline on drought planning.', {
    syntaxSopOverride: syntax.replace('dependent="a" head="brief"', 'dependent="an" head="outline"'),
    captureStages: true,
  });
  const [goal] = result.circuit.byType('plan.artifact_goal');
  assert.equal(attrFirst(goal, 'artifact'), 'outline');
  assert.equal(result.stages.find(({ name }) => name === 'plan_refinement').outputCount, 0);
  assert.equal(result.stages.find(({ name }) => name === 'tool_execution').outputCount, 0);
  assert.deepEqual(result.circuit.byType('session.artifact'), []);
  assert.equal(result.meta.status, 'unsupported');
});
