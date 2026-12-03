import { Circuit } from '../../kernel/src/circuit.mjs';
import { readVal } from '../../kernel/src/sop.mjs';

function scalar(wire, field) {
  if (!wire?.attrs || !Object.hasOwn(wire.attrs, field)) return null;
  const tokens = wire.attrs[field];
  if (!Array.isArray(tokens) || tokens.length !== 1) return null;
  const value = readVal(tokens[0]);
  return value.kind === 'var' ? null : value;
}

const port = (wire, field, kind) => {
  const value = scalar(wire, field);
  return value?.kind === kind ? value.v : undefined;
};

function comparisonStatus(inputs, node, left, right, field, declaresField) {
  if (!left || !right || !field || typeof declaresField !== 'function') return 'unavailable';

  const operandIds = new Set([left, right]);
  const dependencies = (node.attrs.input ?? []).map(readVal);
  if (dependencies.length !== operandIds.size || new Set(dependencies.map(({ v }) => v)).size !== operandIds.size
      || dependencies.some(({ kind, v }) => kind !== 'ref' || !operandIds.has(v))) return 'unavailable';

  const operands = new Map(inputs.map((wire) => [wire.id, wire]));
  if (inputs.length !== operandIds.size || operands.size !== operandIds.size) return 'unavailable';
  const first = operands.get(left), second = operands.get(right);
  if (!first || !second || first.type !== second.type || !declaresField(first.type, field)) return 'unavailable';

  const a = scalar(first, field), b = scalar(second, field);
  if (!a || !b || a.kind !== b.kind) return 'unavailable';
  return a.v === b.v ? 'equal' : 'different';
}

// The wave supplies a snapshot of the explicit operands. The result has no
// side effects and retains those operand identities and the activation.
export function compareFields(inputs, node, declaresField) {
  const left = port(node, 'left', 'ref');
  const right = port(node, 'right', 'ref');
  const field = port(node, 'field', 'atom');
  const status = comparisonStatus(inputs, node, left, right, field, declaresField);
  const result = new Circuit().makeWire(node.id + '.result', 'tool.field_comparison', {
    activation: node.id, left, right, field, status,
  }, { activation: 'ref', left: 'ref', right: 'ref', field: 'atom' });
  return { add: [result] };
}
