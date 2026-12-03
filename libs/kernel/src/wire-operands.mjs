import { readVal } from './sop.mjs';

export function slots(wire, key, kind) {
  const values = (wire?.attrs[key] ?? []).map(readVal);
  return values.every(value => value.kind === kind) ? values.map(value => value.v) : [];
}

export function one(wire, key, kind) {
  const values = slots(wire, key, kind);
  return values.length === 1 ? values[0] : undefined;
}

export function offset(wire, key) {
  const value = one(wire, key, 'atom');
  return value && /^\d+$/u.test(value) ? Number(value) : NaN;
}

export function inventory(inputs, query, required) {
  const refs = slots(query, 'input', 'ref');
  if (refs.length !== required.size || inputs.length !== required.size) return false;
  return new Set(refs).size === required.size && refs.every(id => required.has(id))
    && new Set(inputs.map(wire => wire.id)).size === required.size && inputs.every(wire => required.has(wire.id));
}
