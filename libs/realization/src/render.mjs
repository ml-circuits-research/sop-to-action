import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';
import { interpolateCnl, interpolateCnlValue } from './composition.mjs';

export function render(inputs, node) {
  const template = inputs.find((w) => w.type === 'cnl.template');
  const source = inputs.find((w) => w.type !== 'cnl.template');
  const text = interpolateCnl(template, key => attrValues(source, key));
  return { add: [new Circuit().makeWire(node.id + '.reply', 'chat.reply', {
    text, result: attrFirst(template, 'status'), source: source.id, template: template.id,
  }, { text: 'string', source: 'ref', template: 'ref' })] };
}

export function renderTemplateValue(inputs, node) {
  const template = inputs.find((wire) => wire.id === attrFirst(node, 'template'));
  const source = inputs.find((wire) => wire.id === attrFirst(node, 'source'));
  if (template?.type !== 'cnl.template' || !source || source === template || inputs.length !== 2) {
    throw new Error('Invalid template invocation ' + node.id);
  }
  const { value, units = [] } = interpolateCnlValue(template, key => attrValues(source, key));
  const circuit = new Circuit();
  const result = circuit.makeWire(node.id + '.result', 'tool.template_result', {
    invocation: node.id, value, required_count: units.length || undefined,
  }, { invocation: 'ref', value: 'string' });
  const rendered = units.map((unit, index) => circuit.makeWire(node.id + '.unit.' + (index + 1), 'tool.template_unit', {
    result: result.id, ...unit,
  }, { result: 'ref', text: 'string' }));
  return { add: [result, ...rendered] };
}
