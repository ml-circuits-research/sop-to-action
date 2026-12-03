import assert from 'node:assert/strict';
import test from 'node:test';
import { benchmarkCases } from '../../../tools/eval-library-benchmark-cases.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { openKnowledgeStore } from '../../knowledge/src/store.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { validateBenchmarkHandoffs } from '../benchmark-continuity.mjs';
import { loadStageCases } from '../markdown.mjs';
import { createStageRunner } from '../runner.mjs';

const generated = benchmarkCases();
const cards = loadStageCases().filter(fixture => fixture.scenario?.startsWith('benchmark/'));
const { program } = compileWireProgram(null);
const types = new Map(program.map(({ stage }) => [stage.name, stage.inputTypes]));
const isOrderedPair = (items, first, second) => items.length === 2 && items[0] === first && items[1] === second;

test('benchmark cards are reproducible and every authored predecessor is consumed by the next invocation', () => {
  const project = cases => cases.map(({ id, input, variants, scenario, predecessor, step }) =>
    ({ id, input, variants, scenario, predecessor, step })).sort((a, b) => a.id.localeCompare(b.id));
  assert.deepEqual(project(cards), project(generated));
  assert.equal(validateBenchmarkHandoffs(cards, types), 13);
  const moveSource = cards.map(card => card.id === 'benchmark/estonia-capital/plan_to_tool'
    ? { ...card, input: card.input.replace('goal=$goal', 'goal=$foreign') }
    : card);
  assert.throws(() => validateBenchmarkHandoffs(moveSource, types), /No Result variant is a compatible handoff/);
});

test('benchmark cases satisfy their own independently authored stage expectations', () => {
  const runner = createStageRunner();
  for (const card of cards) {
    const result = runner.run(card);
    assert.equal(result.passed, true, result.error ?? card.id);
  }
});

test('actual stage outputs compose without copying the intermediate gold circuits', () => {
  const byScenario = Map.groupBy(cards, ({ scenario }) => scenario);
  for (const fixtures of byScenario.values()) {
    fixtures.sort((a, b) => a.step - b.step);
    const knowledge = fixtures.flatMap(fixture => parseSop(fixture.context ?? ''));
    const store = openKnowledgeStore({
      storage: 'memory',
      records: knowledge.filter(wire => wire.type === 'kb.record'),
      edges: knowledge.filter(wire => wire.type === 'kb.edge'),
      aliases: knowledge.filter(wire => wire.type === 'kb.label').map(wire => [
        attrFirst(wire, 'term'), attrFirst(wire, 'text'), attrFirst(wire, 'preferred') === 'true',
      ]),
    });
    try {
      const last = fixtures.at(-1);
      const expected = parseSop(last.variants[0].expected)[0];
      const { validator, program, strategies } = compileWireProgram(store);
      const selected = new Set(fixtures.map(fixture => fixture.stage));
      let wires = parseSop(fixtures[0].input);
      let priorOutputs;
      for (const { stage, registry, defaults, limits } of program) {
        if (!selected.has(stage.name)) continue;
        const execution = strategies.execute({
          input: mergeWireDefaults(wires, defaults), stage, registry,
          options: { ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]) },
        });
        assert.equal(execution.status, 'quiescent', stage.name);
        if (stage.name === last.stage) {
          assert.equal(execution.outputs.length, 1);
          const [actual] = execution.outputs;
          assert.equal(actual.type, expected.type);
          for (const key of ['text', 'result', 'template']) assert.equal(attrFirst(actual, key), attrFirst(expected, key));
          const source = attrFirst(actual, 'source');
          const template = attrFirst(actual, 'template');
          assert.ok(priorOutputs.some(wire => wire.type === 'cnl.render'
            && isOrderedPair(attrValues(wire, 'input'), source, template)), last.scenario);
          assert.ok(wires.some(wire => wire.id === source), last.scenario);
        }
        priorOutputs = execution.outputs;
        wires = execution.wires;
      }
    } finally {
      store.close();
    }
  }
});
