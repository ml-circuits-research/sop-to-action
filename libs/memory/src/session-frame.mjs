import { readVal, writeVal } from '../../kernel/src/sop.mjs';

export function sessionFrame(exports, number, validator) {
  if (!exports.size) return [];
  const addresses = new Map([...exports.keys()].map((id) => [id, `carry.${number}.${id}`]));
  const frame = [...exports.values()].map((wire) => ({
    id: addresses.get(wire.id),
    type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).map(([name, values]) => [
      name, values.map((token) => {
        const value = readVal(token);
        if (value.kind !== 'ref') return token;
        if (!addresses.has(value.v)) throw new Error(`Uncarried reference ${value.v} in ${wire.id}.${name}`);
        return writeVal(addresses.get(value.v), 'ref');
      }),
    ])),
  }));
  const check = validator.validate(frame, { strictUnknownTypes: true });
  if (!check.ok) throw new Error(`Invalid stage circuit: ${JSON.stringify(check.violations[0])}`);
  return frame;
}
