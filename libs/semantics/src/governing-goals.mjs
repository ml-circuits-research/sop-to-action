import { validateSyntax, wordsOf } from '../../../../soplang-nlu/lib/syntax.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, formatSop, readVal } from '../../kernel/src/sop.mjs';

const rules = loadGraphRules(new URL('../../../knowledge/stages/governing-goals/rules.sop', import.meta.url));
const schema = new SchemaValidator([new URL('../../../knowledge/schema/semantic/governing-goals.sop', import.meta.url)]);
const syntaxTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const published = new Set(['sem.governing_request', 'sem.governing_dependent']);
const spanKey = (source, slot, occurrence) => JSON.stringify([source, slot, String(occurrence)]);

function verifiedReaderEvidence(circuit, syntax, spans) {
  const [turn, extra] = circuit.byType('turn.input');
  const text = field(turn, 'text');
  if (extra || typeof text !== 'string' || text.length > 16000 || syntax.length > 160 || spans.length > 512) return false;
  const bySlot = new Map(spans.map(span => [spanKey(field(span, 'source'), field(span, 'field'), field(span, 'occurrence')), span]));
  if (bySlot.size !== spans.length) return false;
  const alignment = validateSyntax(text, formatSop(syntax));
  if (!alignment.valid || alignment.placements.length !== spans.length) return false;
  const words = wordsOf(text);
  const counts = new Map();
  return alignment.placements.every(({ wire, key, first, last }) => {
    const slot = spanKey(wire, key, 0);
    const occurrence = (counts.get(slot) ?? 0) + 1;
    counts.set(slot, occurrence);
    const span = bySlot.get(spanKey(wire, key, occurrence));
    const { start } = words[first];
    const { end } = words[last];
    return span && field(span, 'turn') === turn.id && field(span, 'first') === String(first)
      && field(span, 'last') === String(last) && field(span, 'start') === String(start)
      && field(span, 'end') === String(end) && field(span, 'text') === text.slice(start, end);
  });
}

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
  const spans = circuit.byType('turn.lexical_span');
  if (!verifiedReaderEvidence(circuit, syntax, spans)) return unsupported;

  // Only current syntax and its exact alignment enter rule evaluation.
  const source = [...circuit.byType('turn.input'), current, ...syntax, ...spans,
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
