import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { executeWireStage } from '../../src/core/wire-stages.mjs';
import { attrFirst, formatSop, parseSop, readVal } from '../../src/core/sop.mjs';
import { openKnowledgeStore } from '../../src/knowledge-pack/store.mjs';
import { compileWireProgram } from '../../src/runtime/program.mjs';
import { cases } from './cases.mjs';

function matchesOutput(expected, actual, absent) {
  if (expected.length !== actual.length) return false;

  const aliases = new Map(expected.map((wire) => [wire.id, null]));
  if (aliases.size !== expected.length) throw new Error('Duplicate expected wire ID');
  for (const alias of Object.keys(absent)) {
    if (!aliases.has(alias)) throw new Error(`Unknown expected wire ID for absence assertion: ${alias}`);
  }

  function matchesWire(pattern, wire) {
    if (pattern.type !== wire.type || absent[pattern.id]?.some((key) => Object.hasOwn(wire.attrs, key))) {
      return false;
    }
    return Object.entries(pattern.attrs).every(([key, tokens]) => {
      const values = wire.attrs[key] ?? [];
      return tokens.length === values.length && tokens.every((token, index) => {
        const wanted = readVal(token);
        const got = readVal(values[index]);
        if (wanted.kind !== got.kind) return false;
        if (wanted.kind === 'ref' && aliases.has(wanted.v)) {
          const target = aliases.get(wanted.v);
          return target === null || target === got.v;
        }
        return wanted.v === got.v;
      });
    });
  }

  // Bind expected wire IDs to actual outputs before checking references among them.
  const assigned = [];
  const used = new Set();
  function assign(index) {
    if (index === expected.length) {
      return expected.every((wire, i) => matchesWire(wire, assigned[i]));
    }
    const pattern = expected[index];
    for (const wire of actual) {
      if (used.has(wire.id) || !matchesWire(pattern, wire)) continue;
      aliases.set(pattern.id, wire.id);
      assigned.push(wire);
      used.add(wire.id);
      if (assign(index + 1)) return true;
      used.delete(wire.id);
      assigned.pop();
      aliases.set(pattern.id, null);
    }
    return false;
  }

  return assign(0);
}

export function runStageCase(fixture, { captureExecution = false } = {}) {
  const { id, stage: name, family = id, status: expectedStatus = 'quiescent', storage = 'memory' } = fixture;
  const result = { id, family, stage: name, passed: false, expectedStatus,
    status: null, outputCount: null, waves: null, firings: null };
  let store;
  try {
    const records = parseSop(fixture.records ?? '');
    const graph = parseSop(fixture.graph ?? '');
    if (records.some(({ type }) => type !== 'kb.record')) throw new Error('Expected kb.record fixture data');
    if (graph.some(({ type }) => type !== 'kb.edge' && type !== 'kb.label')) {
      throw new Error('Expected kb.edge or kb.label fixture graph data');
    }
    if (storage === 'memory') {
      const edges = graph.filter(({ type }) => type === 'kb.edge');
      const aliases = graph.filter(({ type }) => type === 'kb.label').map((label) =>
        [attrFirst(label, 'term'), attrFirst(label, 'text'), attrFirst(label, 'preferred') === 'true']);
      store = openKnowledgeStore({ storage: 'memory', records, edges, aliases });
    } else if (storage !== 'unavailable') {
      throw new Error(`Unknown fixture storage ${storage}`);
    }
    const { validator, program } = compileWireProgram(store, name);
    const compiled = program.find(({ stage }) => stage.name === name);
    if (!compiled) throw new Error(`Unknown stage ${name}`);
    const { stage, registry, defaults, limits } = compiled;
    const recordCheck = validator.validate(records, { strictUnknownTypes: true });
    if (!recordCheck.ok) throw new Error(`Invalid fixture records: ${JSON.stringify(recordCheck.violations)}`);
    const graphCheck = validator.validate(graph, { strictUnknownTypes: true });
    if (!graphCheck.ok) throw new Error(`Invalid fixture graph: ${JSON.stringify(graphCheck.violations)}`);
    const omitted = new Set(fixture.withoutDefaults ?? []);
    for (const id of omitted) {
      if (!defaults.some(wire => wire.id === id)) throw new Error(`Unknown excluded stage default: ${id}`);
    }
    const visibleDefaults = defaults.filter(wire => !omitted.has(wire.id));
    const input = [...parseSop(fixture.input), ...visibleDefaults];
    const inputCheck = validator.validate(input, { strictUnknownTypes: true });
    if (!inputCheck.ok) throw new Error(`Invalid fixture input: ${JSON.stringify(inputCheck.violations)}`);
    const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
    const execution = executeWireStage(input, stage, registry, { ...limits, schemas, captureInterruptions: true });
    if (captureExecution) {
      result.execution = execution;
      result.defaultIds = visibleDefaults.map(wire => wire.id);
    }
    result.status = execution.status;
    result.outputCount = execution.outputs.length;
    result.waves = execution.waves.length;
    result.firings = execution.waves.reduce((count, wave) => count + wave.firings.length, 0);

    if (result.status !== expectedStatus) {
      throw new Error(`Expected ${expectedStatus}, received ${result.status}: ${JSON.stringify(execution.diagnostics)}`);
    }
    const expected = parseSop(fixture.expected);
    if (!matchesOutput(expected, execution.outputs, fixture.absent ?? {})) {
      throw new Error(`Expected outputs:\n${formatSop(expected)}\nActual outputs:\n${formatSop(execution.outputs)}`);
    }
    result.passed = true;
  } catch (error) {
    result.error = `${id}: ${error.message}`;
  } finally {
    store?.close();
  }
  return result;
}

export function runStageCorpus(fixtures = cases) {
  const results = fixtures.map(fixture => runStageCase(fixture));
  const stages = new Map();
  let passed = 0;
  for (const result of results) {
    const { stage, family } = result;
    if (!stages.has(stage)) {
      stages.set(stage, { stage, cases: 0, passed: 0, failed: 0, outputCount: 0, waves: 0, firings: 0,
        families: new Set() });
    }
    const aggregate = stages.get(stage);
    aggregate.cases++;
    aggregate.outputCount += result.outputCount ?? 0;
    aggregate.waves += result.waves ?? 0;
    aggregate.firings += result.firings ?? 0;
    aggregate.families.add(family);
    if (result.passed) {
      aggregate.passed++;
      passed++;
    } else {
      aggregate.failed++;
    }
  }
  return {
    passed,
    failed: results.length - passed,
    stages: [...stages.values()].map(({ families, ...counts }) => ({ ...counts, families: families.size })),
    cases: results,
  };
}

function main(args) {
  let fixtures = cases;
  if (args.length) {
    const [option, value] = args;
    const property = new Map([['--stage', 'stage'], ['--case', 'id']]).get(option);
    if (args.length !== 2 || !property || !value) throw new Error('Usage: node eval/stages/run.mjs [--stage NAME | --case ID]');
    fixtures = cases.filter((fixture) => fixture[property] === value);
    if (!fixtures.length) throw new Error(`No stage corpus cases match ${option} ${value}`);
  }
  const report = runStageCorpus(fixtures);
  console.log(JSON.stringify(report, null, 2));
  if (report.failed) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
