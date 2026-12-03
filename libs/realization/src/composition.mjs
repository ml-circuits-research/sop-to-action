import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';

/** Render placeholders from exactly one scalar value in the supplied field context. */
function interpolatePattern(template, pattern, valuesFor) {
  return pattern.replace(/[{]([a-z_]+)[}]/gu, (_, field) => {
    const values = valuesFor(field);
    if (values.length !== 1) throw new Error('Unbound template field ' + field + ' in ' + template.id);
    return values[0];
  });
}

export function interpolateCnl(template, valuesFor) {
  return interpolatePattern(template, attrFirst(template, 'pattern'), valuesFor);
}

/** Render template-defined components and record their exact output spans. */
export function interpolateCnlValue(template, valuesFor) {
  const components = new Map();
  for (const key of Object.keys(template.attrs)) {
    const match = /^(unit|field|budget)[.]([a-z_]+)$/u.exec(key);
    if (!/^(unit|field|budget)[.]/u.test(key)) continue;
    if (!match || attrValues(template, key).length !== 1) {
      throw new Error('Invalid template component declaration ' + key + ' in ' + template.id);
    }
    const [, attribute, slot] = match;
    if (!components.has(slot)) components.set(slot, {});
    components.get(slot)[attribute] = attrFirst(template, key);
  }
  if (!components.size) return { value: interpolateCnl(template, valuesFor) };

  const targetFields = new Set();
  for (const [slot, { unit, field, budget }] of components) {
    if (unit === undefined || !/^[a-z_]+$/u.test(field ?? '') || components.has(field)
        || targetFields.has(field) || !['sentence', 'structural'].includes(budget)) {
      throw new Error('Invalid template component ' + slot + ' in ' + template.id);
    }
    targetFields.add(field);
  }

  const units = [];
  const seen = new Set();
  let displacement = 0;
  const value = attrFirst(template, 'pattern').replace(/[{]([a-z_]+)[}]/gu, (placeholder, slot, offset) => {
    const component = components.get(slot);
    let text;
    if (component) {
      if (seen.has(slot)) throw new Error('Repeated template component ' + slot + ' in ' + template.id);
      seen.add(slot);
      let uses = 0;
      text = interpolatePattern(template, component.unit, (field) => {
        if (field === component.field) uses++;
        return components.has(field) ? [] : valuesFor(field);
      });
      if (uses !== 1 || !text.trim()) throw new Error('Unbound template component ' + slot + ' in ' + template.id);
      const start = offset + displacement;
      units.push({ text, start, end: start + text.length, field: component.field, budget: component.budget });
    } else {
      text = interpolatePattern(template, placeholder, valuesFor);
    }
    displacement += text.length - placeholder.length;
    return text;
  });
  if (seen.size !== components.size) throw new Error('Unused template component in ' + template.id);
  return { value, units };
}

export function renderOrderedFragments(inputs, node) {
  const sources = new Map(inputs.map((wire) => [wire.id, wire]));
  const group = sources.get(attrFirst(node, 'group'));
  const parts = attrValues(node, 'part');
  const fragments = inputs.filter(({ type }) => type === 'cnl.fragment');
  if (!group || !parts.length || new Set(parts).size !== parts.length || fragments.length !== parts.length) {
    throw new Error('Invalid CNL composition inputs for ' + node.id);
  }

  const byPosition = new Map(fragments.map((fragment) => [attrFirst(fragment, 'position'), fragment]));
  return parts.map((part, index) => {
    const fragment = byPosition.get(String(index + 1));
    const template = fragment && sources.get(attrFirst(fragment, 'template'));
    if (!fragment || !sources.has(part) || attrFirst(fragment, 'group') !== group.id
        || attrFirst(fragment, 'source') !== part || template?.type !== 'cnl.fragment_template') {
      throw new Error('Invalid CNL fragment at position ' + (index + 1) + ' in ' + node.id);
    }
    return interpolateCnl(template, (field) => attrValues(fragment, 'field.' + field));
  });
}

export function composeText(inputs, node) {
  const sources = new Map(inputs.map((wire) => [wire.id, wire]));
  const group = sources.get(attrFirst(node, 'group'));
  const outer = sources.get(attrFirst(node, 'template'));
  const separator = attrFirst(node, 'separator');
  if (outer?.type !== 'cnl.template' || typeof separator !== 'string') {
    throw new Error('Invalid CNL composition inputs for ' + node.id);
  }
  const content = renderOrderedFragments(inputs, node).join(separator);
  const text = interpolateCnl(outer, (field) => {
    if (field === 'content') return [content];
    const bound = attrValues(node, 'field.' + field);
    return bound.length ? bound : attrValues(group, field);
  });
  const reply = new Circuit().makeWire(node.id + '.reply', 'chat.reply', {
    text, result: attrFirst(outer, 'status'), source: group.id, template: outer.id,
  }, { text: 'string', source: 'ref', template: 'ref' });
  return { add: [reply] };
}
