import { isDeepStrictEqual } from 'node:util';
import { readVal, writeVal, attrFirst } from './sop.mjs';

export class WaveConflict extends Error {
  constructor(message, { wire, writers }) {
    super(message);
    this.name = 'WaveConflict';
    this.wire = wire;
    this.writers = writers;
  }
}

export class ExecutionLimit extends Error {
  constructor(message, bound) {
    super(message);
    this.name = 'ExecutionLimit';
    this.bound = bound;
  }
}

const ordered = (values) => [...values].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);

function inventory(wires) {
  const active = new Map();
  for (const wire of wires) {
    if (active.has(wire.id)) throw new Error(`Duplicate wire ${wire.id}`);
    active.set(wire.id, wire);
  }
  return active;
}

function completion(node, patch, scope) {
  const written = [...patch.add, ...patch.rewrite].map((wire) => writeVal(wire.id));
  return { id: `receipt.${node.id}`, type: 'exec.receipt', attrs: {
    activation: [writeVal(node.id)], operation: [writeVal(node.type)],
    ...(written.length && { writes: written }),
    ...(scope && { scope: [writeVal(scope)] }),
  } };
}

function completed(active) {
  const done = new Set();
  for (const wire of active.values()) {
    if (wire.type !== 'exec.receipt') continue;
    const id = attrFirst(wire, 'activation');
    const operation = attrFirst(wire, 'operation');
    if (!id || wire.id !== `receipt.${id}` || !operation
      || (active.has(id) && active.get(id).type !== operation)) {
      throw new Error(`Invalid execution receipt ${wire.id}`);
    }
    done.add(id);
  }
  return done;
}

function refs(wire, slot) {
  return (wire.attrs[slot] || []).map((raw) => {
    const value = readVal(raw);
    if (value.kind !== 'ref') throw new Error(`${wire.id}.${slot} needs a wire reference`);
    return value.v;
  });
}

function snapshot(wire) {
  if (!wire?.id || typeof wire.id !== 'string' || !wire.type || typeof wire.type !== 'string'
    || !wire.attrs || typeof wire.attrs !== 'object' || Array.isArray(wire.attrs)) {
    throw new TypeError('Expected a wire with id, type and attributes');
  }
  const attrs = Object.fromEntries(Object.entries(wire.attrs).map(([key, values]) => {
      if (!Array.isArray(values) || values.some((token) => typeof token !== 'string')) {
        throw new TypeError(`Invalid tokens for ${wire.id}.${key}`);
      }
      values.forEach(readVal);
      return [key, Object.freeze([...values])];
    }));
  return Object.freeze({ id: wire.id, type: wire.type, attrs: Object.freeze(attrs) });
}

function dependencyGraph(active, registry, done) {
  const pending = new Map([...active].filter(([id, wire]) => registry.has(wire.type) && !done.has(id)));
  const producers = new Map();
  for (const [id, wire] of pending) {
    for (const output of refs(wire, 'output')) {
      if (producers.has(output)) throw new WaveConflict(`Conflicting producers for wire ${output}`,
        { wire: output, writers: ordered([producers.get(output), id]) });
      producers.set(output, id);
    }
  }

  const nodes = new Map();
  for (const [id, wire] of pending) {
    const predecessors = new Set();
    const missing = [];
    for (const input of refs(wire, 'input')) {
      if (pending.has(input)) predecessors.add(input);
      else if (producers.has(input) && (producers.get(input) !== id || !active.has(input))) {
        predecessors.add(producers.get(input));
      }
      else if (!active.has(input)) missing.push(input);
    }
    nodes.set(id, { predecessors, missing: ordered(new Set(missing)) });
  }
  return nodes;
}

// Pending predecessors reveal actual cycle paths separately from missing inputs.
function cycles(nodes) {
  const paths = [];
  const open = new Map();
  const closed = new Set();
  const stack = [];
  function visit(id) {
    if (open.has(id)) {
      const cycle = stack.slice(open.get(id));
      const first = ordered(cycle)[0];
      const offset = cycle.indexOf(first);
      const path = [...cycle.slice(offset), ...cycle.slice(0, offset), first];
      if (!paths.some((prior) => prior.join('\0') === path.join('\0'))) paths.push(path);
      return;
    }
    if (closed.has(id)) return;
    open.set(id, stack.length);
    stack.push(id);
    for (const dep of ordered(nodes.get(id).predecessors)) visit(dep);
    stack.pop();
    open.delete(id);
    closed.add(id);
  }
  for (const id of ordered(nodes.keys())) visit(id);
  return paths;
}

function blockedState(nodes) {
  const unresolved = ordered(nodes.keys()).flatMap((node) => nodes.get(node).missing
    .map((input) => ({ node, input })));
  const dependencyCycles = cycles(nodes);
  return {
    status: dependencyCycles.length ? 'cycle' : 'blocked',
    pending: ordered(nodes.keys()),
    diagnostics: { unresolved, cycles: dependencyCycles },
  };
}

function applyWave(active, done, wave, executable = new Set(), signature = null) {
  if (wave.observations?.length) {
    if (wave.firings.length) throw new Error('Observations must enter in their own wave');
    const observations = inventory(wave.observations.map(snapshot));
    for (const id of observations.keys()) {
      if (active.has(id)) throw new Error(`Duplicate observed wire ${id}`);
    }
    for (const [id, wire] of observations) active.set(id, wire);
  }
  const pendingOutputs = new Map();
  for (const id of executable) {
    if (done.has(id) || !active.has(id)) continue;
    for (const output of refs(active.get(id), 'output')) pendingOutputs.set(output, id);
  }
  const writers = new Map();
  const executing = new Set();
  for (const firing of wave.firings) {
    if (!active.has(firing.id) || done.has(firing.id) || executing.has(firing.id)) {
      throw new Error(`Invalid execution of ${firing.id}`);
    }
    executing.add(firing.id);
    const node = active.get(firing.id);
    const receipt = completion(node, firing.patch, wave.scope);
    if (JSON.stringify(firing.receipt) !== JSON.stringify(receipt)) throw new Error(`Invalid receipt on ${firing.id}`);
    if (active.has(receipt.id) || writers.has(receipt.id)) throw new Error(`Conflicting receipt ${receipt.id}`);
    writers.set(receipt.id, firing.id);
    const declared = refs(node, 'input');
    if (node.type !== firing.type || declared.length !== firing.inputs.length
      || !firing.inputs.every((input, i) => declared[i] === input)) throw new Error(`Changed inputs on ${firing.id}`);
    for (const input of firing.inputs) {
      if (!active.has(input)) throw new Error(`Unresolved firing input ${input} on ${firing.id}`);
      const producer = pendingOutputs.get(input);
      if ((executable.has(input) && !done.has(input)) || (producer && producer !== firing.id)) {
        throw new Error(`Unfinished firing dependency ${input} on ${firing.id}`);
      }
    }
    const outputs = new Set(refs(node, 'output'));
    const written = [...firing.patch.add, ...firing.patch.rewrite];
    if (signature) {
      for (const wire of written) {
        if (!signature.writes.has(wire.type)) throw new Error(`Undeclared write of ${wire.type} in stage ${wave.scope}`);
      }
      for (const id of firing.patch.retract) {
        const type = active.get(id)?.type;
        if (type && !signature.consumes.has(type)) throw new Error(`Undeclared consumption of ${type} in stage ${wave.scope}`);
      }
    }
    const writes = new Set(written.map((wire) => wire.id));
    if ([...outputs].some((id) => !writes.has(id))) throw new Error(`Wire ${firing.id} did not produce its declared output`);
    for (const [action, ids] of [
      ['retract', firing.patch.retract],
      ['add', firing.patch.add.map((wire) => wire.id)],
      ['rewrite', firing.patch.rewrite.map((wire) => wire.id)],
    ]) {
      for (const id of ids) {
        if (id.startsWith('receipt.')) throw new Error(`Reserved receipt target ${id}`);
        if (action !== 'add' && !declared.includes(id) && !outputs.has(id)) {
          throw new Error(`Undeclared ${action} target ${id} on ${firing.id}`);
        }
        if (writers.has(id)) throw new WaveConflict(
          `Conflicting next-wave writes to ${id} from ${writers.get(id)} and ${firing.id}`,
          { wire: id, writers: ordered([writers.get(id), firing.id]) });
        if (active.has(id) === (action === 'add') || (action === 'add' && done.has(id))) {
          throw new Error(`Cannot ${action} ${id}`);
        }
        writers.set(id, firing.id);
      }
    }
  }

  for (const firing of wave.firings) {
    for (const id of firing.patch.retract) active.delete(id);
    for (const wire of [...firing.patch.rewrite, ...firing.patch.add]) active.set(wire.id, wire);
    active.set(firing.receipt.id, snapshot(firing.receipt));
    done.add(firing.id);
  }
}

function normalizedPatch(result) {
  return {
    add: (result.add || []).map(snapshot),
    retract: [...result.retract || []],
    rewrite: (result.rewrite || []).map(snapshot),
  };
}

// Observations have source-owned IDs. Two independent reads may return the same
// immutable fact. Materialize it once while retaining each consumer's reference.
function publishObservations(firings, active) {
  const publications = new Map();
  const exclusive = new Map();
  for (const { id, patch } of firings) {
    for (const target of [...patch.add, ...patch.rewrite].map((wire) => wire.id).concat(patch.retract)) {
      exclusive.set(target, id);
    }
  }
  for (const firing of firings) {
    const added = [];
    for (const fact of firing.observations) {
      const prior = publications.get(fact.id);
      const existing = prior?.fact ?? active.get(fact.id);
      if (exclusive.has(fact.id) || (existing && !isDeepStrictEqual(existing, fact))) {
        const owner = exclusive.get(fact.id) ?? prior?.writer ?? fact.id;
        throw new WaveConflict(`Inconsistent publication of ${fact.id}`,
          { wire: fact.id, writers: ordered([owner, firing.id]) });
      }
      if (!existing) added.push(fact);
      publications.set(fact.id, { fact, writer: firing.id });
    }
    firing.patch.add.unshift(...added);
    delete firing.observations;
  }
}

function step(node, active, registry) {
  const inputs = refs(node, 'input');
  const source = Object.freeze(inputs.map((id) => snapshot(active.get(id))));
  const result = registry.get(node.type).execute(source, snapshot(node));
  if (!result || typeof result !== 'object' || typeof result.then === 'function') {
    throw new Error(`Wire ${node.id} must return a synchronous patch`);
  }
  const patch = normalizedPatch(result);
  return { id: node.id, type: node.type, inputs, patch, observations: (result.publish ?? []).map(snapshot), ...(result.evidence && { evidence: result.evidence }) };
}

function observeBlockage(state, { name, type, ruleWorld, inputs = [] }, attempt) {
  const prefix = `environment.${name}.${attempt}`;
  const facts = state.diagnostics.unresolved.map(({ node, input }, index) => ({
    id: `${prefix}.missing.${index}`, type: 'wire.diagnostic', attrs: {
      stage: [writeVal(name)], status: ['unresolved'], node: [writeVal(node, 'ref')], expected: [writeVal(input)],
    },
  }));
  const policyId = `${prefix}.policy`;
  return [...facts, {
    id: policyId, type, attrs: {
      stage: [writeVal(name)], rule_world: [writeVal(ruleWorld || name)],
      input: [...facts.map((wire) => wire.id), ...inputs].map((id) => writeVal(id, 'ref')),
    },
  }];
}

export function executeWaves(input, registry, { maxWaves = 100, maxFirings = 10_000, policy, maxRepairs = 1, scope, signature, captureInterruptions = false } = {}) {
  if ([maxWaves, maxFirings, maxRepairs].some((value) => !Number.isSafeInteger(value) || value < 0)) {
    throw new TypeError('Expected nonnegative integer execution bounds');
  }
  const active = inventory(input.map(snapshot));
  const done = completed(active);
  const waves = [];
  let attempts = [...active.values()].filter((wire) => policy && wire.type === policy.type
    && wire.id.startsWith(`environment.${policy.name}.`) && wire.id.endsWith('.policy')).length;
  let fired = 0;
  try {
    while (true) {
      const graph = dependencyGraph(active, registry, done);
      if (!graph.size) {
        return { status: 'quiescent', wires: [...active.values()], waves, pending: [],
          diagnostics: { unresolved: [], cycles: [] } };
      }
      const frontier = ordered(graph.keys()).filter((id) => {
        const { predecessors, missing } = graph.get(id);
        return !predecessors.size && !missing.length;
      });
      if (!frontier.length) {
        const state = blockedState(graph);
        const canObserve = policy && state.status === 'blocked' && attempts < maxRepairs && waves.length < maxWaves;
        if (!canObserve) return { ...state, wires: [...active.values()], waves };
        const observations = observeBlockage(state, policy, ++attempts);
        const observation = { number: waves.length + 1, observations, firings: [] };
        applyWave(active, done, observation);
        waves.push(observation);
        continue;
      }
      if (waves.length >= maxWaves || fired + frontier.length > maxFirings) {
        return { status: 'limit', wires: [...active.values()], waves, pending: ordered(graph.keys()),
          diagnostics: { unresolved: [], cycles: [], bound: waves.length >= maxWaves ? 'waves' : 'firings' } };
      }
      const wave = { number: waves.length + 1, ...(scope && { scope }),
        firings: frontier.map((id) => step(active.get(id), active, registry)) };
      publishObservations(wave.firings, active);
      for (const firing of wave.firings) firing.receipt = completion(active.get(firing.id), firing.patch, scope);
      applyWave(active, done, wave, new Set(graph.keys()), signature);
      fired += wave.firings.length;
      waves.push(wave);
    }
  } catch (error) {
    if (!captureInterruptions || !(error instanceof WaveConflict || error instanceof ExecutionLimit)) throw error;
    const conflict = error instanceof WaveConflict;
    return {
      status: conflict ? 'conflict' : 'limit', wires: [...active.values()], waves,
      pending: ordered([...active.values()].filter(({ id, type }) => registry.has(type) && !done.has(id)).map(({ id }) => id)),
      diagnostics: { unresolved: [], cycles: [], ...(conflict
        ? { conflict: { target: error.wire, writers: error.writers } }
        : { bound: error.bound }) },
    };
  }
}

export function replayWaves(input, waves) {
  const active = inventory(input.map(snapshot));
  const done = completed(active);
  const executable = new Set(waves.flatMap((wave) => wave.firings.map((firing) => firing.id)));
  for (const [index, wave] of waves.entries()) {
    if (wave.number !== index + 1) throw new Error(`Invalid wave number ${wave.number}`);
    const verified = { ...wave, firings: wave.firings.map((firing) => ({
      ...firing, patch: normalizedPatch(firing.patch),
    })) };
    applyWave(active, done, verified, executable);
  }
  return [...active.values()];
}

/** Run a trusted alternative scheduler behind the same stage custody checks. */
export function verifyStrategyExecution(strategy, input, registry, options) {
  const operations = new Map();
  for (const [type, descriptor] of registry) {
    const copy = { ...descriptor };
    if (descriptor.reads instanceof Set) copy.reads = new Set(descriptor.reads);
    operations.set(type, copy);
  }
  const execution = strategy(Object.freeze(input.map(snapshot)), operations, {
    ...options,
    signature: {
      writes: new Set(options.signature.writes),
      consumes: new Set(options.signature.consumes),
    },
    policy: options.policy && { ...options.policy, inputs: [...options.policy.inputs] },
  });
  const { status, wires, waves, pending, diagnostics } = execution ?? {};
  if (!['quiescent', 'blocked', 'cycle', 'conflict', 'limit'].includes(status)
      || !Array.isArray(wires) || !Array.isArray(waves) || !Array.isArray(pending)
      || !diagnostics || typeof diagnostics !== 'object') {
    throw new Error('Invalid stage strategy outcome');
  }
  const maxWaves = options.maxWaves ?? 100;
  const maxFirings = options.maxFirings ?? 10_000;
  const maxRepairs = options.maxRepairs ?? 1;
  if (waves.length > maxWaves) throw new Error('Stage strategy exceeded its wave budget');

  const active = inventory(input.map(snapshot));
  const done = completed(active);
  let firings = 0;
  let attempts = [...active.values()].filter(wire => options.policy && wire.type === options.policy.type
    && wire.id.startsWith(`environment.${options.policy.name}.`) && wire.id.endsWith('.policy')).length;
  for (const [index, wave] of waves.entries()) {
    if (wave.number !== index + 1 || !Array.isArray(wave.firings)) throw new Error('Invalid stage strategy wave');
    const graph = dependencyGraph(active, registry, done);
    if (wave.observations?.length) {
      if (!options.policy || attempts >= maxRepairs || wave.firings.length || !graph.size
          || [...graph.values()].some(node => !node.predecessors.size && !node.missing.length)) {
        throw new Error('Invalid stage strategy observation');
      }
      const state = blockedState(graph);
      if (state.status !== 'blocked' || !isDeepStrictEqual(wave.observations, observeBlockage(state, options.policy, ++attempts))) {
        throw new Error('Invalid stage strategy observation');
      }
    } else if (!wave.firings.length || wave.scope !== options.scope || wave.firings.some(firing => {
      const dependencies = graph.get(firing.id);
      return !dependencies || dependencies.predecessors.size || dependencies.missing.length;
    })) {
      throw new Error('Invalid stage strategy firing');
    }
    firings += wave.firings.length;
    if (firings > maxFirings) throw new Error('Stage strategy exceeded its firing budget');
    const verified = { ...wave, firings: wave.firings.map(firing => ({
      ...firing, patch: normalizedPatch(firing.patch),
    })) };
    applyWave(active, done, verified, new Set(graph.keys()), options.signature);
  }

  const replayed = [...active.values()];
  if (!isDeepStrictEqual(inventory(wires.map(snapshot)), active)) {
    throw new Error('Stage strategy outcome does not match its replay');
  }
  if (status === 'quiescent' && (pending.length || dependencyGraph(active, registry, done).size)) {
    throw new Error('Stage strategy returned incomplete work as quiescent');
  }
  return { ...execution, wires: replayed };
}
