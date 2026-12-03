import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { parseGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';

const read = file => readFileSync(new URL('../../../knowledge/stages/planning-arguments/' + file, import.meta.url), 'utf8');
const policy = parseSop(read('policy.sop'));
const rules = parseGraphRules(read('rules.sop'));
const schema = new SchemaValidator([
  new URL('../../../knowledge/schema/planning/argument-admission.sop', import.meta.url),
  new URL('../../../knowledge/schema/planning/argument-request-catalog.sop', import.meta.url),
]);

function validate(wires, referenceWires = wires) {
  const { ok, violations } = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!ok) throw new TypeError('Invalid planning argument circuit: ' + JSON.stringify(violations[0]));
}

validate(policy);

// The admission program consumes trusted semantic output plus an explicit pending
// argument request. It returns the semantic facts and the typed planning result.
export function admitPlanningArguments(input) {
  const privateWire = input.find(wire => wire.type.startsWith('plan.argument_') && wire.type !== 'plan.argument_request');
  if (privateWire) throw new TypeError('A planning argument input cannot supply ' + privateWire.type);
  const facts = [...input, ...policy];
  if (new Set(facts.map(wire => wire.id)).size !== facts.length) {
    throw new TypeError('Duplicate planning argument circuit address');
  }
  const requests = input.filter(wire => wire.type === 'plan.argument_request');
  validate(requests, input);
  validate(input.filter(wire => wire.type === 'plan.read_only_argument_consumer'));
  const byId = new Map(input.map(wire => [wire.id, wire]));
  for (const request of requests) {
    const demand = byId.get(attrFirst(request, 'demand'));
    const consumers = attrValues(request, 'consumer');
    if (!demand && !consumers.length) continue;
    const predicate = attrFirst(request, 'predicate');
    const use = attrFirst(request, 'use');
    const role = byId.get(attrFirst(request, 'role'));
    if (!demand || !consumers.length || new Set(consumers).size !== consumers.length
        || attrFirst(demand, 'role') !== role.id
        || attrFirst(demand, 'scope') !== attrFirst(role, 'scope')
        || attrFirst(demand, 'predicate') !== predicate
        || consumers.some(id => {
          const consumer = byId.get(id);
          const restriction = attrFirst(consumer, 'predicate');
          return attrFirst(consumer, 'use') !== use || (restriction !== undefined && restriction !== predicate);
        })) {
      throw new TypeError('Invalid demand or consumer provenance on argument request ' + request.id);
    }
  }
  const { wires } = runGraphProgram(facts, rules, { addressScope: 'planning_argument_admission' });
  const admissions = wires.filter(wire => wire.type === 'plan.argument_admission');
  validate(admissions, wires);
  const addressedRequests = new Set(admissions.map(wire => attrFirst(wire, 'request')));
  if (admissions.length !== requests.length || addressedRequests.size !== requests.length) {
    throw new Error('Expected one disposition per planning argument request');
  }
  return new Circuit([...input, ...admissions]);
}
