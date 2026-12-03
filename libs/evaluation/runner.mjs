import { performance } from 'node:perf_hooks';
import { attrFirst, formatSop, parseSop, readVal } from '../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../knowledge/src/store.mjs';
import { compileWireProgram } from '../../src/runtime/program.mjs';
import { validateVariantFields } from './markdown.mjs';

function findOutputMatch(expected, actual, absent, mode, subset = false, inputIds = new Set()) {
  if (subset ? expected.length > actual.length : expected.length !== actual.length) return null;

  const aliases = new Map(expected.map((wire) => [wire.id, null]));
  if (aliases.size !== expected.length) throw new Error('Duplicate expected wire ID');
  for (const alias of Object.keys(absent)) {
    if (!aliases.has(alias)) throw new Error(`Unknown expected wire ID for absence assertion: ${alias}`);
  }

  function matchesWire(pattern, wire) {
    if (pattern.type !== wire.type || (inputIds.has(pattern.id) && pattern.id !== wire.id) || absent[pattern.id]?.some((key) => Object.hasOwn(wire.attrs, key))) {
      return false;
    }
    if (mode === 'exact' && Object.keys(pattern.attrs).length !== Object.keys(wire.attrs).length) return false;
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

  return assign(0) ? assigned.map(wire => wire.id) : null;
}

export function matchesOutput(expected, actual, absent = {}, mode = 'pattern') {
  return findOutputMatch(expected, actual, absent, mode) !== null;
}

function assertValid(validator, wires, references, label, pattern = false, absent = {}) {
  const { violations } = validator.validate(wires, { strictUnknownTypes: true, referenceWires: references });
  const errors = pattern ? violations.filter(({ kind, id, key }) =>
    !['open-key', 'missing-present'].includes(kind) || absent[id]?.includes(key)) : violations;
  for (const wire of wires) {
    if (!validator.types.has(wire.type)) errors.push({ kind: 'unknown-type', id: wire.id, type: wire.type });
    for (const key of Object.keys(wire.attrs)) {
      if (!validator.declaresSlot(wire.type, key)) errors.push({ kind: 'unknown-key', id: wire.id, key });
    }
  }
  if (errors.length) throw new Error(label + ': ' + JSON.stringify(errors));
}

function variantDefinitions(fixture) {
  return fixture.variants ?? [{ name: 'Legacy contract', mode: 'pattern', expected: fixture.expected, absent: fixture.absent }];
}

export function createStageRunner({ compile = compileWireProgram, openStore = openKnowledgeStore, stageStrategies = {}, measureTiming = false } = {}) {
  const compiled = new Map();
  const storeMethods = ['resolve', 'displayLabel', 'neighbors', 'lookup'];

  function environment(stage, storage, timing) {
    const key = stage + '/' + storage;
    if (compiled.has(key)) {
      if (timing) timing.cacheHit = true;
      return compiled.get(key);
    }
    const started = timing && performance.now();
    try {
      const holder = {};
      const store = storage === 'memory' ? {
        get graphAvailable() { return holder.store.graphAvailable; },
        ...Object.fromEntries(storeMethods.map(method => [method, (...args) => holder.store[method](...args)])),
      } : undefined;
      const { validator, program, strategies } = compile(store, stage, { stageStrategies });
      const result = { validator, holder, strategies, entry: program.find(candidate => candidate.stage.name === stage) };
      if (!result.entry) throw new Error('Unknown stage ' + stage);
      compiled.set(key, result);
      if (timing) timing.compiledContext = true;
      return result;
    } finally {
      if (timing) timing.compileMs = performance.now() - started;
    }
  }

  function run(fixture, { captureExecution = false } = {}) {
    const { id, stage: name, family = id, status: expectedStatus = 'quiescent', storage = 'memory' } = fixture;
    const result = { id, family, stage: name, passed: false, expectedStatus,
      status: null, outputCount: null, waves: null, firings: null };
    for (const key of ['scenario', 'step', 'predecessor']) {
      if (fixture[key] !== undefined) result[key] = fixture[key];
    }
    const timing = measureTiming ? { cacheHit: false, compiledContext: false } : undefined;
    if (timing) result.timing = timing;
    let activePhase;
    let phaseStarted;
    function phase(next) {
      if (!timing) return;
      const now = performance.now();
      if (activePhase) timing[activePhase] = (timing[activePhase] ?? 0) + (now - phaseStarted);
      activePhase = next;
      phaseStarted = now;
    }
    let holder;
    try {
      phase('prepareMs');
      if (!['memory', 'unavailable'].includes(storage)) throw new Error('Unknown fixture storage ' + storage);
      phase();
      const { validator, holder: selectedStore, strategies, entry } = environment(name, storage, timing);
      phase('prepareMs');
      holder = selectedStore;
      const { stage, registry, defaults, limits } = entry;
      const context = parseSop(fixture.context ?? '');
      const records = [...parseSop(fixture.records ?? ''), ...context.filter(wire => wire.type === 'kb.record')];
      const graph = [...parseSop(fixture.graph ?? ''), ...context.filter(wire => ['kb.edge', 'kb.label'].includes(wire.type))];
      if (records.some(wire => wire.type !== 'kb.record')
        || graph.some(wire => !['kb.edge', 'kb.label'].includes(wire.type))) throw new Error('Invalid fixture knowledge context');
      assertValid(validator, [...records, ...graph], [], 'Invalid fixture knowledge context');
      if (storage === 'memory') {
        holder.store = openStore({
          storage, records, edges: graph.filter(wire => wire.type === 'kb.edge'),
          aliases: graph.filter(wire => wire.type === 'kb.label').map(wire => [
            attrFirst(wire, 'term'), attrFirst(wire, 'text'), attrFirst(wire, 'preferred') === 'true',
          ]),
        });
      }
      const omitted = new Set(fixture.withoutDefaults ?? []);
      for (const id of omitted) {
        if (!defaults.some(wire => wire.id === id)) throw new Error('Unknown excluded stage default ' + id);
      }
      const visible = defaults.filter(wire => !omitted.has(wire.id));
      const storeFacts = new Set([...records, ...graph]);
      const circuit = [...context.filter(wire => !storeFacts.has(wire)), ...parseSop(fixture.input)];
      const order = fixture.inputOrder;
      const byId = new Map(circuit.map(wire => [wire.id, wire]));
      if (order && (order.length !== circuit.length || byId.size !== circuit.length
        || new Set(order).size !== order.length || order.some(id => !byId.has(id)))) {
        throw new Error('inputOrder must name every Context and Request circuit wire once');
      }
      const input = [...(order ? order.map(id => byId.get(id)) : circuit), ...visible];
      assertValid(validator, input, [], 'Invalid fixture input');
      const inputIds = new Set(input.map(wire => wire.id));
      phase('checkMs');
      const policy = fixture.resultPolicy ?? 'alternatives';
      if (!['alternatives', 'constraints'].includes(policy)) throw new Error('Invalid Result policy ' + policy);
      function prepare(variant) {
        validateVariantFields(variant, { inline: true });
        const { name, mode, expected, absent = {}, internal = {} } = variant;
        if (!['exact', 'pattern'].includes(mode)) throw new Error('Invalid Result variant mode ' + mode);
        const wires = parseSop(expected);
        if (new Set(wires.map(wire => wire.id)).size !== wires.length) throw new Error('Duplicate expected wire ID');
        for (const wire of wires) {
          if (!stage.outputTypes.has(wire.type)) throw new Error('Undeclared Result output type ' + wire.type);
        }
        for (const [id, keys] of Object.entries(absent)) {
          const wire = wires.find(candidate => candidate.id === id);
          if (!wire || keys.some(key => !validator.declaresSlot(wire.type, key))) {
            throw new Error('Unknown Result absence target ' + id);
          }
          if (keys.some(key => Object.hasOwn(wire.attrs, key))) throw new Error('Contradictory Result absence target ' + id);
        }
        const declarations = Object.entries(internal).map(([id, type]) => {
          if (!stage.internalTypes.has(type) || wires.some(wire => wire.id === id) || input.some(wire => wire.id === id)) {
            throw new Error('Invalid Result internal reference declaration ' + id);
          }
          if (!wires.some(wire => Object.values(wire.attrs).flat().some(token => token === '$' + id))) {
            throw new Error('Unused Result internal reference declaration ' + id);
          }
          return { id, type, attrs: {} };
        });
        assertValid(validator, wires, [...input, ...declarations], 'Invalid Result variant ' + name, mode === 'pattern', absent);
        return { name, mode, wires, absent, declarations };
      }
      const constrained = policy === 'constraints';
      if (!constrained && ['required', 'forbidden', 'signals'].some(key => fixture[key] !== undefined)) {
        throw new Error('Result constraints and signals require constraints policy');
      }
      const variants = (constrained ? (fixture.variants ?? []) : variantDefinitions(fixture)).map(prepare);
      function constraint(name, expected) {
        const graph = prepare({ name, mode: 'pattern', expected });
        if (!graph.wires.length) throw new Error(name + ' must declare a nonempty SOP pattern');
        return graph;
      }
      let required;
      let forbidden;
      let signals;
      if (constrained) {
        required = constraint('Required', fixture.required ?? '');
        if (!required.wires.some(wire => Object.keys(wire.attrs).length)) {
          throw new Error('Required Result graph must constrain at least one slot');
        }
        if (fixture.forbidden !== undefined) forbidden = constraint('Forbidden', fixture.forbidden);
        const names = new Set();
        signals = (fixture.signals ?? []).map(({ name, expected }) => {
          if (typeof name !== 'string' || !name.trim() || names.has(name)) throw new Error('Invalid Result signal name');
          names.add(name);
          return constraint(name, expected);
        });
      }
      const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
      result.strategy = strategies.strategy(name).id;
      phase('transformMs');
      const execution = strategies.execute({
        input, stage, registry, options: { ...limits, schemas, captureInterruptions: true },
      });
      phase('checkMs');
      if (captureExecution) {
        result.execution = execution;
        result.defaultIds = visible.map(wire => wire.id);
      }
      result.status = execution.status;
      result.outputCount = execution.outputs.length;
      result.waves = execution.waves.length;
      result.firings = execution.waves.reduce((count, wave) => count + wave.firings.length, 0);
      const references = [...input, ...execution.wires];
      assertValid(validator, execution.outputs, references, 'Invalid actual outputs');
      if (result.status !== expectedStatus) throw new Error('Expected ' + expectedStatus + ', received ' + result.status);
      const actualById = new Map(execution.wires.map(wire => [wire.id, wire]));
      function witnesses(variant, subset = false) {
        if (!variant.declarations.every(({ id, type }) => actualById.get(id)?.type === type)) return null;
        return findOutputMatch(variant.wires, execution.outputs, variant.absent, variant.mode, subset, inputIds);
      }
      if (constrained) {
        const requiredWitnesses = witnesses(required, true);
        const forbiddenWitnesses = forbidden ? witnesses(forbidden, true) : null;
        const requiredMatched = requiredWitnesses !== null;
        const forbiddenMatched = forbidden ? forbiddenWitnesses !== null : null;
        result.admissibility = {
          requiredMatched, requiredWires: required.wires.length, requiredWitnesses, forbiddenMatched, forbiddenWitnesses,
          matchedExamples: variants.filter(variant => witnesses(variant) !== null).map(({ name }) => name),
          signals: signals.map(signal => {
            const evidence = witnesses(signal, true);
            return { name: signal.name, matched: evidence !== null, witnesses: evidence };
          }),
        };
        if (!requiredMatched || forbiddenMatched) throw new Error('Output fails Result constraints');
      } else {
        const matched = variants.find(variant => witnesses(variant) !== null);
        if (!matched) {
          throw new Error('Expected one Result variant:\n' + variants.map(variant => formatSop(variant.wires)).join('\nOR\n')
            + '\nActual outputs:\n' + formatSop(execution.outputs));
        }
        result.variant = matched.name;
      }
      result.passed = true;
    } catch (error) {
      result.error = id + ': ' + error.message;
    } finally {
      phase('prepareMs');
      holder?.store?.close();
      if (holder) holder.store = undefined;
      phase();
    }
    return result;
  }

  return { run };
}
