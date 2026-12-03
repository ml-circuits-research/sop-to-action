import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { parseSop, attrFirst, attrValues, writeVal } from './sop.mjs';
import { executeWaves, verifyStrategyExecution } from './wave-executor.mjs';
import { SchemaValidator } from './schema-validator.mjs';

const STAGE_SCHEMA = fileURLToPath(new URL('../../../knowledge/schema/execution/stage.sop', import.meta.url));
const validator = new SchemaValidator([STAGE_SCHEMA]);

export function loadWireStages(file) {
  return parseWireStages(readFileSync(file, 'utf8'));
}

function selector(text) {
  const [pattern, ...extra] = parseSop(`@evidence ${text}`);
  if (extra.length) throw new Error(`Invalid evidence selector ${text}`);
  return pattern;
}

function requirement(text, location = null) {
  const parts = text.split(' => ');
  if (parts.length !== (location ? 2 : 1)) throw new Error(`Invalid stage evidence requirement ${text}`);
  return { text, location, guard: location && selector(parts.shift()), alternatives: parts[0].split(' | ').map(selector) };
}

function orderStages(stages) {
  const roots = [...stages.values()].filter((stage) => stage.root);
  if (roots.length !== 1) throw new Error('Stage graph requires exactly one declared root');
  for (const stage of stages.values()) {
    if (stage.root === Boolean(stage.after.length)) throw new Error(`Missing or invalid stage edge on ${stage.name}`);
    if (new Set(stage.after).size !== stage.after.length) throw new Error(`Duplicate stage edge on ${stage.name}`);
    for (const dependency of stage.after) {
      const prior = stages.get(dependency);
      if (!prior) throw new Error(`Unknown stage dependency ${dependency}`);
      if (prior.outputSchema !== stage.inputSchema
        || ![...prior.outputTypes].some((type) => stage.inputTypes.has(type))) {
        throw new Error(`Incompatible stage edge ${dependency} -> ${stage.name}`);
      }
    }
  }
  const ordered = new Map();
  while (ordered.size < stages.size) {
    const next = [...stages.keys()].sort().find((name) =>
      !ordered.has(name) && stages.get(name).after.every((dependency) => ordered.has(dependency)));
    if (!next) throw new Error('Stage dependency cycle');
    ordered.set(next, stages.get(next));
  }
  return ordered;
}

export function parseWireStages(text) {
  const stages = new Map();
  const wires = parseSop(text);
  const check = validator.validate(wires, { strictUnknownTypes: true });
  if (!check.ok) throw new Error(`Invalid wire stage declarations: ${JSON.stringify(check.violations)}`);
  for (const wire of wires) {
    const name = attrFirst(wire, 'name');
    const entry = attrFirst(wire, 'entry') || null;
    const inputSchema = attrFirst(wire, 'input_schema');
    const outputSchema = attrFirst(wire, 'output_schema');
    const ruleWorlds = attrValues(wire, 'rule_world');
    const [ruleWorld] = ruleWorlds;
    const bindingWorlds = attrValues(wire, 'binding_world');
    const interfaceName = attrFirst(wire, 'interface');
    const inputTypes = new Set(attrValues(wire, 'input_type'));
    const outputTypes = new Set(attrValues(wire, 'output_type'));
    const carries = attrValues(wire, 'carry_type');
    const carryTypes = new Set(carries);
    const internalTypes = new Set(attrValues(wire, 'internal_type'));
    const diagnosticTypes = new Set(attrValues(wire, 'diagnostic_type'));
    const consumeTypes = new Set(attrValues(wire, 'consume_type'));
    const after = attrValues(wire, 'after');
    const root = attrFirst(wire, 'root') === 'true';
    const policy = attrFirst(wire, 'policy');
    const policyWorld = attrFirst(wire, 'policy_world');
    const policyInputs = attrValues(wire, 'policy_input');
    const requirements = [
      ...attrValues(wire, 'require_output').map((text) => requirement(text)),
      ...attrValues(wire, 'require_on_input').map((text) => requirement(text, 'input')),
      ...attrValues(wire, 'require_on_output').map((text) => requirement(text, 'output')),
    ];
    if (wire.type !== 'wire.stage' || !name || stages.has(name)
      || new Set([...ruleWorlds, ...bindingWorlds]).size !== ruleWorlds.length + bindingWorlds.length
      || carryTypes.size !== carries.length || carries.some((type) => !outputTypes.has(type))
      || [...diagnosticTypes].some((type) => !internalTypes.has(type) || outputTypes.has(type))
      || !inputSchema || !outputSchema || !ruleWorld || !interfaceName || (policyWorld && !policy)
      || requirements.some(({ alternatives }) => alternatives.some(({ type }) => !outputTypes.has(type)))) {
      throw new Error(`Invalid wire stage ${wire.id}`);
    }
    stages.set(name, { name, entry, inputSchema, outputSchema, ruleWorld, ruleWorlds, bindingWorlds, interfaceName,
      inputTypes, outputTypes, carryTypes, internalTypes, diagnosticTypes, consumeTypes, after, root, requirements, policy, policyWorld, policyInputs,
      optionalOutput: attrFirst(wire, 'optional_output') === 'true',
      preferenceWorld: attrFirst(wire, 'preference_world'), contextWorlds: attrValues(wire, 'context_world') });
  }
  return orderStages(stages);
}

function matches(wire, pattern) {
  return wire.type === pattern.type && Object.keys(pattern.attrs).every((key) => {
    if (key.startsWith('nonempty.')) {
      return attrValues(wire, key.slice(9)).some((value) => String(value).trim());
    }
    const actual = attrValues(wire, key);
    return attrValues(pattern, key).every((value) => actual.includes(value));
  });
}

export function executeWireStage(input, stage, registry, { maxWaves, maxFirings, maxRepairs, schemas = new Map(), entryInputs, captureInterruptions, waveStrategy = executeWaves } = {}) {
  if ((stage.entry && !registry.has(stage.entry)) || (stage.policy && !registry.has(stage.policy))) {
    throw new Error(`Unregistered semantics for stage ${stage.name}`);
  }
  const id = `stage.${stage.name}.entry`;
  const existing = input.find((wire) => wire.id === id);
  if (existing && (existing.type !== stage.entry || attrFirst(existing, 'stage') !== stage.name
      || JSON.stringify(attrValues(existing, 'rule_world')) !== JSON.stringify(stage.ruleWorlds ?? [stage.ruleWorld]) || attrFirst(existing, 'interface') !== stage.interfaceName)) {
    throw new Error(`Invalid existing entry on stage ${stage.name}`);
  }
  const reads = existing ? attrValues(existing, 'input') : entryInputs || input
    .filter((wire) => !stage.inputTypes.size || stage.inputTypes.has(wire.type)).map((wire) => wire.id);
  const entry = {
    id, type: stage.entry, attrs: {
      stage: [writeVal(stage.name)], rule_world: (stage.ruleWorlds ?? [stage.ruleWorld]).map(path => writeVal(path)),
      interface: [writeVal(stage.interfaceName)], input: reads.map((id) => writeVal(id, 'ref')),
    },
  };
  const selectedIds = new Set(reads);
  const selected = input.filter((wire) => selectedIds.has(wire.id));
  if (stage.inputTypes.size && selected.some((wire) => !stage.inputTypes.has(wire.type))) {
    throw new Error(`Undeclared input type in stage ${stage.name}`);
  }
  const inputCheck = schemas.get(stage.inputSchema)?.validate(selected, { strictUnknownTypes: true, referenceWires: input });
  if (inputCheck && !inputCheck.ok) throw new Error(`Invalid input to stage ${stage.name}`);
  const initial = stage.entry && !existing ? [...input, entry] : [...input];
  const executionOptions = {
    maxWaves, maxFirings, maxRepairs, captureInterruptions, scope: stage.name,
    signature: { writes: new Set([...stage.outputTypes, ...stage.internalTypes]), consumes: stage.consumeTypes },
    policy: stage.policy && { name: stage.name, type: stage.policy, inputs: stage.policyInputs, ruleWorld: stage.policyWorld || stage.ruleWorld },
  };
  const outcome = waveStrategy === executeWaves
    ? executeWaves(initial, registry, executionOptions)
    : verifyStrategyExecution(waveStrategy, initial, registry, executionOptions);
  const written = new Set(outcome.wires
    .filter((wire) => wire.type === 'exec.receipt' && attrFirst(wire, 'scope') === stage.name)
    .flatMap((wire) => attrValues(wire, 'writes')));
  const outputs = outcome.wires.filter((wire) => written.has(wire.id) && stage.outputTypes.has(wire.type));
  const quiescent = outcome.status === 'quiescent';
  const committed = quiescent && stage.internalTypes.size ? outcome.wires.filter((wire) =>
    written.has(wire.id) && (stage.outputTypes.has(wire.type) || stage.internalTypes.has(wire.type))) : outputs;
  const outputCheck = schemas.get(stage.outputSchema)?.validate(committed,
    { strictUnknownTypes: true, referenceWires: outcome.wires });
  if (outputCheck && !outputCheck.ok) {
    throw new Error(`Invalid output from stage ${stage.name}: ${JSON.stringify(outputCheck.violations[0])}`);
  }
  if (quiescent) {
    for (const { text, location, guard, alternatives } of stage.requirements) {
      const facts = location === 'input' ? selected : outputs;
      if (guard && !facts.some((wire) => matches(wire, guard))) continue;
      if (!outputs.some((wire) => alternatives.some((pattern) => matches(wire, pattern)))) {
        if (captureInterruptions) return {
          ...outcome, status: 'contract', stage: stage.name, initial, outputs,
          diagnostics: { ...outcome.diagnostics, requirement: text },
        };
        throw new Error(`Missing stage evidence in ${stage.name}: ${text}`);
      }
    }
  }
  const diagnosticWires = committed.filter((wire) => stage.diagnosticTypes?.has(wire.type));
  return { ...outcome, stage: stage.name, initial, outputs, diagnosticWires };
}
