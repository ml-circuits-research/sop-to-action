import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { parseGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';

const rulesFile = new URL('../../../knowledge/stages/command-candidate/rules.sop', import.meta.url);
const rules = parseGraphRules(readFileSync(rulesFile, 'utf8'));
const schema = new SchemaValidator([new URL('../../../knowledge/schema/semantic/command-candidate.sop', import.meta.url)]);
const internal = new Set(['sem.command_root', 'sem.command_annotation_scope']);
const published = new Set(['sem.command_candidate', 'sem.command_port', 'sem.command_attachment']);

function validate(wires, referenceWires) {
  const checked = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!checked.ok) throw new TypeError('Invalid command candidate circuit: ' + JSON.stringify(checked.violations[0]));
}

// Takes a trusted, single-turn syntax circuit with its original lexical spans.
export function projectCommandCandidates(input) {
  if (input.some(wire => published.has(wire.type) || internal.has(wire.type))) throw new TypeError('Command projections are derived by this entry');
  validate(input.filter(wire => wire.type === 'sem.command_annotation'), input);
  const { wires } = runGraphProgram(input, rules, { addressScope: 'command_candidate' });
  validate(wires.filter(wire => published.has(wire.type)), wires);
  return new Circuit(wires.filter(wire => !internal.has(wire.type)));
}
