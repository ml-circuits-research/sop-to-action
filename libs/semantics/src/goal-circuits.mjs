import { Circuit } from '../../kernel/src/circuit.mjs';
import { readVal } from '../../kernel/src/sop.mjs';

export function semanticGoalCircuits(circuit) {
  return circuit.byType('sem.request_goal').map(goal => {
    const reachable = [goal];
    const seen = new Set([goal.id]);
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
          seen.add(id);
          reachable.push(target);
        }
      }
    }
    return new Circuit(reachable);
  });
}
