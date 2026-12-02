import { fileURLToPath } from 'node:url';
import { graphRulePrimitive, loadGraphRules } from '../core/graph-rules.mjs';
import { attrFirst } from '../core/sop.mjs';
import { executeWaves } from '../core/wave-executor.mjs';

const RULES_FILE = fileURLToPath(new URL('../../knowledge/rules/intent/request-graph.sop', import.meta.url));
const OUTPUT = 'task.request';
let registry;

export function rewriteRequestGraph(circuit, { text = '' } = {}, wave = 0) {
  registry ??= new Map([['exec.request_graph', graphRulePrimitive(loadGraphRules(RULES_FILE))]]);
  const surface = String(text ?? '');
  const colon = surface.indexOf(':');
  const input = circuit.makeWire('request-surface', 'graph.surface', {
    text: surface,
    header: colon < 0 ? surface : surface.slice(0, colon),
    payload: String(colon >= 0 && Boolean(surface.slice(colon + 1).trim())),
  }, { text: 'string', header: 'string' });
  const previous = circuit.byType(OUTPUT);
  const { reads } = registry.get('exec.request_graph');
  const facts = [...circuit.activeWires().filter((wire) => wire.type !== OUTPUT && reads.has(wire.type)), input];
  const activation = circuit.makeWire('request-graph', 'exec.request_graph', {
    input: facts.map((wire) => wire.id),
  }, { input: 'ref' });
  const { wires, waves } = executeWaves([...facts, activation], registry);
  const firings = waves[0]?.firings[0]?.evidence || [];
  const provenance = new Map(firings.flatMap((firing) => firing.produced.map((wire) => [wire.id, firing.rule])));
  const next = wires.filter((wire) => wire.type === OUTPUT).map((wire) =>
    circuit.makeWire(wire.id, wire.type, {
      name: attrFirst(wire, 'name'), value: attrFirst(wire, 'value'),
      source: attrFirst(wire, 'source'), rule: provenance.get(wire.id),
    }));
  circuit.applyPatch({ retract: previous.map((wire) => wire.id), add: next },
    { viaOp: 'interpret.intent', wave });
}

export function requestGraphFeatures(circuit) {
  const features = {};
  for (const wire of circuit.byType(OUTPUT)) {
    const key = `request_${attrFirst(wire, 'name')}`;
    (features[key] ??= []).push(attrFirst(wire, 'value'));
  }
  return features;
}
