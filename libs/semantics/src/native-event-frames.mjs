import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop, readVal } from '../../kernel/src/sop.mjs';
import { dataArray, dataValue } from './syntax-goals.mjs';

const knowledge = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const rules = loadGraphRules(knowledge('stages/native-event-frames/rules'));
const qualifierRules = loadGraphRules(knowledge('stages/native-event-frames/qualifiers'));
const catalog = parseSop(readFileSync(knowledge('stages/command-roles/catalog'), 'utf8'));
const schema = new SchemaValidator([
  new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url),
  ...['command-roles', 'interpretation-outcome', 'syntax-goals', 'participant-options', 'native-relation-evidence',
    'relation-evidence', 'conversation-roles', 'response-constraints', 'information-demands', 'goal-role-alternatives',
    'native-event-frames'].map(name => knowledge('schema/semantic/' + name)),
  knowledge('schema/data/edge'),
]);

const frameType = 'sem.native_event_frame';
const roleType = 'sem.native_event_role';
const portType = 'sem.native_event_port';
const outputTypes = new Set([frameType, roleType, portType]);
const catalogTypes = new Set(['sem.command_frame', 'sem.command_head_class', 'sem.command_role_requirement']);

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid native event input: ' + message);
}

function validate(wires, referenceWires = []) {
  const result = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(result.ok, result.violations[0]?.kind);
}

function snapshot(wire, declaration = false) {
  check(wire && typeof wire === 'object' && !Array.isArray(wire), 'expected a wire');
  const fields = Object.getOwnPropertyDescriptors(wire);
  check(Reflect.ownKeys(fields).every(key => ['id', 'type', 'attrs'].includes(key)), 'unexpected wire field');
  const id = dataValue(fields.id);
  const type = dataValue(fields.type);
  check(typeof id === 'string' && id && typeof type === 'string' && (declaration
    ? catalogTypes.has(type)
    : schema.types.has(type) && !type.startsWith('sem.command_') && !type.startsWith('ground.') && !outputTypes.has(type)),
  declaration ? 'expected a command-role catalog declaration' : 'expected a typed A2 wire');
  const raw = dataValue(fields.attrs);
  check(raw && typeof raw === 'object' && !Array.isArray(raw), 'expected wire attributes');
  const entries = Object.getOwnPropertyDescriptors(raw);
  const attrs = Object.fromEntries(Reflect.ownKeys(entries).map(key => {
    check(typeof key === 'string' && schema.declaresSlot(type, key), 'unexpected attribute on ' + type);
    const values = dataArray(dataValue(entries[key]));
    check(values.length && values.every(token => typeof token === 'string' && token), 'invalid attribute values');
    return [key, values];
  }));
  return { id, type, attrs };
}

function validateOutcome(circuit) {
  const outcomes = circuit.byType('sem.interpretation_outcome');
  check(outcomes.length === 1, 'expected one current A2 outcome');
  const [outcome] = outcomes;
  const turn = attrFirst(outcome, 'turn');
  const roots = circuit.byType('sem.request_goal');
  const listed = new Set(attrValues(outcome, 'goal'));
  const clauses = new Set(attrValues(outcome, 'clause'));
  const turns = circuit.wires.filter(wire => ['turn.input', 'turn.syntax_input'].includes(wire.type));
  check(turns.length === 1 && turns[0].id === turn, 'expected one current turn identity');
  const currentSyntax = new Set(attrValues(outcome, 'syntax'));
  const archived = new Set(circuit.byType('sem.participant_frame').flatMap(frame => attrValues(frame, 'syntax')));
  const observed = circuit.wires.filter(wire => wire.type.startsWith('syntax.') && !archived.has(wire.id));
  check(currentSyntax.size === observed.length && attrValues(outcome, 'syntax').length === observed.length
    && observed.every(wire => currentSyntax.has(wire.id))
    && clauses.size === observed.filter(wire => wire.type === 'syntax.clause').length
    && [...clauses].every(id => currentSyntax.has(id)), 'invalid current native syntax inventory');
  for (const wire of observed) {
    for (const token of Object.values(wire.attrs).flat()) {
      const value = readVal(token);
      check(value.kind !== 'ref' || currentSyntax.has(value.v), 'current syntax cites a non-current wire');
    }
  }

  check(listed.size === roots.length && attrValues(outcome, 'goal').length === roots.length
    && (attrFirst(outcome, 'status') === 'goal_hypotheses') === Boolean(roots.length)
    && (attrFirst(outcome, 'status') === 'missing_syntax') === !observed.length, 'invalid current outcome inventory');
  const anchors = new Set();
  for (const root of roots) {
    const candidate = circuit.get(attrFirst(root, 'candidate'));
    const composite = candidate.type === 'sem.coordinated_goal_candidate';
    const slot = composite ? 'coordination' : 'clause';
    const anchor = attrFirst(root, slot);
    check(listed.has(root.id) && attrFirst(root, 'turn') === turn && attrFirst(candidate, 'turn') === turn
      && (composite || candidate.type === 'sem.syntax_goal_candidate') && anchor && attrFirst(candidate, slot) === anchor
      && !attrFirst(root, composite ? 'clause' : 'coordination') && currentSyntax.has(anchor)
      && (composite || clauses.has(anchor)) && !anchors.has(anchor), 'invalid current goal anchor');
    anchors.add(anchor);
  }
  return currentSyntax;
}

/** Rebuild port-local attachments from the caller's admitted syntax scope. */
export function deriveNativeEventPortQualifiers(wires, currentSyntax) {
  const scoped = wires.filter(wire => outputTypes.has(wire.type) || currentSyntax.has(wire.id))
    .map(wire => {
      if (wire.type !== portType || !Object.hasOwn(wire.attrs, 'qualifier')) return wire;
      const attrs = { ...wire.attrs };
      delete attrs.qualifier;
      return { ...wire, attrs };
    });
  return runGraphProgram(scoped, qualifierRules, { addressScope: 'native_event_qualifiers' })
    .wires.filter(wire => wire.type === portType);
}

/** Project catalogued event hypotheses from one typed, licensed A2 circuit. */
export function projectNativeEventFrames(source, options = {}) {
  const fields = Object.getOwnPropertyDescriptors(options);
  check(Reflect.ownKeys(fields).every(key => key === 'catalog'), 'unsupported projection option');
  const input = Array.isArray(source) ? source : dataValue(source && Object.getOwnPropertyDescriptor(source, 'wires'));
  const original = dataArray(input).map(wire => snapshot(wire));
  const override = fields.catalog ? dataValue(fields.catalog) : undefined;
  const supplied = override === undefined ? catalog : override;
  const declarations = dataArray(supplied).map(wire => snapshot(wire, true));
  const seed = [...original, ...declarations];
  check(new Set(seed.map(wire => wire.id)).size === seed.length, 'duplicate evidence or catalog address');
  validate(original);
  validate(declarations);
  const currentSyntax = validateOutcome(new Circuit(original));
  const scoped = seed.filter(wire => !wire.type.startsWith('syntax.') || currentSyntax.has(wire.id));

  const { firings } = runGraphProgram(scoped, rules, { addressScope: 'native_event_frames' });
  const projected = firings.flatMap(firing => firing.produced.filter(wire => outputTypes.has(wire.type)));
  const qualified = deriveNativeEventPortQualifiers([...original, ...projected], currentSyntax);
  const qualifiedById = new Map(qualified.map(wire => [wire.id, wire]));
  const enriched = projected.map(wire => qualifiedById.get(wire.id) ?? wire);
  const used = new Set(projected.flatMap(wire =>
    ['frame', 'requirement', 'head_class'].flatMap(slot => attrValues(wire, slot))));
  for (const declaration of declarations) {
    if (used.has(declaration.id)) for (const id of attrValues(declaration, 'head_class')) used.add(id);
  }
  const active = declarations.filter(wire => used.has(wire.id));
  validate(enriched, [...original, ...active]);
  const circuit = new Circuit([...original, ...active, ...enriched]);
  check(circuit.wires.length === original.length + active.length + projected.length, 'generated address collision');
  return { circuit, eventFrames: circuit.byType(frameType), eventRoles: circuit.byType(roleType), eventPorts: circuit.byType(portType) };
}
