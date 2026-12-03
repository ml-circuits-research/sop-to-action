import assert from 'node:assert/strict';
import { attrFirst as field, readVal } from '../../../kernel/src/sop.mjs';
import { type } from './oracle.mjs';

const identity = new Map([
  [type.reply, ['turn']], [type.sentence, ['source']], [type.slot, ['source', 'name']],
  [type.label, ['iri']], [type.template, ['rank']],
]);
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

/** Preserve every typed field while removing runtime-generated address and inventory order choices. */
export function normalizedProjection(wires) {
  const keyed = wires.map(wire => {
    assert.ok(identity.has(wire.type), 'Unexpected realization wire in fingerprint');
    return [JSON.stringify([wire.type, ...identity.get(wire.type).map(key => field(wire, key))]), wire];
  });
  const aliases = new Map(keyed.map(([key, wire]) => [wire.id, key]));
  assert.equal(new Set(aliases.values()).size, wires.length, 'Ambiguous realization provenance identity');
  return JSON.stringify(keyed.sort(([a], [b]) => compare(a, b)).map(([key, wire]) => [
    key,
    Object.entries(wire.attrs).sort(([a], [b]) => compare(a, b)).map(([slot, tokens]) => [
      slot,
      tokens.map(token => {
        const { kind, v } = readVal(token);
        return JSON.stringify(kind === 'ref'
          ? aliases.has(v) ? ['projection', aliases.get(v)] : ['input', v]
          : [kind, v]);
      }).sort(compare),
    ]),
  ]));
}
