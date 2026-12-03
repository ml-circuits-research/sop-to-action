import assert from 'node:assert/strict';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues } from '../../../kernel/src/sop.mjs';
import { projectNativeEventFrames } from '../../../semantics/src/index.mjs';
import { verifyEventFrames } from '../../../semantics/eval/native-event-frames/oracle.mjs';
import { preserveSemanticGoals } from '../../src/index.mjs';
import { verifyContinuity } from '../goal-continuity/oracle.mjs';

function members(wires, slot, id) {
  return wires.filter(wire => field(wire, slot) === id).map(wire => wire.id).sort();
}

export function verifyFramedHandoff(a2, event, a3) {
  for (const wire of event.circuit.wires) assert.deepEqual(a3.circuit.get(wire.id), wire, 'A3 changed the event witness');
  for (const obligation of a3.obligations) {
    const frameIds = members(event.eventFrames, 'goal', field(obligation, 'goal'));
    const roleIds = event.eventRoles.filter(wire => frameIds.includes(field(wire, 'event'))).map(wire => wire.id).sort();
    assert.deepEqual(attrValues(obligation, 'event_frame').sort(), frameIds, 'A3 changed the frame owner');
    assert.deepEqual(attrValues(obligation, 'event_role').sort(), roleIds, 'A3 changed the role owner');
    assert.equal(field(obligation, 'disposition'), 'open');
  }
  // The existing continuity oracle covers the original A2/A3 contract.
  // Strip only the opt-in A2 records and the two new evidence-link slots.
  const baseIds = new Set(a2.circuit.wires.map(wire => wire.id));
  const eventIds = new Set(event.circuit.wires.filter(wire => !baseIds.has(wire.id)).map(wire => wire.id));
  const stripped = a3.circuit.wires.filter(wire => !eventIds.has(wire.id)).map(wire => {
    if (wire.type !== 'plan.goal_obligation') return wire;
    const { event_frame, event_role, ...attrs } = wire.attrs;
    return { ...wire, attrs };
  });
  const circuit = new Circuit(stripped);
  const report = verifyContinuity(a2.circuit.wires, {
    ...a3, circuit, obligations: circuit.byType('plan.goal_obligation'),
  });
  return report;
}

export function handoffs(a2, { eventCatalog } = {}) {
  const a2Input = structuredClone(a2.circuit.wires);
  const baseline = preserveSemanticGoals(a2.circuit);
  verifyContinuity(a2Input, baseline);
  const event = projectNativeEventFrames(a2.circuit, eventCatalog ? { catalog: eventCatalog } : undefined);
  verifyEventFrames(a2, event, eventCatalog);
  const framed = preserveSemanticGoals(event.circuit);
  verifyFramedHandoff(a2, event, framed);
  assert.deepEqual(a2.circuit.wires, a2Input, 'Opt-in chain changed the default A2 circuit');
  assert.deepEqual(framed.obligations.map(wire => field(wire, 'goal')).sort(),
    baseline.obligations.map(wire => field(wire, 'goal')).sort(), 'A2 event projection changed the A3 goal inventory');
  return { event, baseline, framed };
}
