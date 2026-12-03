import { readFileSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { parseSop } from '../../../kernel/src/sop.mjs';

export const frozen = JSON.parse(readFileSync(new URL('./circuits.json', import.meta.url), 'utf8'));

export function loadCase(id, { require, forbid } = {}) {
  const row = frozen.cases.find(row => row.id === id);
  if (!row) throw new Error('Unknown fixture ' + id);
  const circuit = new Circuit(parseSop(row.circuit));
  if (require || forbid) {
    const [site] = circuit.byType('sem.reference_site');
    circuit.addWire(circuit.makeWire('fixture.constraint', 'relation.constraint', { site: site.id, require, forbid },
      { site: 'ref', require: 'string', forbid: 'string' }));
  }
  return circuit.wires;
}
