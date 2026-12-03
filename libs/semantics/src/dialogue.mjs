import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, readVal, writeVal } from '../../kernel/src/sop.mjs';
import { parseWireStages } from '../../kernel/src/wire-stages.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { sessionEvidenceReader } from './session-memory.mjs';
import { buildSemanticTurnInput, compileWireProgram, ensureUniqueTurnAddresses } from '../../../src/runtime/program.mjs';

const { makeWire } = new Circuit();
const historyModes = new Set(['all', 'none', 'user', 'assistant']);
const contextTypes = new Set(['dialogue.message', 'dialogue.circuit', 'dialogue.history_topic']);
const focusTypes = new Set(['session.focus', 'session.artifact', 'session.history_view', 'session.history_boundary']);
const semanticStage = 'syntax_to_semantics';
const dialogueWorld = 'syntax-to-semantics/dialogue-context.sop';
const rolesWorld = 'syntax-to-semantics/dialogue-topic-roles.sop';
const evidenceWorld = 'relation-evidence/dialogue.sop';
const evidenceBinding = 'relation-evidence/bindings.sop';
const browserPack = new URL('../../../knowledge/data/browser.sqlite', import.meta.url);
const stages = parseWireStages(readFileSync(new URL('../../../knowledge/stages/program.sop', import.meta.url), 'utf8'));

function dialogueStageStrategies(overrides, extendedRoles) {
  const selected = overrides[semanticStage] ?? overrides.semantics;
  const program = selected?.program?.[semanticStage];
  const stage = stages.get(semanticStage);
  const ruleWorlds = program?.ruleWorlds ?? stage.ruleWorlds;
  return {
    ...overrides,
    [semanticStage]: {
      id: selected ? selected.id + '.dialogue' : 'semantics.dialogue',
      ...(selected?.executeWaves && { executeWaves: selected.executeWaves }),
      program: { [semanticStage]: {
        ...program,
        ruleWorlds: [...new Set([...ruleWorlds, dialogueWorld, ...(extendedRoles ? [rolesWorld] : []), evidenceWorld])],
        bindingWorlds: [...new Set([...(program?.bindingWorlds ?? stage.bindingWorlds), evidenceBinding])],
      } },
    },
  };
}

function archivedCircuit(stage, id) {
  // Keep the outgoing order and give a scoped address to every local reference.
  // Historical inputs already have a scoped address and retain that identity.
  const earlier = new Set(stage.initial.filter(wire => contextTypes.has(wire.type)).map(wire => wire.id));
  const scopedId = address => earlier.has(address) ? address : id + '.' + address;
  const writes = stage.waves.flatMap(wave => wave.firings.flatMap(({ patch }) => [...patch.add, ...patch.rewrite]));
  const sessionMemory = stage.sessionMemory ?? [];
  const sources = new Map([...stage.initial, ...writes, ...stage.wires, ...sessionMemory].map(wire => [wire.id, wire]));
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
      return { id, name, status, wires: outgoing.map(read), outputs: outputs.map(read),
        ...(stage.sessionMemory && { sessionMemory: sessionMemory.map(wire => read(scopedId(wire.id))) }) };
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
export function createDialogueSemantics({ stageStrategies = {}, extendedRoles = true, knowledgeStore, historyStore } = {}) {
  let ownedStore;
  let closed = false;
  const store = knowledgeStore === undefined ? {
    get graphAvailable() {
      if (ownedStore === undefined) {
        ownedStore = existsSync(browserPack) ? openKnowledgeStore({ path: browserPack }) : null;
      }
      return Boolean(ownedStore?.graphAvailable);
    },
    resolve(...args) { return ownedStore.resolve(...args); },
    neighbors(...args) { return ownedStore.neighbors(...args); },
  } : knowledgeStore;
  const compiled = ['source_analysis', semanticStage]
    .map(name => compileWireProgram(store, name, { stageStrategies: dialogueStageStrategies(stageStrategies, extendedRoles) }));
  const [sourceProgram, semanticProgram] = compiled;
  const readSession = historyStore && sessionEvidenceReader(historyStore, semanticProgram.validator, stages);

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
    let round = historyStore ? historyStore.nextTurn(key) : 1;

    function interpretedMessage({ text, parse, speaker, position, earlier, focus, relationConstraints = [], retrieve = false }) {
      const { wires } = buildSemanticTurnInput(sourceProgram.validator, round, text, parse);
      const id = prefix + '.m' + position;
      const current = makeWire('dialogue.current', 'dialogue.current', {
        position, speaker, context: 'turn.context', prior_round: speaker === 'user' ? round - 1 : round,
      }, { context: 'ref' });
      const context = structuredClone(earlier.flatMap(record => record.context));
      const source = execute(sourceProgram, wires, id + '.source_analysis');
      const interpret = evidence => execute(semanticProgram, [...source.wires, ...evidence, current, ...context, ...relationConstraints], id + '.syntax_to_semantics');
      let semantics = interpret(focus);
      let sessionMemory = [];
      if (retrieve) {
        const { carried, trace } = readSession(semantics.wires, key, round);
        sessionMemory = trace;
        if (carried.length) semantics = interpret(carried);
        semantics.sessionMemory = trace;
      }
      const stages = [source, semantics];
      return { source, semantics, stages, context, ...(retrieve && { sessionMemory }),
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
      turn({ text, parse, assistant = null, focus, history = 'all', relationConstraints = [] }) {
        if (closed) throw new Error('Dialogue semantics is closed');
        if (typeof text !== 'string' || !parse || typeof parse !== 'object') {
          throw new TypeError('User turn requires text and a saved reading');
        }
        if (!historyModes.has(history)) throw new TypeError('Unknown history mode ' + history);
        if (focus !== undefined && (!Array.isArray(focus) || focus.some(wire => !focusTypes.has(wire?.type)))) {
          throw new TypeError('External focus requires session context wires');
        }
        if (!Array.isArray(relationConstraints) || relationConstraints.some(wire => wire?.type !== 'relation.constraint'
            || Number(Boolean(wire.attrs?.site)) + Number(Boolean(wire.attrs?.property)) !== 1
            || !(wire.attrs?.require || wire.attrs?.forbid))) {
          throw new TypeError('Relation constraints require one current site or property and a required or forbidden object');
        }
        const reply = assistantInput(assistant);
        const prefixRecords = history === 'all' ? records : records.filter(record => record.speaker === history);
        const userPosition = historyStore ? (round - 1) * 2 + 1 : records.length + 1;
        const result = interpretedMessage({
          text, parse, speaker: 'user', position: userPosition, earlier: prefixRecords, focus: focus ?? [], relationConstraints,
          retrieve: Boolean(readSession && history === 'all' && focus === undefined),
        });
        // The current assistant can use the current user circuit. Commit the pair
        // only after both readings run, so a failed assistant cannot leave a half-turn.
        const position = userPosition + 1;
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

  return {
    createConversation,
    close() {
      if (closed) return;
      closed = true;
      ownedStore?.close();
    },
  };
}
