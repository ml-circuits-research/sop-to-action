import { Circuit } from '../../kernel/src/circuit.mjs';
import { readVal } from '../../kernel/src/sop.mjs';

const inverseOwnership = [
  ['sem.request_goal', 'sem.participant_site', 'goal'],
  ['sem.participant_site', 'sem.participant_option', 'site'],
];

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
