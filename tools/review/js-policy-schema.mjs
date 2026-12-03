import { attrFirst, attrValues, parseSop } from '../../libs/kernel/src/sop.mjs';

export function schemaIndex(sources) {
  const types = new Set();
  const slots = new Map();
  const externalTypes = new Set();
  const parents = new Map();
  for (const source of sources) for (const wire of parseSop(source)) {
    const type = attrFirst(wire, 'of');
    if (!type) continue;
    if (wire.type === 'core.type') {
      types.add(type);
      parents.set(type, new Set([...(parents.get(type) ?? []), ...attrValues(wire, 'extends')]));
    }
    if (wire.type === 'core.slot') {
      // The native parser schema lives in the separate A1 repository. Seeing it
      // mentioned here warrants manual verification, never local admission.
      for (const name of [type, ...attrValues(wire, 'type')]) {
        if (name.startsWith('syntax.')) externalTypes.add(name);
      }
    }
    if (wire.type === 'core.slot' && attrFirst(wire, 'prefix') !== 'true') {
      const key = slotKey(type, attrFirst(wire, 'key'));
      const values = new Set(attrValues(wire, 'enum'));
      // Conflicting declarations must not widen the exception.
      const known = slots.get(key);
      slots.set(key, known ? new Set([...known].filter(value => values.has(value))) : values);
    }
  }

  function enumValues(type, slot, visiting = new Set()) {
    if (visiting.has(type)) return undefined;
    const direct = slots.get(slotKey(type, slot));
    if (direct) return direct;
    const next = new Set([...visiting, type]);
    const inherited = [...(parents.get(type) ?? [])].map(parent => enumValues(parent, slot, next)).filter(Boolean);
    if (!inherited.length) return undefined;
    return new Set([...inherited[0]].filter(value => inherited.every(values => values.has(value))));
  }

  return { hasType: name => types.has(name), externalType: name => !types.has(name) && externalTypes.has(name),
    hasSlot(type, slot) { return enumValues(type, slot) !== undefined; },
    declaresEnum(type, slot, value) { return enumValues(type, slot)?.has(String(value)) ?? false; } };
}

const slotKey = (type, key) => JSON.stringify([type, key]);
