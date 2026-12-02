import { Circuit } from '../core/circuit.mjs';
import { attrFirst, attrValues } from '../core/sop.mjs';

/** Render placeholders from exactly one scalar value in the supplied field context. */
export function interpolateCnl(template, valuesFor) {
  return attrFirst(template, 'pattern').replace(/[{]([a-z_]+)[}]/gu, (_, field) => {
    const values = valuesFor(field);
    if (values.length !== 1) throw new Error('Unbound template field ' + field + ' in ' + template.id);
    return values[0];
  });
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
