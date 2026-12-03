import { isDeepStrictEqual } from 'node:util';
import { parseSop } from '../kernel/src/sop.mjs';

const storeTypes = new Set(['kb.record', 'kb.edge', 'kb.label']);

function inventory(fixture) {
  return new Map([
    ...parseSop(fixture.context ?? '').filter(wire => !storeTypes.has(wire.type)),
    ...parseSop(fixture.input),
  ].map(wire => [wire.id, wire]));
}

function includesWire(actual, expected, mode) {
  return actual?.type === expected.type && (mode !== 'exact' || isDeepStrictEqual(actual.attrs, expected.attrs))
    && Object.entries(expected.attrs).every(([key, value]) => isDeepStrictEqual(actual.attrs[key], value));
}

/** Check canonical expected identities against the next authored invocation. */
export function validateBenchmarkHandoffs(fixtures, inputTypesByStage) {
  const byId = new Map(fixtures.map(fixture => [fixture.id, fixture]));
  let handoffs = 0;
  for (const next of fixtures) {
    if (!next.predecessor) continue;
    const previous = byId.get(next.predecessor);
    if (!previous) throw new Error('Missing predecessor for ' + next.id);
    const request = inventory(next);
    const priorRequest = inventory(previous);
    const selectedTypes = inputTypesByStage.get(next.stage);
    if (!selectedTypes) throw new Error('Unknown invocation boundary ' + next.stage);
    const compatible = previous.variants.some(({ expected, mode, absent = {} }) => {
      const outputs = parseSop(expected);
      if (!outputs.some(wire => selectedTypes.has(wire.type))) return false;
      if (!outputs.every(wire => includesWire(request.get(wire.id), wire, mode)
        && (absent[wire.id] ?? []).every(key => !Object.hasOwn(request.get(wire.id).attrs, key)))) return false;
      const rewritten = new Set(outputs.map(wire => wire.id));
      for (const [id, wire] of priorRequest) {
        if (!rewritten.has(id) && request.has(id) && !isDeepStrictEqual(request.get(id), wire)) return false;
      }
      return true;
    });
    if (!compatible) throw new Error('No Result variant is a compatible handoff for ' + next.id);
    handoffs++;
  }
  return handoffs;
}
