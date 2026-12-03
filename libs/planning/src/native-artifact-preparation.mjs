import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { parseSop } from '../../kernel/src/sop.mjs';
import { instantiateNativeMethods } from './native-methods.mjs';
import { refinePlanningGoals } from './native-refinement.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const rules = loadGraphRules(knowledge('stages/native-artifact-preparation/rules'));
const schema = new SchemaValidator([knowledge('schema/planning/native-artifact-preparation')]);
const preparationType = 'plan.native_artifact_preparation';
const referenceForms = parseSop(readFileSync(knowledge('stages/participant-options/catalog'), 'utf8'))
  .filter(wire => wire.type === 'sem.participant_reference_form');

/** Expose advisory artifact structure while preserving the ordinary A4 handoff. */
export function prepareNativeArtifactStructures(source, options) {
  const refinement = refinePlanningGoals(source);
  const methods = instantiateNativeMethods(source, options);
  const seed = new Map(refinement.circuit.wires.map(wire => [wire.id, wire]));
  for (const wire of methods.circuit.wires) {
    const existing = seed.get(wire.id);
    if (existing && !isDeepStrictEqual(existing, wire)) throw new TypeError('Conflicting native preparation input address');
    seed.set(wire.id, wire);
  }
  const original = [...seed.values()];
  const factory = new Circuit(original);
  for (const wire of referenceForms) {
    const id = factory.get(wire.id) ? factory.nextId('native.preparation.reference.') : wire.id;
    factory.addWire({ ...wire, id });
  }
  const { firings } = runGraphProgram(factory.wires, rules, { addressScope: 'native_artifact_preparation' });
  const preparations = firings.flatMap(firing => firing.produced.filter(wire => wire.type === preparationType));
  const checked = schema.validate(preparations, { strictUnknownTypes: true, referenceWires: original });
  if (!checked.ok) throw new TypeError('Invalid native artifact preparation: ' + checked.violations[0]?.kind);
  if (preparations.some(wire => seed.has(wire.id))) throw new TypeError('Native preparation address collision');
  return { preparations, refinement, circuit: new Circuit([...original, ...preparations]) };
}
