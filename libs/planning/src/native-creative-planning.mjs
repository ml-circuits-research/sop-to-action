import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { parseSop } from '../../kernel/src/sop.mjs';
import { prepareNativeArtifactStructures } from './native-artifact-preparation.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const fromSop = path => parseSop(readFileSync(knowledge(path), 'utf8'));
const rules = loadGraphRules(knowledge('stages/native-creative-planning/rules'));
const schema = new SchemaValidator([knowledge('schema/planning/native-creative-planning')]);
const defaultCatalog = fromSop('stages/native-creative-planning/catalog');
const referenceForms = fromSop('stages/participant-options/catalog')
  .filter(wire => wire.type === 'sem.participant_reference_form');
const planType = 'plan.native_creative_plan';

function validate(wires, referenceWires = []) {
  const checked = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!checked.ok) throw new TypeError('Invalid creative planning wire: ' + checked.violations[0]?.kind);
}

/** Compose advisory paths from native artifact preparations for the A3 input. */
export function prepareNativeCreativePlans(source, { grammarCatalog = defaultCatalog, ...options } = {}) {
  validate(grammarCatalog);
  const prepared = prepareNativeArtifactStructures(source, options);
  const original = prepared.circuit.wires;
  const referenceWires = [...original, ...grammarCatalog];
  const input = new Circuit(referenceWires);
  if (input.wires.length !== referenceWires.length) throw new TypeError('Creative planning address collision');
  for (const wire of referenceForms) {
    const id = input.get(wire.id) ? input.nextId('native.creative.reference.') : wire.id;
    input.addWire({ ...wire, id });
  }
  const { firings } = runGraphProgram(input.wires, rules, { addressScope: 'native_creative_planning' });
  const plans = firings.flatMap(firing => firing.produced.filter(wire => wire.type === planType));
  if (plans.some(wire => input.get(wire.id))) throw new TypeError('Creative planning output address collision');
  validate(plans, referenceWires);
  return { ...prepared, plans, circuit: new Circuit([...referenceWires, ...plans]) };
}
