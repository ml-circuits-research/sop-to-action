import { readFileSync } from 'node:fs';
import { formatSop, parseSop } from '../kernel/src/sop.mjs';
import { readStageCase, stageCaseDirectory, stageCaseFilename } from './markdown.mjs';

function order(wires, inventory, id) {
  if (!inventory) return wires;
  const byId = new Map(wires.map(wire => [wire.id, wire]));
  if (inventory.length !== wires.length || new Set(inventory).size !== wires.length
    || inventory.some(wireId => !byId.has(wireId))) {
    throw new Error('Invalid historical wire order for ' + id);
  }
  return inventory.map(wireId => byId.get(wireId));
}

export function loadLegacyStageCase(id, resultOrder) {
  const [stage] = id.split('/');
  const file = new URL(encodeURIComponent(stageCaseFilename(id)), stageCaseDirectory(stage));
  const fixture = readStageCase(readFileSync(file, 'utf8'));
  const [variant] = fixture.variants;
  if (fixture.id !== id || fixture.stage !== stage || !fixture.origin.startsWith('eval/stages/')
    || (fixture.resultPolicy && fixture.resultPolicy !== 'alternatives')
    || fixture.variants.length !== 1 || variant.mode !== 'pattern') {
    throw new Error('Expected a migrated historical stage case for ' + id);
  }

  const { family, context, input, inputOrder, status, storage, withoutDefaults } = fixture;
  const facts = parseSop(context);
  const records = facts.filter(wire => wire.type === 'kb.record');
  const graph = facts.filter(wire => wire.type === 'kb.edge' || wire.type === 'kb.label');
  const storeFacts = new Set([...records, ...graph]);
  const circuit = [...facts.filter(wire => !storeFacts.has(wire)), ...parseSop(input)];
  return {
    id, stage, family,
    input: formatSop(order(circuit, inputOrder, id)),
    expected: formatSop(order(parseSop(variant.expected), resultOrder, id)),
    ...(records.length && { records: formatSop(records) }),
    ...(graph.length && { graph: formatSop(graph) }),
    ...(status !== undefined && { status }),
    ...(storage !== undefined && { storage }),
    ...(withoutDefaults !== undefined && { withoutDefaults }),
    ...(variant.absent !== undefined && { absent: variant.absent }),
    ...(variant.internal !== undefined && { internal: variant.internal }),
  };
}
