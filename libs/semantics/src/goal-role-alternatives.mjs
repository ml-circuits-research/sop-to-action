import { readFileSync } from 'node:fs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { parseSop } from '../../kernel/src/sop.mjs';

const stage = new URL('../../../knowledge/stages/goal-role-alternatives/', import.meta.url);
const catalog = parseSop(readFileSync(new URL('catalog.sop', stage), 'utf8'));
const rules = loadGraphRules(new URL('rules.sop', stage));
const inputs = new Set([
  'syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination',
  'sem.request_goal', 'sem.information_demand',
]);
export const goalRoleAlternativeType = 'sem.goal_role_alternative';

export function deriveGoalRoleAlternatives(wires) {
  if (!wires.some(({ type }) => type === 'sem.request_goal')) return [];
  const evidence = wires.filter(({ type }) => inputs.has(type));
  const ids = new Set(evidence.map(({ id }) => id));
  const policies = catalog.map(wire => {
    let id = wire.id;
    while (ids.has(id)) id += '.policy';
    ids.add(id);
    return id === wire.id ? wire : { ...wire, id };
  });
  return runGraphProgram([...evidence, ...policies], rules, { addressScope: 'goal_role_alternatives' })
    .wires.filter(({ type }) => type === goalRoleAlternativeType);
}
