import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop, readVal, writeVal } from '../../kernel/src/sop.mjs';
import { semanticGoalCircuits } from './goal-circuits.mjs';
import { dataArray, dataValue, interpretSyntaxSemanticGoals } from './syntax-goals.mjs';

const directory = new URL('../../../knowledge/stages/participant-options/', import.meta.url);
const catalog = parseSop(readFileSync(new URL('catalog.sop', directory), 'utf8'));
const relation = new URL('../native-relation-evidence/', directory);
const propertyRules = ['scope.sop', 'participant.sop'].flatMap(name => loadGraphRules(new URL(name, relation)));
const propertyPolicy = parseSop(readFileSync(new URL('participant-policy.sop', relation), 'utf8'));
const propertyKnowledge = [...propertyPolicy, ...['catalog.sop', '../relation-evidence/lexicon.sop']
  .flatMap(name => parseSop(readFileSync(new URL(name, relation), 'utf8')))];
const rules = loadGraphRules(new URL('rules.sop', directory));
const schema = new SchemaValidator([
  new URL('../../../knowledge/schema/semantic/participant-options.sop', import.meta.url),
  new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url),
]);
const frameType = 'sem.participant_frame';
const siteType = 'sem.participant_site';
const optionType = 'sem.participant_option';
const preferenceType = 'sem.participant_preference';
const outputTypes = new Set([siteType, optionType, preferenceType]);
const projectionTypes = new Set([frameType, ...outputTypes]);
const policyTypes = new Set(catalog.map(({ type }) => type));
const evidenceTypes = new Set([...projectionTypes, ...policyTypes]);
const frameFields = ['id', 'position', 'speaker', 'syntax'];
const wireFields = new Set(['id', 'type', 'attrs']);
const own = (record, key) => dataValue(record && Object.getOwnPropertyDescriptor(record, key));

function admitEvidence(wire, type) {
  const fields = Object.getOwnPropertyDescriptors(wire);
  if (Reflect.ownKeys(fields).some(key => !wireFields.has(key))) {
    throw new TypeError('Unsupported participant evidence wire field');
  }
  const raw = fields.attrs ? dataValue(fields.attrs) : {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('Invalid participant evidence attributes');
  const attrs = {};
  for (const key of Reflect.ownKeys(raw)) {
    if (typeof key !== 'string' || !schema.declaresSlot(type, key)) {
      throw new TypeError('Unknown participant evidence attribute');
    }
    const values = dataArray(own(raw, key));
    if (!values.length || values.some(value => typeof value !== 'string' || !value)) {
      throw new TypeError('Invalid participant evidence values');
    }
    attrs[key] = values;
  }
  const id = own(wire, 'id');
  if (typeof id !== 'string' || !id) throw new TypeError('Invalid participant evidence address');
  return { id, type, attrs };
}

function validate(wires, referenceWires = []) {
  const checked = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!checked.ok) throw new TypeError('Invalid participant evidence: ' + checked.violations[0].kind);
}

validate([...catalog, ...propertyPolicy]);

function projectHistory(priorFrames, current, original) {
  const limit = Number(attrFirst(current, 'position'));
  const ids = new Set();
  const positions = new Set();
  const frames = dataArray(priorFrames).map(record => {
    if (!record || typeof record !== 'object' || Reflect.ownKeys(record).length !== frameFields.length) {
      throw new TypeError('Prior syntax frame requires a unique ID, earlier position, speaker and native syntax');
    }
    const [id, position, speaker, wires] = frameFields.map(key => own(record, key));
    if (typeof id !== 'string' || !id.trim() || ids.has(id)
        || !Number.isSafeInteger(limit) || !Number.isSafeInteger(position) || position < 1 || position >= limit
        || positions.has(position) || !['user', 'assistant'].includes(speaker)) {
      throw new TypeError('Prior syntax frame requires a unique ID, earlier position, speaker and native syntax');
    }
    const syntax = dataArray(wires).map(wire => {
      const type = own(wire, 'type');
      if (typeof type !== 'string' || !type.startsWith('syntax.')) {
        throw new TypeError('Prior syntax frame must contain distinct native wires');
      }
      return admitEvidence(wire, type);
    });
    if (new Set(syntax.map(wire => wire.id)).size !== syntax.length) {
      throw new TypeError('Prior syntax frame must contain distinct native wires');
    }
    validate(syntax);
    ids.add(id);
    positions.add(position);
    return { id, position, speaker, syntax };
  });
  const factory = new Circuit();
  const used = new Set(original.map(({ id }) => id));
  return frames.sort((a, b) => a.position - b.position).flatMap(frame => {
    const stem = 'participant.frame.' + frame.position;
    let prefix = stem;
    for (let index = 1; used.has(prefix) || frame.syntax.some(({ id }) => used.has(prefix + '.native.' + id)); index++) {
      prefix = stem + '.' + index;
    }
    const scoped = id => prefix + '.native.' + id;
    const syntax = frame.syntax.map(wire => ({
      id: scoped(wire.id), type: wire.type,
      attrs: Object.fromEntries(Object.entries(wire.attrs).map(([field, values]) => [field, values.map(raw => {
        const { kind, v } = readVal(raw);
        return kind === 'ref' ? writeVal(scoped(v), 'ref') : raw;
      })])),
    }));
    used.add(prefix);
    for (const { id } of syntax) used.add(id);
    return [factory.makeWire(prefix, frameType, {
      key: frame.id, position: frame.position, speaker: frame.speaker, syntax: syntax.map(({ id }) => id),
    }, { key: 'string', syntax: 'ref' }), ...syntax];
  });
}

/** Derive possible earlier mentions from independently supplied native frames. */
export function projectParticipantOptions(source, { priorFrames = [], propertyOwners = false, linkedLocalContexts = true } = {}) {
  const wrapped = source && Object.getOwnPropertyDescriptor(source, 'circuit');
  const circuit = wrapped ? dataValue(wrapped) : source;
  const input = dataArray(Array.isArray(circuit) ? circuit : own(circuit, 'wires'));
  const entries = input.map(wire => {
    const type = own(wire, 'type');
    const id = own(wire, 'id');
    if (typeof type !== 'string' || typeof id !== 'string' || !id) {
      throw new TypeError('Invalid participant wire address or type');
    }
    if (type.startsWith('ground.participant_')) {
      throw new TypeError('Participant policies and ground evidence are library-owned');
    }
    return evidenceTypes.has(type) ? admitEvidence(wire, type) : { id, type, wire };
  });
  if (new Set(entries.map(({ id }) => id)).size !== entries.length) {
    throw new TypeError('Participant interpretation requires distinct native addresses');
  }
  const archived = new Set(entries.filter(({ type }) => type === frameType)
    .flatMap(frame => attrValues(frame, 'syntax')));
  const existing = [];
  const originalInput = [];
  for (const entry of entries) {
    if (evidenceTypes.has(entry.type)) existing.push(entry);
    else if (archived.has(entry.id) && entry.type.startsWith('syntax.')) existing.push(admitEvidence(entry.wire, entry.type));
    else originalInput.push(entry.wire);
  }
  const base = interpretSyntaxSemanticGoals(originalInput);
  const original = base.circuit.wires;
  const [current] = base.circuit.byType('dialogue.current');
  const participantKnowledge = linkedLocalContexts ? catalog : catalog.filter(wire =>
    !attrFirst(wire, 'link') && attrFirst(wire, 'basis') !== 'evidence_linked_local_context');
  const available = propertyOwners ? [...participantKnowledge, ...propertyKnowledge] : participantKnowledge;
  const executable = propertyOwners ? [...rules, ...propertyRules] : rules;
  const run = history => runGraphProgram([...original, ...history, ...available], executable, { addressScope: 'participant_options' })
    .wires.filter(({ type }) => outputTypes.has(type));
  const sites = base.roots.length && attrFirst(current, 'speaker') === 'user' ? run([]) : [];
  const frames = typeof priorFrames === 'function' ? (sites.length ? priorFrames() : []) : priorFrames;
  const history = projectHistory(frames, current, [...original, ...available]);
  const outputs = sites.length && history.length ? run(history) : sites;
  const usedFrames = new Set(outputs.filter(({ type }) => type === optionType).map(wire => attrFirst(wire, 'frame')));
  const retainedIds = new Set(history.filter(({ id }) => usedFrames.has(id))
    .flatMap(wire => [wire.id, ...attrValues(wire, 'syntax')]));
  const retained = history.filter(({ id }) => retainedIds.has(id));
  const usedPolicies = new Set(outputs.flatMap(wire =>
    ['policy', 'slot_policy', 'context_policy', 'reference_form'].flatMap(slot => attrValues(wire, slot))));
  const evidence = [...retained, ...available.filter(({ id }) => usedPolicies.has(id)), ...outputs];
  if (existing.length && !isDeepStrictEqual(existing, evidence)) {
    throw new TypeError('Invalid or conflicting participant option replay');
  }
  if (new Set([...original, ...evidence].map(({ id }) => id)).size !== original.length + evidence.length) {
    throw new TypeError('Participant evidence address collides with existing evidence');
  }
  validate(evidence, original);
  const enriched = new Circuit([...original, ...evidence]);
  const preferences = outputs.filter(({ type }) => type === preferenceType);
  const positions = new Map(preferences.map(wire => [attrFirst(wire, 'option'), Number(attrFirst(wire, 'position', '0'))]));
  const options = outputs.filter(({ type }) => type === optionType);
  options.sort((left, right) => positions.get(right.id) - positions.get(left.id));
  return {
    ...base,
    circuit: enriched,
    goalCircuits: semanticGoalCircuits(enriched),
    participantSites: outputs.filter(({ type }) => type === siteType),
    participantOptions: options,
    participantPreferences: preferences,
  };
}
