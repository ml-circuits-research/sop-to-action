import assert from 'node:assert/strict';
import test from 'node:test';
import { createStageStrategies } from '../libs/stages.mjs';
import { parseSop, attrFirst } from '../libs/kernel/src/sop.mjs';
import { executeWaves, replayWaves } from '../libs/kernel/src/wave-executor.mjs';
import { mergeWireDefaults } from '../libs/kernel/src/wire-context.mjs';
import { compileWireProgram, createWireSession } from '../src/runtime/program.mjs';
import { formatDebug } from '../demo-chat/debug.mjs';

const { validator, program: [toolExecution] } = compileWireProgram(null, 'tool_execution');
const { stage, registry, limits } = toolExecution;
const input = parseSop(`
  @left tool.arithmetic_value status=pending
  @right tool.arithmetic_value status=pending
  @answer tool.arithmetic_value status=pending root=true
  @literal-left tool.arithmetic op=literal literal="17" output=$left
  @literal-right tool.arithmetic op=literal literal="5" output=$right
  @subtract tool.arithmetic op=subtract input=$left input=$right output=$answer root=true
`);
const options = {
  ...limits,
  schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
};

test('production sessions expose the installed library and strategy in the latest-turn trace', async () => {
  const compiled = compileWireProgram(null);
  const session = createWireSession({ ...compiled, reader: { name: 'empty-fixture', parse: async () => ({ sop: '' }) } });
  const turn = await session.turn('uninterpreted request', { captureStages: true });
  assert.equal(turn.stages.length, 12);
  for (const trace of turn.stages) {
    assert.equal(trace.library, compiled.strategies.owner(trace.name));
    assert.equal(trace.strategy, compiled.strategies.strategy(trace.name).id);
  }
  assert.match(formatDebug(turn), /Library: planning · Strategy: planning\.node/u);
});

test('installed stages have exactly one principal library and a Node reference strategy', () => {
  const strategies = createStageStrategies();
  const phases = compileWireProgram(null).program.map(({ stage }) => stage.name);
  const owners = new Set(phases.map(name => strategies.owner(name)));
  assert.deepEqual([...owners].sort(), ['execution', 'lowering', 'memory', 'planning', 'realization', 'semantics']);
  assert.equal(phases.length, 12);
  assert.equal(strategies.owner('expression_validation'), 'semantics');
  assert.equal(strategies.owner('session_export'), 'memory');
  assert.equal(strategies.libraryStrategy('completion').id, 'completion.node');
  for (const name of phases) assert.equal(strategies.strategy(name).id, strategies.owner(name) + '.node');
  assert.throws(() => createStageStrategies({ missing: {} }), /Unknown stage library/);
  assert.throws(() => createStageStrategies({ execution: { id: 'no-runner' } }), /Invalid strategy/);
  const overridden = createStageStrategies({
    execution: { id: 'execution.custom', executeWaves },
    tool_execution: { id: 'tool_execution.custom', executeWaves },
  });
  assert.equal(overridden.strategy('effect_verification').id, 'execution.custom');
  assert.equal(overridden.strategy('tool_execution').id, 'tool_execution.custom');
});

test('a strategy can choose a different legal schedule with the same typed results', () => {
  const reference = createStageStrategies().execute({ input, stage, registry, options });
  const strategies = createStageStrategies({
    execution: {
      id: 'execution.serial',
      executeWaves(initial, operations, budget) {
        const outcome = executeWaves(initial, operations, budget);
        const waves = outcome.waves.flatMap(({ scope, firings }) =>
          [...firings].reverse().map(firing => ({ scope, firings: [firing] })))
          .map((wave, index) => ({ ...wave, number: index + 1 }));
        return { ...outcome, waves, wires: replayWaves(initial, waves) };
      },
    },
  });
  const alternative = strategies.execute({ input, stage, registry, options });
  assert.equal(strategies.strategy('tool_execution').id, 'execution.serial');
  assert.equal(strategies.strategy('syntax_to_plan').id, 'planning.node');
  assert.equal(reference.waves.length, 2);
  assert.equal(alternative.waves.length, 3);
  assert.deepEqual(alternative.outputs, reference.outputs);
  const result = alternative.outputs.find(wire => wire.id === 'answer');
  assert.equal(attrFirst(result, 'value'), '12');
});

test('a substitute cannot add an output outside its replay or claim early quiescence', () => {
  const execute = executeWaves;
  const strategy = executeWaves => createStageStrategies({ execution: { id: 'execution.test', executeWaves } });
  const complete = execute(input, registry, { ...limits, scope: stage.name });
  const withoutWave = complete.waves.slice(0, -1);
  const incomplete = {
    ...complete, waves: withoutWave, wires: replayWaves(input, withoutWave),
  };
  assert.throws(() => strategy(() => incomplete).execute({ input, stage, registry, options }),
    /incomplete work as quiescent/);
  const forged = {
    ...complete,
    wires: [...complete.wires, ...parseSop('@forged tool.arithmetic_value status=found value="13"')],
  };
  assert.throws(() => strategy(() => forged).execute({ input, stage, registry, options }), /does not match its replay/);
});

test('an alternate scheduler can wrap its operations without changing the reference registry', () => {
  const { validator, program: [{ stage, registry, defaults, limits }] } = compileWireProgram(null, 'source_analysis');
  const input = mergeWireDefaults(parseSop('@turn turn.input text="Echo “clover”."'), defaults);
  const options = { ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]) };
  const invocation = { input, stage, registry, options };
  const graphReads = new Set(registry.get(stage.entry).reads);
  let calls = 0;
  const strategies = createStageStrategies({
    source_analysis: {
      id: 'source_analysis.observed',
      executeWaves(initial, operations, budget) {
        const operation = operations.get('tool.scan_source');
        const execute = operation.execute;
        operation.execute = function (...args) {
          calls++;
          return execute.apply(this, args);
        };
        operations.get(stage.entry).reads.clear();
        return executeWaves(initial, operations, budget);
      },
    },
  });
  const alternative = strategies.execute(invocation);
  assert.equal(calls, 1);
  const reference = createStageStrategies().execute(invocation);
  assert.equal(calls, 1);
  assert.deepEqual(registry.get(stage.entry).reads, graphReads);
  assert.deepEqual(reference.outputs, alternative.outputs);
});

test('a replayable strategy result must still satisfy the installed output schema', () => {
  const strategies = createStageStrategies({
    execution: {
      id: 'execution.malformed',
      executeWaves(initial, operations, budget) {
        const primitive = operations.get('tool.arithmetic');
        operations.set('tool.arithmetic', {
          ...primitive,
          execute(inputs, node) {
            const result = primitive.execute(inputs, node);
            return {
              ...result,
              rewrite: result.rewrite.map(wire => ({
                ...wire, attrs: { ...wire.attrs, status: ['unrecognized-status'] },
              })),
            };
          },
        });
        return executeWaves(initial, operations, budget);
      },
    },
  });
  assert.throws(() => strategies.execute({ input, stage, registry, options }), /Invalid output from stage tool_execution/);
});

test('catalog strategy declarations retain order and cannot change another stage or its signature', () => {
  const ruleWorlds = ['strategy-fixtures/graph-method.sop', 'plan-refinement/arithmetic.sop'];
  const strategies = createStageStrategies({
    planning: { id: 'planning.graph-method', program: { plan_refinement: { ruleWorlds } } },
  });
  ruleWorlds.reverse();
  assert.deepEqual(strategies.program('plan_refinement'), {
    ruleWorlds: ['strategy-fixtures/graph-method.sop', 'plan-refinement/arithmetic.sop'],
  });
  assert.equal(strategies.strategy('plan_refinement').executeWaves, executeWaves);
  assert.equal(strategies.program('syntax_to_plan'), undefined);
  assert.throws(() => createStageStrategies({
    planning: { id: 'wrong-owner', program: { realization: { ruleWorlds } } },
  }), /cannot override program for realization/);
  assert.throws(() => createStageStrategies({
    plan_refinement: { id: 'wrong-sibling', program: { syntax_to_plan: { ruleWorlds } } },
  }), /cannot override program for syntax_to_plan/);
  assert.throws(() => createStageStrategies({
    planning: { id: 'wrong-signature', program: { plan_refinement: { outputTypes: [] } } },
  }), /Invalid strategy outputTypes/);
  assert.throws(() => createStageStrategies({
    planning: { id: 'wrong-path', program: { plan_refinement: { ruleWorlds: ['../outside.sop'] } } },
  }), /Invalid strategy ruleWorlds/);
});

test('the same capital goal can use a different declared method with the same stage contract', () => {
  const reference = {};
  const alternate = {
    planning: {
      id: 'planning.graph-method',
      program: { plan_refinement: { ruleWorlds: ['strategy-fixtures/graph-method.sop'] } },
    },
  };
  const facts = parseSop(`
    @question syntax.clause form=interrogative verb="is"
    @goal plan.goal source=$question relation=capital label="Finland"
  `);
  function executeStage(stageStrategies, stageName, wires) {
    const { strategies, validator, program: [{ stage, defaults, registry, limits, fingerprint }] } =
      compileWireProgram(null, stageName, { stageStrategies });
    const result = strategies.execute({
      input: mergeWireDefaults(wires, defaults),
      stage,
      registry,
      options: {
        ...limits,
        schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
      },
    });
    return { stage, result, fingerprint };
  }

  const a = executeStage(reference, 'plan_refinement', facts);
  const b = executeStage(alternate, 'plan_refinement', facts);
  assert.deepEqual(a.stage.outputTypes, b.stage.outputTypes);
  assert.deepEqual(a.stage.inputTypes, b.stage.inputTypes);
  assert.notEqual(a.fingerprint, b.fingerprint);
  const fixtures = [
    { strategy: reference, outcome: a.result, method: 'method.lookup', operation: 'lookup', tool: 'tool.lookup' },
    { strategy: alternate, outcome: b.result, method: 'method.graph.capital', operation: 'graph_lookup', tool: 'tool.graph_lookup' },
  ];
  for (const { strategy, outcome, method, operation, tool } of fixtures) {
    const steps = outcome.outputs.filter(wire => wire.type === 'plan.step');
    assert.equal(steps.length, 1);
    const [step] = steps;
    assert.equal(attrFirst(step, 'goal'), 'goal');
    assert.equal(attrFirst(step, 'label'), 'Finland');
    assert.equal(attrFirst(step, 'relation'), 'capital');
    assert.equal(attrFirst(step, 'method'), method);
    assert.equal(attrFirst(step, 'operation'), operation);
    const lower = executeStage(strategy, 'plan_to_tool', outcome.wires);
    assert.ok(lower.result.outputs.some(wire => wire.type === tool && attrFirst(wire, 'input') === step.id));
  }
});
