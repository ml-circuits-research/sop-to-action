import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, readVal, writeVal } from '../../kernel/src/sop.mjs';
import { parseWireStages } from '../../kernel/src/wire-stages.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { buildSemanticTurnInput, compileWireProgram, ensureUniqueTurnAddresses } from '../../../src/runtime/program.mjs';

const { makeWire } = new Circuit();
const historyModes = new Set(['all', 'none', 'user', 'assistant']);
const contextTypes = new Set(['dialogue.message', 'dialogue.circuit', 'dialogue.history_topic']);
const focusTypes = new Set(['session.focus', 'session.artifact', 'session.history_view', 'session.history_boundary']);
const semanticStage = 'syntax_to_semantics';
const dialogueWorld = 'syntax-to-semantics/dialogue-context.sop';
const rolesWorld = 'syntax-to-semantics/dialogue-topic-roles.sop';
const stages = parseWireStages(readFileSync(new URL('../../../knowledge/stages/program.sop', import.meta.url), 'utf8'));

function dialogueStageStrategies(overrides, extendedRoles) {
  const selected = overrides[semanticStage] ?? overrides.semantics;
  const program = selected?.program?.[semanticStage];
  const ruleWorlds = program?.ruleWorlds ?? stages.get(semanticStage).ruleWorlds;
  return {
    ...overrides,
    [semanticStage]: {
      id: selected ? selected.id + '.dialogue' : 'semantics.dialogue',
      ...(selected?.executeWaves && { executeWaves: selected.executeWaves }),
      program: { [semanticStage]: { ...program, ruleWorlds: [...new Set([...ruleWorlds, dialogueWorld, ...(extendedRoles ? [rolesWorld] : [])])] } },
    },
  };
}

function archivedCircuit(stage, id) {
  // Keep the outgoing order and give a scoped address to every local reference.
  // Historical inputs already have a scoped address and retain that identity.
  const earlier = new Set(stage.initial.filter(wire => contextTypes.has(wire.type)).map(wire => wire.id));
  const scopedId = address => earlier.has(address) ? address : id + '.' + address;
  const writes = stage.waves.flatMap(wave => wave.firings.flatMap(({ patch }) => [...patch.add, ...patch.rewrite]));
  const sources = new Map([...stage.initial, ...writes, ...stage.wires].map(wire => [wire.id, wire]));
  function scoped(wire) {
    return {
      id: scopedId(wire.id), type: wire.type,
      attrs: Object.fromEntries(Object.entries(wire.attrs).map(([key, values]) => [
        key, values.map(raw => {
          const { kind, v } = readVal(raw);
          if (kind === 'ref') return writeVal(scopedId(v), 'ref');
          if (wire.type === 'exec.receipt' && (key === 'activation' || key === 'writes')) return writeVal(scopedId(v));
          return raw;
        }),
      ])),
    };
  }
  const nodes = new Map([...sources.values()].filter(wire => scopedId(wire.id) !== wire.id)
    .map(wire => {
      const saved = scoped(wire);
      return [saved.id, saved];
    }));
  const priorWires = new Map(stage.wires.filter(wire => scopedId(wire.id) === wire.id)
    .map(wire => [wire.id, structuredClone(wire)]));
  const outgoing = stage.wires.map(wire => scopedId(wire.id));
  const outputs = stage.outputs.map(wire => scopedId(wire.id));
  const { name, status } = stage;
  const read = address => structuredClone(nodes.get(address) ?? priorWires.get(address));
  return {
    wire: read,
    read() {
      return { id, name, status, wires: outgoing.map(read), outputs: outputs.map(read) };
    },
  };
}

function messageRecord({ prefix, position, round, speaker, text, stages }) {
  const id = prefix + '.m' + position;
  const circuits = stages.map(stage => makeWire(stage.id, 'dialogue.circuit',
    { message: id, stage: stage.name }, { message: 'ref' }));
  const message = makeWire(id, 'dialogue.message', {
    position, round, speaker, text, evidence: stages.length ? 'typed' : 'literal',
    circuit: circuits.map(wire => wire.id),
  }, { text: 'string', circuit: 'ref' });
  const semantics = stages[1];
  const topics = (semantics?.outputs ?? []).filter(wire => wire.type === 'sem.dialogue_topic')
    .map((wire, index) => makeWire(id + '.topic' + (index + 1), 'dialogue.history_topic', {
      message: id, circuit: semantics.id, source_id: semantics.id + '.' + wire.id,
      entity: attrFirst(wire, 'entity'), role: attrFirst(wire, 'role'),
    }, { message: 'ref', circuit: 'ref', source_id: 'string', entity: 'string' }));
  return { speaker, message, stages, context: [message, ...circuits, ...topics] };
}

function assistantInput(value) {
  if (value === null || typeof value === 'string') return { text: value };
  if (typeof value?.text !== 'string' || !value.parse || typeof value.parse !== 'object') {
    throw new TypeError('Assistant input requires text and a saved reading');
  }
  return value;
}

/**
 * Run the two semantics stages on existing readings. Each conversation owns
 * its ordered message prefix and its store of scoped outgoing stage circuits.
 */
export function createDialogueSemantics({ stageStrategies = {}, extendedRoles = true } = {}) {
  const compiled = ['source_analysis', semanticStage]
    .map(name => compileWireProgram(null, name, { stageStrategies: dialogueStageStrategies(stageStrategies, extendedRoles) }));
  const [sourceProgram, semanticProgram] = compiled;

  function execute(compilation, input, id) {
    const { validator, program: [{ stage, registry, defaults, limits, fingerprint }], strategies } = compilation;
    ensureUniqueTurnAddresses(input);
    const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
    const result = strategies.execute({
      input: mergeWireDefaults(input, defaults), stage, registry, options: { schemas, ...limits },
    });
    if (result.status !== 'quiescent') throw new Error('Interrupted stage ' + stage.name + ' (' + result.status + ')');
    return { ...result, id, name: stage.name, program: fingerprint, strategy: strategies.strategy(stage.name).id };
  }

  function createConversation(key) {
    if (typeof key !== 'string' || !key.trim()) throw new TypeError('Conversation key must be a nonempty string');
    const prefix = 'dialogue.c' + createHash('sha256').update(key).digest('hex');
    const records = [];
    const descriptorIndex = new Map();
    const circuits = new Map();
    let round = 1;

    function interpretedMessage({ text, parse, speaker, position, earlier, focus }) {
      const { wires } = buildSemanticTurnInput(sourceProgram.validator, round, text, parse);
      const id = prefix + '.m' + position;
      const current = makeWire('dialogue.current', 'dialogue.current', {
        position, speaker, context: 'turn.context', prior_round: speaker === 'user' ? round - 1 : round,
      }, { context: 'ref' });
      const context = structuredClone(earlier.flatMap(record => record.context));
      const source = execute(sourceProgram, wires, id + '.source_analysis');
      const semantics = execute(semanticProgram, [...source.wires, ...focus, current, ...context], id + '.syntax_to_semantics');
      const stages = [source, semantics];
      return { source, semantics, stages, context,
        record: messageRecord({ prefix, position, round, speaker, text, stages }) };
    }

    function append(record) {
      for (const wire of record.context) descriptorIndex.set(wire.id, structuredClone(wire));
      for (const stage of record.stages) {
        circuits.set(stage.id, archivedCircuit(stage, stage.id));
      }
      records.push({ speaker: record.speaker, context: structuredClone(record.context) });
    }

    return {
      turn({ text, parse, assistant = null, focus = [], history = 'all' }) {
        if (typeof text !== 'string' || !parse || typeof parse !== 'object') {
          throw new TypeError('User turn requires text and a saved reading');
        }
        if (!historyModes.has(history)) throw new TypeError('Unknown history mode ' + history);
        if (!Array.isArray(focus) || focus.some(wire => !focusTypes.has(wire?.type))) {
          throw new TypeError('External focus requires session context wires');
        }
        const reply = assistantInput(assistant);
        const prefixRecords = history === 'all' ? records : records.filter(record => record.speaker === history);
        const result = interpretedMessage({
          text, parse, speaker: 'user', position: records.length + 1, earlier: prefixRecords, focus,
        });
        // The current assistant can use the current user circuit. Commit the pair
        // only after both readings run, so a failed assistant cannot leave a half-turn.
        const position = records.length + 2;
        const assistantResult = reply.parse ? interpretedMessage({
          ...reply, speaker: 'assistant', position, earlier: [...prefixRecords, result.record], focus: [],
        }) : null;
        const assistantRecord = assistantResult?.record ?? (reply.text === null ? null : messageRecord({
          prefix, position, round, speaker: 'assistant', text: reply.text, stages: [],
        }));
        append(result.record);
        if (assistantRecord) append(assistantRecord);
        round++;
        const { record, ...output } = result;
        return { ...output, message: record.message, assistant: assistantRecord?.message ?? null,
          assistantStages: assistantResult?.stages ?? [] };
      },
      resolve(id) {
        const descriptor = descriptorIndex.get(id);
        if (descriptor) return structuredClone(descriptor);
        const match = /^(dialogue\.c[\da-f]+\.m\d+\.(?:source_analysis|syntax_to_semantics))\./u.exec(id);
        return match ? circuits.get(match[1])?.wire(id) : undefined;
      },
      readCircuit(id) {
        return circuits.get(id)?.read();
      },
    };
  }

  return { createConversation };
}
