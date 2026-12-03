import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';

const stageFile = name => new URL('../../../knowledge/stages/command-roles/' + name + '.sop', import.meta.url);
const schemaFile = name => new URL('../../../knowledge/schema/semantic/' + name + '.sop', import.meta.url);

const defaultCatalog = parseSop(readFileSync(stageFile('catalog'), 'utf8'));
const contextPolicy = parseSop(readFileSync(stageFile('context-policy'), 'utf8'));
const groupingOptions = new Map(parseSop(readFileSync(stageFile('grouping-options'), 'utf8'))
  .map(wire => [attrFirst(wire, 'mode'), wire]));
const rules = ['rules', 'context', 'goal-grouping'].flatMap(name => loadGraphRules(stageFile(name)));
const schema = new SchemaValidator(['command-candidate', 'command-roles', 'command-role-context'].map(schemaFile));
const catalogTypes = new Set([
  'sem.command_frame', 'sem.command_head_class', 'sem.command_role_requirement', 'sem.command_context_policy',
]);
const preferenceTypes = new Set(['sem.command_frame_preference']);
const candidateTypes = new Set(['sem.command_candidate', 'sem.command_port', 'sem.command_attachment', 'sem.command_annotation']);
const published = new Set([
  'sem.command_frame_candidate', 'sem.command_role_candidate', 'sem.command_role_open',
  'sem.command_preferred_frame', 'sem.command_role_context_option', 'sem.request_goal',
]);
const internal = new Set([
  'ground.command_role_head', 'ground.command_role_port', 'ground.command_role_marked_port',
  'ground.command_role_match', 'ground.command_role_later_port', 'sem.command_anaphoric_role',
  'ground.command_goal_contextual', 'sem.command_goal_grouping',
]);

function requireTypes(wires, types, source) {
  if (!Array.isArray(wires) || wires.some(wire => !types.has(wire?.type))) {
    throw new TypeError('Invalid command role ' + source + ' wire type');
  }
}

function validate(wires, referenceWires) {
  const checked = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!checked.ok) throw new TypeError('Invalid command role circuit: ' + JSON.stringify(checked.violations[0]));
}

validate([...groupingOptions.values()]);

// Consume the candidate stage's circuit and optional authored SOP declarations.
export function projectCommandRoles(commandCircuit, { catalog = defaultCatalog, preference = [], grouping = 'all' } = {}) {
  const input = Array.isArray(commandCircuit) ? commandCircuit : commandCircuit.wires;
  const preferences = Array.isArray(preference) ? preference : [preference];
  requireTypes(catalog, catalogTypes, 'catalog');
  requireTypes(preferences, preferenceTypes, 'preference');
  if (input.some(({ type }) => published.has(type) || internal.has(type) || catalogTypes.has(type)
      || preferenceTypes.has(type))) {
    throw new TypeError('Command role projections and declarations are supplied by this entry');
  }
  const declarations = catalog === defaultCatalog ? [...catalog, ...contextPolicy] : catalog;
  const groupingOption = groupingOptions.get(grouping);
  if (!groupingOption) throw new TypeError('Unknown command goal grouping: ' + grouping);
  const seed = [...input, ...declarations, ...preferences, groupingOption];
  if (new Set(seed.map(wire => wire.id)).size !== seed.length) {
    throw new TypeError('Duplicate command role circuit address');
  }
  validate(declarations);
  validate([...input.filter(wire => candidateTypes.has(wire.type)), ...preferences], seed);
  const { wires } = runGraphProgram(seed, rules, { addressScope: 'command_roles' });
  validate(wires.filter(wire => published.has(wire.type) || wire.type === 'ground.command_goal_contextual'), wires);
  return new Circuit(wires.filter(wire => !internal.has(wire.type)
    || (grouping === 'evidence_first' && wire.id === groupingOption.id)));
}
