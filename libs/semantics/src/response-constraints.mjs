import { readFileSync } from 'node:fs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { parseSop } from '../../kernel/src/sop.mjs';

const directory = new URL('../../../knowledge/stages/response-constraints/', import.meta.url);
const catalog = parseSop(readFileSync(new URL('catalog.sop', directory), 'utf8'));
const rules = ['rules.sop', 'bounds.sop'].flatMap(name => loadGraphRules(new URL(name, directory)));

export const responseConstraintType = 'sem.response_constraint_candidate';
export const ownedResponseConstraintType = 'sem.owned_response_constraint_candidate';
const inputTypes = new Set([
  'syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination',
  'sem.request_goal', 'sem.syntax_goal_group', 'sem.coordinated_goal_candidate',
]);

export function deriveResponseConstraints(wires) {
  if (!wires.some(wire => wire.type === 'sem.request_goal')) return [];
  const evidence = wires.filter(wire => inputTypes.has(wire.type));
  const ids = new Set(evidence.map(wire => wire.id));
  const policies = catalog.map(wire => {
    let id = wire.id;
    while (ids.has(id)) id += '.policy';
    ids.add(id);
    return id === wire.id ? wire : { ...wire, id };
  });
  return runGraphProgram([...evidence, ...policies], rules, { addressScope: 'response_constraints' })
    .wires.filter(wire => wire.type === responseConstraintType || wire.type === ownedResponseConstraintType);
}
