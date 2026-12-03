import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { ConversationTurnConflict } from '../../memory/src/history.mjs';
import { projectNativeRelationEvidence } from './native-relation-evidence.mjs';
import { nativeRelationHints } from './native-relation-hints.mjs';
import { projectNativeEventFrames } from './native-event-frames.mjs';
import { projectNativeEventRolePreferences } from './native-event-role-preferences.mjs';
import { projectNativeRecordEvidence } from './native-record-evidence.mjs';
import { semanticGoalCircuits } from './goal-circuits.mjs';
import { nativeSemanticStrategy } from './native-strategies.mjs';
import { dataArray, dataValue } from './syntax-goals.mjs';

const file = path => new URL('../../../knowledge/' + path, import.meta.url);
const [defaultWindow] = parseSop(readFileSync(file('preferences/defaults/semantic-context-window.sop'), 'utf8'));
const windowSchema = new SchemaValidator([file('schema/dialogue/semantic-context-window.sop')]);

/** Compose the installed A2 projections, preserving the complete typed circuit. */
export function projectNativeSemanticTurn(source, options = {}) {
  const descriptors = Object.getOwnPropertyDescriptors(options);
  const keys = Reflect.ownKeys(descriptors);
  if (keys.some(key => !['knowledgeStore', 'priorFrames', 'strategy', 'propertyCatalog', 'propertyShapes',
    'relationalHintMode', 'relationalHintPeers'].includes(key))) {
    throw new TypeError('Unsupported native semantic turn option');
  }
  const settings = Object.fromEntries(keys.map(key => [key, dataValue(descriptors[key])]));
  const relations = projectNativeRelationEvidence(source, settings);
  const events = projectNativeEventFrames(relations.circuit);
  const preferences = projectNativeEventRolePreferences(events.circuit);
  const records = projectNativeRecordEvidence(preferences.circuit, { knowledgeStore: settings.knowledgeStore });
  const relationHints = settings.relationalHintMode === undefined ? undefined
    : nativeRelationHints(records.circuit, settings.knowledgeStore, settings.relationalHintMode, settings.relationalHintPeers);
  return {
    ...relations,
    ...(relationHints && { relationHints }),
    circuit: records.circuit,
    goalCircuits: semanticGoalCircuits(records.circuit),
    eventFrames: events.eventFrames,
    eventRoles: events.eventRoles,
    eventPorts: events.eventPorts,
    rolePreferences: preferences.rolePreferences,
    recordDirectives: records.directives,
    recordScopes: records.scopes,
    recordRequests: records.requests,
    recordReceipts: records.receipts,
    records: records.records,
    recordEvidence: records.evidence,
  };
}

/** Run successive native readings over a caller-owned memory or SQLite history. */
export function createNativeSemanticSession({ history, sessionId, windowPolicy = defaultWindow, knowledgeStore, strategy, propertyCatalog, propertyShapes,
  relationalHintMode, relationalHintPeers }) {
  if (typeof sessionId !== 'string' || !sessionId.trim()) throw new TypeError('Expected a semantic session identity');
  const policy = nativeSemanticStrategy(strategy);
  const valid = windowSchema.validate([windowPolicy], { strictUnknownTypes: true });
  const limit = Number(attrFirst(windowPolicy, 'frames'));
  if (!valid.ok || !Number.isSafeInteger(limit)) throw new TypeError('Invalid semantic context window');
  const key = 'native-syntax.' + createHash('sha256').update(sessionId).digest('hex');

  function turn(frame) {
    const fields = Object.getOwnPropertyDescriptors(frame);
    if (Reflect.ownKeys(fields).some(key => !['syntax', 'speaker', 'position'].includes(key))) {
      throw new TypeError('Native session frames accept only syntax, speaker and position');
    }
    const position = dataValue(fields.position);
    const speaker = dataValue(fields.speaker);
    const syntax = dataArray(dataValue(fields.syntax));
    if (syntax.some(wire => !dataValue(Object.getOwnPropertyDescriptor(wire, 'type')).startsWith('syntax.'))) {
      throw new TypeError('Expected only formalizer syntax wires');
    }
    if (!['user', 'assistant'].includes(speaker)) throw new TypeError('Expected a semantic turn speaker');
    const next = history.nextTurn(key);
    if (position !== next) throw new ConversationTurnConflict(sessionId, position, next);
    const factory = new Circuit();
    const ids = new Set(syntax.map(wire => dataValue(Object.getOwnPropertyDescriptor(wire, 'id'))));
    let currentId;
    do { currentId = factory.nextId('native.current.'); } while (ids.has(currentId));
    const current = factory.makeWire(currentId, 'dialogue.current', { speaker, position });
    const frameId = number => key + '.m' + number;
    const positionsRead = [];
    function priorFrames() {
      const frames = [];
      for (let boundary = position; boundary > 1 && frames.length < limit;) {
        const saved = history.latest(key, { beforeTurn: boundary });
        if (!saved || saved.turn !== boundary - 1) throw new Error('Missing native session frame');
        const owner = saved.wires.find(wire => wire.type === 'dialogue.current');
        if (!owner || Number(attrFirst(owner, 'position')) !== saved.turn) throw new Error('Invalid native session frame owner');
        frames.push({ id: frameId(saved.turn), position: saved.turn, speaker: attrFirst(owner, 'speaker'),
          syntax: saved.wires.filter(wire => wire.type.startsWith('syntax.')) });
        boundary = saved.turn;
      }
      frames.reverse();
      positionsRead.push(...frames.map(frame => frame.position));
      return frames;
    }
    const input = [...syntax, current];
    const interpretation = projectNativeSemanticTurn(input, { priorFrames, knowledgeStore, strategy: policy.name, propertyCatalog, propertyShapes,
      relationalHintMode, relationalHintPeers });
    // Append only after interpretation and validation. The history store checks
    // the same position again under its write lock.
    history.append(key, position, input);
    return { ...interpretation, session: { frame: frameId(position), position, positionsRead,
      windowPolicy: structuredClone(windowPolicy) } };
  }
  return { turn, nextPosition: () => history.nextTurn(key) };
}
