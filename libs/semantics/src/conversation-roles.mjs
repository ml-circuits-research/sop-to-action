import { readFileSync } from 'node:fs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';

const stage = new URL('../../../knowledge/stages/conversation-roles/', import.meta.url);
const catalog = parseSop(readFileSync(new URL('catalog.sop', stage), 'utf8'));
const rules = loadGraphRules(new URL('rules.sop', stage));
const schema = new SchemaValidator([new URL('../../../knowledge/schema/semantic/conversation-roles.sop', import.meta.url)]);
const checked = schema.validate(catalog, { strictUnknownTypes: true });
if (!checked.ok) throw new TypeError('Invalid conversation role catalog: ' + checked.violations[0].kind);

export const conversationRoleType = 'sem.conversation_role';
export const conversationPossessiveType = 'sem.conversation_possessive';
export const conversationPolicyTypes = new Set(catalog.map(wire => wire.type));

export function deriveConversationRoles(native, scope) {
  if (!attrFirst(scope, 'current')) return [];
  const ids = new Set(native.map(wire => wire.id));
  const syntax = native.filter(wire => wire.type.startsWith('syntax.'));
  ids.add(scope.id);
  const policies = catalog.map(wire => {
    let id = wire.id;
    while (ids.has(id)) id += '.policy';
    ids.add(id);
    return id === wire.id ? wire : { ...wire, id };
  });
  const { wires } = runGraphProgram([...syntax, scope, ...policies], rules, { addressScope: 'conversation_roles' });
  const roles = wires.filter(wire => wire.type === conversationRoleType);
  const cited = new Set(roles.flatMap(wire => [attrFirst(wire, 'entry'), attrFirst(wire, 'voice')]));
  return [
    ...policies.filter(wire => cited.has(wire.id)),
    ...roles,
    ...wires.filter(wire => wire.type === conversationPossessiveType),
  ];
}
