import { readFileSync } from 'node:fs';
import { parseGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { admitPlanningArguments } from './argument-admission.mjs';

const read = file => readFileSync(new URL('../../../knowledge/stages/planning-arguments/' + file, import.meta.url), 'utf8');
const rules = parseGraphRules(read('request.sop'));
const installedConsumers = parseSop(read('consumers.sop'));
const schema = new SchemaValidator([new URL('../../../knowledge/schema/planning/argument-request-catalog.sop', import.meta.url)]);

function projectPlanningArguments(semanticWires, consumers, includeGaps) {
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
  const produced = firings.flatMap(firing => firing.produced);
  const requests = produced.filter(wire => wire.type === 'plan.argument_request');
  const gaps = includeGaps ? produced.filter(wire => wire.type === 'plan.argument_gap') : [];
  const referenced = new Set([
    ...requests.flatMap(request => attrValues(request, 'consumer')),
    ...gaps.flatMap(gap => attrValues(gap, 'considered_consumer')),
  ]);
  const activeConsumers = consumers.filter(wire => referenced.has(wire.id));
  const circuit = admitPlanningArguments([...semanticWires, ...activeConsumers, ...requests]);
  const validation = schema.validate(gaps, { strictUnknownTypes: true, referenceWires: circuit.wires });
  if (!validation.ok) throw new TypeError('Invalid planning argument gap: ' + JSON.stringify(validation.violations[0]));
  for (const gap of gaps) circuit.addWire(gap);
  return circuit;
}

export function requestPlanningArguments(semanticWires, { consumers = installedConsumers } = {}) {
  return projectPlanningArguments(semanticWires, consumers, false);
}

export function explainPlanningArguments(semanticWires, { consumers = installedConsumers } = {}) {
  return projectPlanningArguments(semanticWires, consumers, true);
}
