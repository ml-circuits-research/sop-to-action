import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, readVal } from '../../kernel/src/sop.mjs';
import { verifyReaderSpans } from './reader-span-evidence.mjs';

const rules = loadGraphRules(new URL('../../../knowledge/stages/governing-goals/rules.sop', import.meta.url));
const schema = new SchemaValidator([new URL('../../../knowledge/schema/semantic/governing-goals.sop', import.meta.url)]);
const syntaxTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const published = new Set(['sem.governing_request', 'sem.governing_dependent']);

function goalSlice(circuit, root) {
  const closure = new Map([[root.id, root]]);
  for (const wire of closure.values()) {
    for (const token of Object.values(wire.attrs).flat()) {
      const { kind, v: id } = readVal(token);
      if (kind !== 'ref' || closure.has(id)) continue;
      const target = circuit.get(id);
      if (!target) throw new TypeError('Governing goal contains a dangling evidence reference');
      closure.set(id, target);
    }
  }
  return new Circuit([...closure.values()]);
}

// This projection consumes a trusted, unprojected current reader circuit.
export function interpretGoverningSemanticGoals(semanticCircuit) {
  const wires = Array.isArray(semanticCircuit) ? semanticCircuit : semanticCircuit.wires;
  if (new Set(wires.map(wire => wire.id)).size !== wires.length || wires.some(wire =>
    published.has(wire.type) || wire.type.startsWith('ground.governing_') || wire.type === 'sem.request_goal')) {
    throw new TypeError('Governing goals require a fresh reader circuit with distinct addresses');
  }
  const circuit = new Circuit(wires);
  const unsupported = { status: 'unsupported', circuit, roots: [], goalCircuits: [] };
  if (circuit.byType('syntax.clause').length < 2) return unsupported;
  const [current, extra] = circuit.byType('dialogue.current');
  if (extra || field(current, 'speaker') !== 'user' || circuit.get(field(current, 'context'))?.type !== 'turn.context') return unsupported;
  const syntax = wires.filter(wire => syntaxTypes.has(wire.type));
  const turns = circuit.byType('turn.input');
  const spans = circuit.byType('turn.lexical_span');
  if (turns.length !== 1 || syntax.length > 160 || !verifyReaderSpans(turns[0], syntax, spans)) return unsupported;

  // Only current syntax and its exact alignment enter rule evaluation.
  const source = [...turns, current, ...syntax, ...spans,
    ...circuit.byType('turn.passage'), ...circuit.byType('sem.supplied_directive')];
  const projected = runGraphProgram(source, rules, { addressScope: 'governing_goals' }).wires
    .filter(wire => published.has(wire.type));
  if (!projected.length) return unsupported;
  if (projected.some(wire => circuit.get(wire.id))) throw new TypeError('Governing goal address collides with reader evidence');
  const checked = schema.validate(projected, { strictUnknownTypes: true, referenceWires: [...wires, ...projected] });
  if (!checked.ok) throw new TypeError('Invalid governing goal projection: ' + JSON.stringify(checked.violations[0]));
  const result = new Circuit([...wires, ...projected]);
  const roots = result.byType('sem.governing_request');
  return { status: 'goal_hypotheses', circuit: result, roots, goalCircuits: roots.map(root => goalSlice(result, root)) };
}
