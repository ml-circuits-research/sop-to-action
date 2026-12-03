import { readFileSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop, readVal } from '../../../kernel/src/sop.mjs';
import { interpolateCnl } from '../../src/composition.mjs';
import { realizeNativeObservations } from '../../src/native-observations.mjs';

const knowledge = name => new URL('../../../../knowledge/' + name + '.sop', import.meta.url);
const schema = new SchemaValidator([knowledge('schema/realization/response-modes')]);
const catalog = parseSop(readFileSync(knowledge('stages/response-modes/catalog'), 'utf8'));
const requestType = 'cnl.response_request';
const routeType = 'cnl.response_route';
const gateType = 'cnl.response_native_gate';
const modeType = 'cnl.response_mode';
const templateType = 'cnl.response_template';
const inputWitnessTypes = new Set(['cnl.response_verification_source', 'cnl.response_analogy_premise']);
const policyTypes = new Set([routeType, gateType, modeType, templateType, ...inputWitnessTypes]);

function check(condition, detail) {
  if (!condition) throw new Error('Invalid response-mode experiment: ' + detail);
}

function validate(wires, referenceWires) {
  const { ok, violations } = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(ok, JSON.stringify(violations[0]));
}

/** One experimental response scope, with optional A6 input admitted by native A7. */
export function projectResponseMode(request, mode, { observations, labelStore, policy = catalog } = {}) {
  check(new Set(policy.map(wire => wire.id)).size === policy.length, 'duplicate policy address');
  check(policy.every(wire => policyTypes.has(wire.type)), 'unexpected policy wire type');
  validate(policy);
  const declarations = new Circuit(policy);
  const routes = declarations.byType(routeType);
  check(schema.declaresSlot(request.type, 'request') && request.type !== requestType,
    'expected a concrete response request');
  validate([request], declarations.wires.filter(wire => inputWitnessTypes.has(wire.type)));
  const selectedMode = declarations.get(mode);
  check(selectedMode?.type === modeType, 'unknown response mode');
  const gates = declarations.byType(gateType);
  check(gates.length === 1, 'expected one native gate');
  const [gate] = gates;
  const native = observations && realizeNativeObservations(observations, { knowledgeStore: labelStore });
  if (native && (field(gate, 'input_type') !== request.type
    || !attrValues(gate, 'status').includes(field(native.reply, 'status')))) {
    return { text: native.text, native, circuit: native.circuit };
  }

  const matches = routes.filter(route => field(route, 'mode') === mode
    && field(route, 'input_type') === request.type && field(route, 'status') === field(request, 'status'));
  check(matches.length === 1, 'expected one matching route');
  const [route] = matches;
  const template = declarations.get(field(route, 'template'));
  const witnesses = new Map();
  const text = interpolateCnl(template, key => {
    const binding = field(template, 'bind.' + key);
    if (!binding) return attrValues(request, key);
    const [reference, slot, ...extra] = binding.split('.');
    check(slot && !extra.length && schema.declaresRefSlot(request.type, reference), 'invalid template binding');
    const source = declarations.get(field(request, reference));
    check(inputWitnessTypes.has(source?.type), 'missing template binding source');
    witnesses.set(source.id, source);
    return attrValues(source, slot);
  });
  const original = native?.circuit.wires ?? [];
  const requestReferences = Object.values(request.attrs).flat().map(readVal)
    .filter(token => token.kind === 'ref').map(token => declarations.get(token.v));
  const retained = [request, selectedMode, route, template, ...new Set(requestReferences), ...(native ? [gate] : [])];
  const factory = new Circuit([...original, ...retained]);
  check(factory.wires.length === original.length + retained.length, 'duplicate evidence address');
  const segment = factory.makeWire(factory.nextId('response.mode.segment.'), 'cnl.response_segment', {
    source: request.id, route: route.id, template: template.id, epistemic: field(template, 'epistemic'), text,
    native_reply: native?.reply.id, native_gate: native ? gate.id : undefined, witness: [...witnesses.keys()],
  }, { source: 'ref', route: 'ref', template: 'ref', text: 'string', native_reply: 'ref', native_gate: 'ref', witness: 'ref' });
  validate([segment], [...original, ...retained]);
  factory.addWire(segment);
  return { text: native ? native.text + '\n' + text : text, native, segment, circuit: factory };
}
