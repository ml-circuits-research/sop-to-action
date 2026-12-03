import assert from 'node:assert/strict';
import { compileWireProgram } from '../../src/runtime/program.mjs';
import { attrFirst, formatSop, parseSop } from '../kernel/src/sop.mjs';
import { mergeWireDefaults } from '../kernel/src/wire-context.mjs';
import { openKnowledgeStore } from '../knowledge/src/store.mjs';
import { loadStageCases } from './markdown.mjs';
import { createStageRunner } from './runner.mjs';

const storeTypes = new Set(['kb.record', 'kb.edge', 'kb.label']);
const isCircuitContext = wire => !storeTypes.has(wire.type);
const bytes = wires => Buffer.byteLength(formatSop(wires), 'utf8');
const sizes = wires => [wires.length, bytes(wires)];

function measure({ initial, wires, outputs, waves, status }, id, defaults) {
  const firings = waves.flatMap(wave => wave.firings);
  const finalIds = new Set(wires.map(wire => wire.id));
  const publicIds = new Set(outputs.map(wire => wire.id));
  const written = new Set(firings.flatMap(({ patch }) =>
    [...patch.add, ...patch.rewrite].map(wire => wire.id)));
  const stageNonPublicWrites = wires.filter(wire => written.has(wire.id) && !publicIds.has(wire.id));
  return {
    id, status,
    initial: sizes(initial),
    defaults: sizes(defaults),
    live: sizes(wires),
    public: sizes(outputs),
    stageNonPublicWrites: sizes(stageNonPublicWrites),
    receipts: wires.filter(wire => wire.type === 'exec.receipt').length,
    retractions: firings.reduce((sum, { patch }) => sum + patch.retract.length, 0),
    initialIdsAbsent: initial.filter(wire => !finalIds.has(wire.id)).length,
  };
}

function summarize(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return [sorted[Math.ceil(sorted.length / 2) - 1], sorted[Math.ceil(sorted.length * 0.95) - 1], sorted.at(-1)];
}

function summarizeStages(rows, metrics) {
  return Object.fromEntries([...Map.groupBy(rows, row => row.stage)].map(([stage, cases]) => [
    stage, {
      n: cases.length,
      ...Object.fromEntries(metrics.map(metric => {
        const values = cases.map(row => row[metric]);
        return [metric, Array.isArray(values[0])
          ? { wires: summarize(values.map(value => value[0])), bytes: summarize(values.map(value => value[1])) }
          : summarize(values)];
      })),
    },
  ]));
}

function fixtureInventory({ input, context, records, graph }) {
  const contextWires = parseSop(context ?? '');
  return {
    authoredRequest: sizes(parseSop(input)),
    authoredContext: sizes(contextWires.filter(isCircuitContext)),
    storeFacts: sizes([...contextWires.filter(wire => !isCircuitContext(wire)), ...parseSop(records ?? ''), ...parseSop(graph ?? '')]),
  };
}

function measureChain(fixtures) {
  const ordered = fixtures.toSorted((a, b) => a.step - b.step);
  const first = ordered[0];
  const last = ordered.at(-1);
  const knowledge = ordered.flatMap(fixture => parseSop(fixture.context ?? ''));
  const store = openKnowledgeStore({
    storage: 'memory',
    records: knowledge.filter(wire => wire.type === 'kb.record'),
    edges: knowledge.filter(wire => wire.type === 'kb.edge'),
    aliases: knowledge.filter(wire => wire.type === 'kb.label').map(wire => [
      attrFirst(wire, 'term'), attrFirst(wire, 'text'), attrFirst(wire, 'preferred') === 'true',
    ]),
  });
  try {
    const { validator, program, strategies } = compileWireProgram(store);
    const stages = program.filter(({ stage }) => ordered.some(fixture => fixture.stage === stage.name));
    assert.deepEqual(stages.map(({ stage }) => stage.name), ordered.map(fixture => fixture.stage));
    let wires = [...parseSop(first.context ?? '').filter(isCircuitContext), ...parseSop(first.input)];
    const rows = stages.map(({ stage, registry, defaults, limits }) => {
      const carry = sizes(wires);
      const input = mergeWireDefaults(wires, defaults);
      const execution = strategies.execute({
        input, stage, registry,
        options: { ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]) },
      });
      assert.equal(execution.status, 'quiescent', stage.name);
      const row = {
        stage: stage.name,
        carry,
        ...measure(execution, ordered.find(fixture => fixture.stage === stage.name).id, input.slice(wires.length)),
      };
      wires = execution.wires;
      return row;
    });
    const expected = parseSop(last.variants[0].expected)[0];
    const replies = wires.filter(wire => wire.type === 'chat.reply');
    assert.equal(replies.length, 1, last.scenario);
    for (const key of ['text', 'result', 'template']) {
      assert.equal(attrFirst(replies[0], key), attrFirst(expected, key), last.scenario);
    }
    return rows;
  } finally {
    store.close();
  }
}

const fixtures = loadStageCases();
const runner = createStageRunner();
const fixtureRows = fixtures.map(fixture => {
  const result = runner.run(fixture, { captureExecution: true });
  assert.ok(result.passed, result.error);
  const defaultIds = new Set(result.defaultIds);
  return {
    stage: fixture.stage,
    ...fixtureInventory(fixture),
    ...measure(result.execution, fixture.id, result.execution.initial.filter(wire => defaultIds.has(wire.id))),
  };
});
const chainRows = Object.fromEntries([...Map.groupBy(
  fixtures.filter(({ scenario }) => scenario?.startsWith('benchmark/')), fixture => fixture.scenario,
)].map(([scenario, cards]) => [scenario, measureChain(cards)]));
const metrics = ['defaults', 'initial', 'live', 'public', 'stageNonPublicWrites', 'receipts', 'retractions', 'initialIdsAbsent'];
console.log(JSON.stringify({
  percentiles: ['p50', 'p95', 'max'],
  byStage: summarizeStages(fixtureRows, ['authoredRequest', 'authoredContext', 'storeFacts', ...metrics]),
  fixtureTotals: {
    cases: fixtures.length,
    retractions: fixtureRows.reduce((sum, row) => sum + row.retractions, 0),
    casesWithRetractions: fixtureRows.filter(row => row.retractions).length,
    casesWithAbsentInitialIds: fixtureRows.filter(row => row.initialIdsAbsent).length,
  },
  linkedByStage: summarizeStages(Object.values(chainRows).flat(), ['carry', ...metrics]),
  chainRows,
}, null, 2));
