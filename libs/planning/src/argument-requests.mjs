import { readFileSync } from 'node:fs';
import { parseGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { admitPlanningArguments } from './argument-admission.mjs';

const read = file => readFileSync(new URL('../../../knowledge/stages/planning-arguments/' + file, import.meta.url), 'utf8');
const rules = parseGraphRules(read('request.sop'));
const installedConsumers = parseSop(read('consumers.sop'));
const schema = new SchemaValidator([new URL('../../../knowledge/schema/planning/argument-request-catalog.sop', import.meta.url)]);

export function requestPlanningArguments(semanticWires, { consumers = installedConsumers } = {}) {
  if (semanticWires.some(wire => wire.type === 'plan.read_only_argument_consumer' || wire.type.startsWith('plan.argument_'))) {
    throw new TypeError('Argument requests require an outgoing semantic circuit');
  }
  if (!Array.isArray(consumers) || consumers.some(wire => wire?.type !== 'plan.read_only_argument_consumer')
      || !schema.validate(consumers, { strictUnknownTypes: true }).ok) {
    throw new TypeError('Invalid read-only argument consumer catalog');
  }
  const initial = [...semanticWires, ...consumers];
  if (new Set(initial.map(wire => wire.id)).size !== initial.length) {
    throw new TypeError('Duplicate semantic or consumer circuit address');
  }
  if (semanticWires.some(wire => wire.id.startsWith('argument.'))
      || (consumers !== installedConsumers && consumers.some(wire => wire.id.startsWith('argument.')))) {
    throw new TypeError('The argument. address namespace is reserved for installed planning policy');
  }
  const { firings } = runGraphProgram(initial, rules, { addressScope: 'planning_argument_request' });
  const requests = firings.flatMap(firing => firing.produced);
  const referenced = new Set(requests.flatMap(request => attrValues(request, 'consumer')));
  const activeConsumers = consumers.filter(wire => referenced.has(wire.id));
  return admitPlanningArguments([...semanticWires, ...activeConsumers, ...requests]);
}
