import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { attrFirst, attrValues, formatSop, parseSop, readVal } from '../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../knowledge/src/store.mjs';
import { compileWireProgram } from '../../src/runtime/program.mjs';
import { validateReviewedExample, validateVariantFields } from './markdown.mjs';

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

function schemaErrors(validator, wires, references, pattern = false, absent = {}) {
  const { violations } = validator.validate(wires, { strictUnknownTypes: true, referenceWires: references });
  const errors = pattern ? violations.filter(({ kind, id, key }) =>
    !['open-key', 'missing-present'].includes(kind) || absent[id]?.includes(key)) : violations;
  for (const wire of wires) {
    if (!validator.types.has(wire.type)) errors.push({ kind: 'unknown-type', id: wire.id, type: wire.type });
    for (const key of Object.keys(wire.attrs)) {
      if (!validator.declaresSlot(wire.type, key)) errors.push({ kind: 'unknown-key', id: wire.id, key });
    }
  }
  return errors;
}

function assertValid(validator, wires, references, label) {
  const errors = schemaErrors(validator, wires, references);
  if (errors.length) throw new Error(label + ': ' + JSON.stringify(errors));
}

const criterionIds = [
  'stage_setup', 'knowledge_context', 'input_schema', 'result_declarations', 'absence_declarations',
  'internal_declarations', 'result_slot_schema', 'result_reference_schema', 'stage_execution',
  'actual_output_schema', 'stage_status', 'output_cardinality', 'output_type_inventory',
  'pinned_output_addresses', 'internal_custody', 'output_bindings', 'required_pattern', 'forbidden_pattern',
];

const negativeOutcomes = new Set([
  'unsupported', 'ambiguous', 'missing', 'unavailable', 'invalid', 'budget', 'limit', 'domain_error',
  'incomplete', 'mismatch', 'division_by_zero', 'no_candidate', 'unassessed', 'candidate_only',
  'answer_format_unmet', 'artifact_ambiguous', 'artifact_constraint_unsupported',
  'artifact_expand_unsupported', 'artifact_missing', 'claim_inconclusive', 'count_infeasible',
  'document_unavailable', 'edit_ambiguous', 'edit_partial', 'excerpt_invalid', 'excerpt_short',
  'extract_empty', 'extract_short', 'extract_limit', 'extract_not_shorter', 'path_missing', 'path_unavailable',
  'reshape_invalid', 'reshape_unsupported', 'reshape_count_mismatch', 'reshape_limit',
  'sequence_missing_data', 'sequence_no_model', 'state_invalid', 'state_limit', 'state_unreachable', 'unplanned_bound',
]);

function reviewEligibility(result, fixture, execution) {
  if (!result.passed || result.criteria.some(({ status }) => status === 'fail' || status === 'not_reached')) {
    return { eligible: false, reason: 'symbolic_checks_incomplete' };
  }
  if (result.status !== 'quiescent') return { eligible: false, reason: 'expected_interruption' };
  const { outputs, wires } = execution;
  if (!outputs.length) return { eligible: false, reason: 'empty_output' };
  if (fixture.forbidden !== undefined && !(result.resultPolicy === 'exploration' && result.expectation === 'positive')) {
    return { eligible: false, reason: 'declared_forbidden_control' };
  }
  const renderInputs = new Set(outputs.filter(wire => wire.type === 'cnl.render').flatMap(wire => attrValues(wire, 'input')));
  const templates = renderInputs.size ? wires.filter(wire => wire.type === 'cnl.template' && renderInputs.has(wire.id)) : [];
  const negative = [...outputs, ...templates].flatMap(wire => {
    const slot = wire.type === 'chat.reply' ? 'result' : 'status';
    const status = attrFirst(wire, slot);
    return negativeOutcomes.has(status) ? [{ id: wire.id, type: wire.type, slot, status }] : [];
  });
  if (negative.length) {
    return {
      eligible: false, reason: 'explicit_negative_output',
      ...(result.resultPolicy === 'exploration' && { evidence: { outcomes: negative } }),
    };
  }
  if (result.resultPolicy === 'exploration' && result.expectation === 'negative') {
    return { eligible: false, reason: 'declared_negative_control' };
  }
  const substantive = outputs.some(wire => wire.type === 'chat.reply'
    ? Boolean(attrFirst(wire, 'text')?.trim())
    : Object.keys(wire.attrs).length > 0 && attrFirst(wire, 'status') !== 'pending');
  return substantive ? { eligible: true, reason: 'symbolic_checks_passed' }
    : { eligible: false, reason: 'no_assessable_output' };
}

function typeInventory(wires) {
  const counts = new Map();
  for (const { type } of wires) counts.set(type, (counts.get(type) ?? 0) + 1);
  return counts;
}

function referenceViolation({ kind, why }) {
  return kind === 'dangling-ref' || (kind === 'domain' && why?.startsWith('ref target '));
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
    const criteria = new Map(criterionIds.map(id => [id, { id, status: 'not_reached', reason: 'earlier_check_failed' }]));
    result.criteria = [...criteria.values()];
    let criterion;
    function begin(id) { criterion = criteria.get(id); }
    function pass(evidence) {
      delete criterion.reason;
      Object.assign(criterion, { status: 'pass', evidence });
      criterion = undefined;
    }
    function skip(reason) {
      Object.assign(criterion, { status: 'not_applicable', reason });
      criterion = undefined;
    }
    let holder;
    let observedExecution;
    try {
      phase('prepareMs');
      begin('stage_setup');
      if (!['memory', 'unavailable'].includes(storage)) throw new Error('Unknown fixture storage ' + storage);
      phase();
      const { validator, holder: selectedStore, strategies, entry } = environment(name, storage, timing);
      phase('prepareMs');
      holder = selectedStore;
      const { stage, registry, defaults, limits } = entry;
      pass({ stage: name, storage });
      begin('knowledge_context');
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
      if (records.length || graph.length) pass({ records: records.length, graphFacts: graph.length });
      else skip('no_knowledge_context');
      begin('input_schema');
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
      pass({ wires: input.length, defaults: visible.length });
      phase('checkMs');
      begin('result_declarations');
      const policy = fixture.resultPolicy ?? 'alternatives';
      const exploration = policy === 'exploration';
      if (exploration) {
        result.resultPolicy = 'exploration';
        result.expectation = fixture.expectation ?? 'unspecified';
        if (!['positive', 'negative', 'unspecified'].includes(result.expectation)) throw new Error('Invalid exploration expectation');
      }
      if (!['alternatives', 'constraints', 'exploration'].includes(policy)) throw new Error('Invalid Result policy ' + policy);
      function prepare(variant) {
        validateVariantFields(variant, { inline: true });
        const { name, mode, expected, absent = {}, internal = {} } = variant;
        if (!['exact', 'pattern'].includes(mode)) throw new Error('Invalid Result variant mode ' + mode);
        const wires = parseSop(expected);
        if (new Set(wires.map(wire => wire.id)).size !== wires.length) throw new Error('Duplicate expected wire ID');
        for (const wire of wires) {
          if (!stage.outputTypes.has(wire.type)) throw new Error('Undeclared Result output type ' + wire.type);
        }
        return { name, mode, wires, absent, internal };
      }
      const constrained = policy === 'constraints';
      const patternMode = constrained || exploration;
      if (!patternMode && ['required', 'forbidden', 'signals'].some(key => fixture[key] !== undefined)) {
        throw new Error('Result constraints and signals require constraints policy');
      }
      const variantSpecs = patternMode ? (fixture.variants ?? []) : variantDefinitions(fixture);
      const variants = variantSpecs.map(variant => {
        const prepared = prepare(variant);
        if (exploration) validateReviewedExample(variant);
        return prepared;
      });
      function constraint(label, expected) {
        const graph = prepare({ name: label, mode: 'pattern', expected });
        if (!graph.wires.length) throw new Error(label + ' must declare a nonempty SOP pattern');
        return graph;
      }
      let required;
      let forbidden;
      let signals = [];
      if (patternMode) {
        if (constrained || fixture.required !== undefined) required = constraint('Required', fixture.required ?? '');
        if (required && !required.wires.some(wire => Object.keys(wire.attrs).length)) {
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
      if (!patternMode && !variants.length) throw new Error('Expected at least one Result variant');
      const graphs = [...variants, ...[required, forbidden].filter(Boolean), ...signals];
      pass({ policy, graphs: graphs.length });
      begin('absence_declarations');
      let absentSlots = 0;
      for (const { wires, absent } of graphs) {
        for (const [id, keys] of Object.entries(absent)) {
          const wire = wires.find(candidate => candidate.id === id);
          if (!wire || keys.some(key => !validator.declaresSlot(wire.type, key))) {
            throw new Error('Unknown Result absence target ' + id);
          }
          if (keys.some(key => Object.hasOwn(wire.attrs, key))) throw new Error('Contradictory Result absence target ' + id);
          absentSlots += keys.length;
        }
      }
      if (absentSlots) pass({ slots: absentSlots });
      else skip('no_absence_assertions');
      begin('internal_declarations');
      let declarationCount = 0;
      for (const graph of graphs) {
        const { wires, internal } = graph;
        graph.declarations = Object.entries(internal).map(([id, type]) => {
          if (!stage.internalTypes.has(type) || wires.some(wire => wire.id === id) || inputIds.has(id)) {
            throw new Error('Invalid Result internal reference declaration ' + id);
          }
          if (!wires.some(wire => Object.values(wire.attrs).flat().some(token => token === '$' + id))) {
            throw new Error('Unused Result internal reference declaration ' + id);
          }
          return { id, type, attrs: {} };
        });
        declarationCount += graph.declarations.length;
      }
      if (declarationCount) pass({ declarations: declarationCount });
      else skip('no_internal_reference_declarations');
      begin('result_slot_schema');
      const checked = graphs.map(({ name, wires, declarations, mode, absent }) => ({
        name, wires, errors: schemaErrors(validator, wires, [...input, ...declarations], mode === 'pattern', absent),
      }));
      function rejectErrors(include) {
        for (const { name, errors } of checked) {
          const relevant = errors.filter(include);
          if (relevant.length) throw new Error('Invalid Result variant ' + name + ': ' + JSON.stringify(relevant));
        }
      }
      rejectErrors(error => !referenceViolation(error));
      const expectedWireCount = checked.reduce((total, { wires }) => total + wires.length, 0);
      if (expectedWireCount) pass({ wires: expectedWireCount });
      else skip('all_result_graphs_empty');
      begin('result_reference_schema');
      rejectErrors(referenceViolation);
      const referencesDeclared = graphs.some(({ wires }) => wires.some(({ attrs }) =>
        Object.values(attrs).some(tokens => tokens.some(token => token.startsWith('$')))));
      if (referencesDeclared) pass({ graphs: graphs.length });
      else skip('no_expected_reference_slots');
      begin('stage_execution');
      const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
      result.strategy = strategies.strategy(name).id;
      phase('transformMs');
      const execution = strategies.execute({
        input, stage, registry, options: { ...limits, schemas, captureInterruptions: true },
      });
      phase('checkMs');
      pass({ waves: execution.waves.length });
      observedExecution = execution;
      if (captureExecution) {
        if (exploration) {
          result.catalogDigest = createHash('sha256').update(JSON.stringify(
            [entry.fingerprint, result.strategy, validator.types],
            (_key, value) => value instanceof Map ? [...value] : value,
          )).digest('hex');
        }
        result.execution = execution;
        result.defaultIds = visible.map(wire => wire.id);
      }
      result.status = execution.status;
      result.outputCount = execution.outputs.length;
      result.waves = execution.waves.length;
      result.firings = execution.waves.reduce((count, wave) => count + wave.firings.length, 0);
      begin('actual_output_schema');
      const references = [...input, ...execution.wires];
      assertValid(validator, execution.outputs, references, 'Invalid actual outputs');
      if (execution.outputs.length) pass({ wires: execution.outputs.length });
      else skip('no_actual_output_wires');
      begin('stage_status');
      const observedStatus = { expected: expectedStatus, actual: result.status };
      criterion.evidence = observedStatus;
      if (result.status !== expectedStatus) throw new Error('Expected ' + expectedStatus + ', received ' + result.status);
      pass(observedStatus);
      const actualById = new Map(execution.wires.map(wire => [wire.id, wire]));
      function hasCustody(graph) {
        return graph.declarations.every(({ id, type }) => actualById.get(id)?.type === type);
      }
      function witnesses(graph, subset = false) {
        if (!hasCustody(graph)) return null;
        return findOutputMatch(graph.wires, execution.outputs, graph.absent, graph.mode, subset, inputIds);
      }
      function mismatch() {
        if (patternMode) throw new Error('Output fails Result constraints');
        throw new Error('Expected one Result variant:\n' + variants.map(graph => formatSop(graph.wires)).join('\nOR\n')
          + '\nActual outputs:\n' + formatSop(execution.outputs));
      }
      let candidates = patternMode ? [required].filter(Boolean) : variants;
      function narrow(id, applicable, predicate, skipped, evidence) {
        begin(id);
        if (!candidates.some(applicable)) {
          skip(skipped);
          return;
        }
        candidates = candidates.filter(predicate);
        const observation = { viableGraphs: candidates.map(graph => graph.name), ...evidence };
        if (!candidates.length) {
          criterion.evidence = observation;
          mismatch();
        }
        pass(observation);
      }
      narrow('output_cardinality', () => true, graph => patternMode
        ? graph.wires.length <= result.outputCount : graph.wires.length === result.outputCount,
      'no_result_graph', { actual: result.outputCount });
      if (!candidates.length && !exploration) mismatch();
      const inventory = typeInventory(execution.outputs);
      narrow('output_type_inventory', graph => graph.wires.length > 0, graph =>
        [...typeInventory(graph.wires)].every(([type, count]) => (inventory.get(type) ?? 0) >= count),
      'no_expected_wires', { actual: Object.fromEntries(inventory) });
      const publicIds = new Set(execution.outputs.map(wire => wire.id));
      narrow('pinned_output_addresses', graph => graph.wires.some(({ id }) => inputIds.has(id)), graph =>
        graph.wires.every(({ id }) => !inputIds.has(id) || publicIds.has(id)), 'no_pinned_output_addresses');
      narrow('internal_custody', graph => graph.declarations.length > 0, hasCustody, 'no_applicable_internal_references');
      begin('output_bindings');
      if (patternMode) {
        skip('constraints_use_required_pattern');
        begin('required_pattern');
        const requiredWitnesses = required ? witnesses(required, true) : null;
        const requiredMatched = required ? requiredWitnesses !== null : null;
        result.admissibility = {
          requiredMatched, requiredWires: required?.wires.length ?? 0, requiredWitnesses,
          forbiddenMatched: null, forbiddenWitnesses: null, matchedExamples: [], signals: [],
        };
        if (required) {
          if (!requiredMatched) mismatch();
          pass({ witnesses: requiredWitnesses });
        } else skip('no_required_pattern');
        begin('forbidden_pattern');
        if (forbidden) {
          const forbiddenWitnesses = witnesses(forbidden, true);
          result.admissibility.forbiddenWitnesses = forbiddenWitnesses;
          result.admissibility.forbiddenMatched = forbiddenWitnesses !== null;
          if (forbiddenWitnesses !== null) {
            criterion.evidence = { witnesses: forbiddenWitnesses };
            mismatch();
          }
          pass({ matches: 0 });
        } else skip('no_forbidden_pattern');
        result.admissibility.matchedExamples = variants.filter(graph => witnesses(graph) !== null).map(({ name }) => name);
        result.admissibility.signals = signals.map(signal => {
          const evidence = witnesses(signal, true);
          return { name: signal.name, matched: evidence !== null, witnesses: evidence };
        });
      } else {
        let matched;
        let evidence;
        for (const graph of candidates) {
          const found = witnesses(graph);
          if (found === null) continue;
          matched = graph;
          evidence = found;
          break;
        }
        if (!matched) mismatch();
        result.variant = matched.name;
        if (evidence.length) pass({ graph: matched.name, witnesses: evidence });
        else skip('empty_output_contract');
        begin('required_pattern');
        skip('alternatives_policy');
        begin('forbidden_pattern');
        skip('alternatives_policy');
      }
      result.passed = true;
    } catch (error) {
      result.error = id + ': ' + error.message;
      if (criterion) Object.assign(criterion, { status: 'fail', reason: error.message });
    } finally {
      phase('prepareMs');
      holder?.store?.close();
      if (holder) holder.store = undefined;
      phase();
    }
    result.subjectiveEligibility = reviewEligibility(result, fixture, observedExecution);
    return result;
  }

  return { run };
}
