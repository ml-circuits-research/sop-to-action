import { readFileSync } from 'node:fs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';

const stage = new URL('../../../knowledge/stages/information-demands/', import.meta.url);
const catalog = parseSop(readFileSync(new URL('catalog.sop', stage), 'utf8'));
const rules = loadGraphRules(new URL('rules.sop', stage));
const schema = new SchemaValidator([new URL('../../../knowledge/schema/semantic/information-demands.sop', import.meta.url)]);
const checked = schema.validate(catalog, { strictUnknownTypes: true });
if (!checked.ok) throw new TypeError('Invalid information demand catalog: ' + checked.violations[0].kind);

export const informationDemandType = 'sem.information_demand';
export const informationFormType = 'lex.information_form';
const syntaxTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const goalTypes = new Set(['sem.request_goal', 'sem.syntax_goal_candidate']);

export function deriveInformationDemands(original, projected) {
  if (!projected.some(({ type }) => type === 'sem.request_goal')) return [];
  const evidence = [
    ...original.filter(({ type }) => syntaxTypes.has(type)),
    ...projected.filter(({ type }) => goalTypes.has(type)),
  ];
  const ids = new Set([...original, ...evidence].map(({ id }) => id));
  const policies = catalog.map(wire => {
    let id = wire.id;
    while (ids.has(id)) id += '.policy';
    ids.add(id);
    return id === wire.id ? wire : { ...wire, id };
  });
  const derived = runGraphProgram([...evidence, ...policies], rules, { addressScope: 'information_demands' });
  const demands = derived.wires.filter(({ type }) => type === informationDemandType);
  const used = new Set(demands.map(wire => attrFirst(wire, 'lexeme')));
  return [...policies.filter(({ id }) => used.has(id)), ...demands];
}
