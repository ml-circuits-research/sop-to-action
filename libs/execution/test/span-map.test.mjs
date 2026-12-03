import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { reshapeInput } from '../../../eval/stages/reshape-cases.mjs';
import { executeReshape } from '../src/reshape.mjs';
import { verifySpanMap } from '../src/span-map.mjs';

const policies = parseSop(readFileSync(new URL('../../../knowledge/preferences/defaults/span-map.sop', import.meta.url), 'utf8'));
const refs = values => values.map(id => '$' + id);
const change = (wire, key, values) => ({ ...wire, attrs: { ...wire.attrs, [key]: values } });

function fixture(text, type = 'bullets') {
  const settings = type === 'bullets'
    ? ['sentence', 'bullet_lines', 2]
    : ['numbered_line', 'single_paragraph'];
  const input = parseSop(reshapeInput(text, ...settings));
  const find = id => input.find(wire => wire.id === id);
  const producer = find('call');
  const source = find('passage');
  const turn = find('turn');
  const generated = executeReshape(input.filter(wire => ['step', 'goal', 'passage', 'turn', 'fixture.method'].includes(wire.id)), producer).add;
  const result = generated.find(wire => wire.type === 'tool.reshape_result');
  assert.equal(attrFirst(result, 'status'), 'reshape_found');
  const units = generated.filter(wire => wire.type === 'tool.reshape_unit');
  const context = policies.find(wire => wire.id === 'span.map.' + type);
  const circuit = new Circuit();
  const receipt = circuit.makeWire('receipt.' + producer.id, 'exec.receipt', {
    activation: producer.id, operation: producer.type, scope: 'tool_execution', writes: generated.map(wire => wire.id),
  });
  const operands = [context, source, turn, result, producer, receipt, ...units];
  const args = { context: context.id, source: source.id, turn: turn.id, result: result.id, invocation: producer.id,
    receipt: receipt.id, unit: units.map(wire => wire.id), input: operands.map(wire => wire.id) };
  const call = circuit.makeWire('verify', 'tool.verify_span_map', args,
    Object.fromEntries(Object.keys(args).map(key => [key, 'ref'])));
  return { call, operands, context, source, turn, result, producer, receipt, units };
}

function proof({ operands, call }, modify = wire => wire, invocation = call) {
  const { add: [result] } = verifySpanMap(operands.map(modify), invocation);
  return result;
}

test('span-map verification proves every distinct UTF-16 occurrence and the full output layout', () => {
  const bullets = fixture('Lift the 🧰.  Lift the 🧰.');
  const paragraph = fixture('1) Dépose the 🧰. \r\n2) Dépose the 🧰.\r\n', 'paragraph');
  for (const example of [bullets, paragraph]) {
    const valid = proof(example);
    assert.equal(attrFirst(valid, 'status'), 'verified');
    assert.equal(attrFirst(valid, 'invocation'), 'verify');
    assert.equal(attrFirst(valid, 'result'), example.result.id);
    assert.deepEqual(attrValues(valid, 'unit'), example.units.map(wire => wire.id));
    assert.notEqual(attrFirst(example.units[0], 'source_start'), attrFirst(example.units[1], 'source_start'));
  }
});

test('missing inventory, duplicate references, wrong sources and changed output fail closed', () => {
  const input = fixture('Lift it. Put it down.');
  const [first, second] = input.units;
  const mutate = changes => wire => changes.has(wire.id) ? changes.get(wire.id) : wire;
  const rejected = [
    [input, new Map([[input.result.id, change(input.result, 'unit', ['$' + first.id])]])],
    [input, new Map([[input.receipt.id, change(input.receipt, 'writes', [first.id, input.result.id])]])],
    [input, new Map([[input.result.id, change(input.result, 'value', ['"- Lift it.\\n- Leave it there."'])]])],
    [input, new Map([[second.id, change(second, 'source', ['$other'])]])],
    [input, new Map([[input.context.id, change(input.context, 'unit_text', ['"unknown_field"'])]])],
    [input, new Map([[input.receipt.id, change(input.receipt, 'scope', ['different_stage'])]])],
    [input, new Map([[second.id, change(change(second, 'source_start', [attrFirst(first, 'source_start')]),
      'source_end', [attrFirst(first, 'source_end')])]])],
  ];
  for (const [example, changes] of rejected) {
    const invalid = proof(example, mutate(changes));
    assert.equal(attrFirst(invalid, 'status'), 'invalid');
    assert.deepEqual(attrValues(invalid, 'unit'), []);
  }
  const duplicate = change(input.call, 'unit', refs([first.id, first.id]));
  assert.equal(attrFirst(proof(input, wire => wire, duplicate), 'status'), 'invalid');
  const ordered = change(input.call, 'unit', refs([second.id, first.id]));
  assert.equal(attrFirst(proof(input, wire => wire, ordered), 'status'), 'invalid');
});

test('a result can omit only the declared structural source gaps', () => {
  for (const [type, sourceText, tamper] of [
    ['bullets', 'First.  Second.', text => text.replace('.  ', '.X ')],
    ['paragraph', '1. First.\n2. Second.', text => text.replace('\n2.', '\n3.')],
  ]) {
    const example = fixture(sourceText, type);
    const changed = tamper(sourceText);
    assert.equal(changed.length, sourceText.length);
    const invalid = proof(example, wire => {
      if (wire.id === example.turn.id) {
        return change(wire, 'text', [JSON.stringify(attrFirst(wire, 'text').replace(sourceText, changed))]);
      }
      return wire.id === example.source.id ? change(wire, 'text', [JSON.stringify(changed)]) : wire;
    });
    assert.equal(attrFirst(invalid, 'status'), 'invalid');
  }
});
