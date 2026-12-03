import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { dataArray, dataValue } from './syntax-goals.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const stage = 'stages/native-event-role-preferences/';
const defaults = parseSop(readFileSync(knowledge(stage + 'catalog'), 'utf8'));
const rules = loadGraphRules(knowledge(stage + 'rules'));
const sharedFrames = parseSop(readFileSync(knowledge('stages/command-roles/catalog'), 'utf8'))
  .filter(wire => wire.type === 'sem.command_frame');
const schema = new SchemaValidator([
  new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url),
  ...['command-roles', 'interpretation-outcome', 'syntax-goals', 'participant-options', 'native-relation-evidence',
    'relation-evidence', 'conversation-roles', 'response-constraints', 'information-demands', 'goal-role-alternatives',
    'native-event-frames', 'native-event-role-preferences'].map(name => knowledge('schema/semantic/' + name)),
  knowledge('schema/data/edge'),
]);
const declarationTypes = new Set(['sem.event_role_preference_policy', 'sem.event_role_preference_head_class']);
const outputType = 'sem.native_event_role_preference';

function demand(condition, reason) {
  if (!condition) throw new TypeError('Invalid event role preference input: ' + reason);
}

function copyWire(wire, declaration) {
  demand(wire && typeof wire === 'object' && !Array.isArray(wire), 'expected a wire');
  const fields = Object.getOwnPropertyDescriptors(wire);
  demand(Reflect.ownKeys(fields).every(key => ['id', 'type', 'attrs'].includes(key)), 'unexpected wire field');
  const id = dataValue(fields.id);
  const type = dataValue(fields.type);
  demand(typeof id === 'string' && !!id && typeof type === 'string', 'invalid wire identity');
  demand(declaration ? declarationTypes.has(type) : schema.types.has(type)
    && !declarationTypes.has(type) && type !== outputType && !type.startsWith('ground.'), 'unexpected wire type');
  const raw = dataValue(fields.attrs);
  demand(raw && typeof raw === 'object' && !Array.isArray(raw), 'expected attributes');
  const attrs = Object.fromEntries(Reflect.ownKeys(raw).map(slot => {
    demand(typeof slot === 'string' && slot !== 'text' && schema.declaresSlot(type, slot), 'unexpected attribute');
    const values = dataArray(dataValue(Object.getOwnPropertyDescriptor(raw, slot)));
    demand(values.length && values.every(value => typeof value === 'string' && value), 'invalid attribute tokens');
    return [slot, values];
  }));
  return { id, type, attrs };
}

function validate(wires, referenceWires = []) {
  const result = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  demand(result.ok, result.violations[0]?.kind);
}

/** Execute the same SOP premises when projecting or checking an advisory comparison. */
export function deriveNativeEventRolePreferences(wires) {
  const frameIds = new Set(wires.filter(wire => wire.type === 'sem.command_frame').map(wire => wire.id));
  const seed = wires.filter(wire => wire.type !== outputType && !wire.type.startsWith('ground.')
    && (wire.type !== 'sem.event_role_preference_policy' || frameIds.has(attrFirst(wire, 'frame'))));
  const { firings } = runGraphProgram(seed, rules, { addressScope: 'native_event_role_preferences' });
  return firings.flatMap(firing => firing.produced.filter(wire => wire.type === outputType));
}

/** Add advisory pairwise comparisons to a typed native event circuit. */
export function projectNativeEventRolePreferences(source, options = {}) {
  const fields = Object.getOwnPropertyDescriptors(options);
  demand(Reflect.ownKeys(fields).every(key => key === 'policy'), 'unknown projection option');
  const supplied = fields.policy ? dataValue(fields.policy) : undefined;
  const policy = dataArray(supplied === undefined ? defaults : supplied).map(wire => copyWire(wire, true));
  const input = Array.isArray(source) ? source : dataValue(source && Object.getOwnPropertyDescriptor(source, 'wires'));
  const original = dataArray(input).map(wire => copyWire(wire, false));
  const seed = [...original, ...policy];
  demand(new Set(seed.map(wire => wire.id)).size === seed.length, 'duplicate wire address');
  validate(original);
  const frameIds = new Set(original.filter(wire => wire.type === 'sem.command_frame').map(wire => wire.id));
  validate(policy, [...original, ...sharedFrames.filter(wire => !frameIds.has(wire.id))]);
  const outcomes = original.filter(wire => wire.type === 'sem.interpretation_outcome');
  demand(outcomes.length === 1, 'expected one A2 outcome');
  const preferences = deriveNativeEventRolePreferences(seed);
  const used = new Set(preferences.flatMap(wire => ['policy', 'head_class'].map(slot => attrFirst(wire, slot))));
  const evidence = [...original, ...policy.filter(wire => used.has(wire.id))];
  validate(preferences, evidence);
  const all = [...evidence, ...preferences];
  demand(new Set(all.map(wire => wire.id)).size === all.length, 'generated address collision');
  return { rolePreferences: preferences, circuit: new Circuit(all) };
}
