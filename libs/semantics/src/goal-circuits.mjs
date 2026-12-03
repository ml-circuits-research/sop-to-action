import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop, readVal } from '../../kernel/src/sop.mjs';

const world = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const ownership = parseSop(readFileSync(world('stages/semantic-outcome/ownership'), 'utf8'));
const schema = new SchemaValidator([
  new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url),
  ...['goal-membership', 'native-event-frames', 'native-event-role-preferences', 'native-record-evidence', 'command-roles', 'participant-options', 'native-relation-evidence', 'conversation-roles', 'information-demands', 'response-constraints']
    .map(name => world('schema/semantic/' + name)),
]);
if (!schema.validate(ownership, { strictUnknownTypes: true }).ok) throw new Error('Invalid goal membership policy');
const inverseOwnership = ownership.map(rule => {
  const owner = attrFirst(rule, 'owner');
  const member = attrFirst(rule, 'member');
  const field = attrFirst(rule, 'field');
  if (rule.type !== 'sem.goal_membership' || !schema.types.has(owner) || !schema.declaresRefSlot(member, field)) {
    throw new Error('Undeclared goal membership in ' + rule.id);
  }
  return [owner, member, field];
});

function ownedChildren(circuit) {
  const children = new Map();
  for (const [ownerType, childType, field] of inverseOwnership) {
    for (const child of circuit.byType(childType)) {
      const tokens = child.attrs[field];
      if (tokens?.length !== 1) continue;
      const { kind, v } = readVal(tokens[0]);
      if (kind !== 'ref') continue;
      const owner = circuit.get(v);
      if (owner?.type !== ownerType) continue;
      if (!children.has(owner.id)) children.set(owner.id, []);
      children.get(owner.id).push(child);
    }
  }
  return children;
}

export function semanticGoalCircuits(circuit) {
  const children = ownedChildren(circuit);
  return circuit.byType('sem.request_goal').map(goal => {
    const reachable = [goal];
    const seen = new Set([goal.id]);
    const include = wire => {
      if (seen.has(wire.id)) return;
      seen.add(wire.id);
      reachable.push(wire);
    };
    for (let i = 0; i < reachable.length; i++) {
      const wire = reachable[i];
      for (const [key, tokens] of Object.entries(wire.attrs)) {
        for (const token of tokens) {
          const { kind, v: id } = readVal(token);
          if (kind !== 'ref' || seen.has(id)) continue;
          const target = circuit.get(id);
          if (!target) {
            throw new TypeError(`Goal @${goal.id} has dangling reference ${token} in @${wire.id}.${key}`);
          }
          include(target);
        }
      }
      for (const child of children.get(wire.id) ?? []) include(child);
    }
    return new Circuit(reachable);
  });
}
