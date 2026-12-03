import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { executeReshape } from '../src/reshape.mjs';
import { reshapeInput } from '../../../eval/stages/reshape-cases.mjs';

function execute(source, mutate = (wires) => wires) {
  const wires = mutate(parseSop(source));
  const activation = wires.find(({ type }) => type === 'tool.reshape');
  const { add } = executeReshape(wires.filter(({ id }) => id !== activation.id && id !== 'clause'), activation);
  return {
    result: add.find(({ type }) => type === 'tool.reshape_result'),
    units: add.filter(({ type }) => type === 'tool.reshape_unit'),
    original: attrFirst(wires.find(({ type }) => type === 'turn.input'), 'text'),
  };
}

test('reshaping has an exact source and output witness for every ordered occurrence', () => {
  const payload = 'Lift the 🧰.';
  const body = '1) ' + payload + '\r\n2) ' + payload + '\r\n';
  const { result, units, original } = execute(reshapeInput(body, 'numbered_line', 'single_paragraph'));
  const output = attrFirst(result, 'value');
  assert.equal(output, payload + ' ' + payload);
  assert.equal(attrFirst(result, 'status'), 'reshape_found');
  assert.deepEqual(attrValues(result, 'unit'), units.map(({ id }) => id));
  assert.equal(units.length, 2);
  let previousEnd = 0;
  for (const unit of units) {
    const start = Number(attrFirst(unit, 'source_start'));
    const end = Number(attrFirst(unit, 'source_end'));
    assert.ok(start > previousEnd);
    assert.equal(original.slice(start, end), payload);
    assert.equal(output.slice(Number(attrFirst(unit, 'output_start')), Number(attrFirst(unit, 'output_end'))), payload);
    previousEnd = end;
  }
});

test('prose layout copies all sentences and keeps literal punctuation', () => {
  const source = 'Dr. Vela logged 2.5 mm. Dr. Vela logged 2.5 mm. Check it!';
  const { result, units } = execute(reshapeInput(source, 'sentence', 'bullet_lines', 3));
  assert.equal(attrFirst(result, 'value'), '- Dr. Vela logged 2.5 mm.\n- Dr. Vela logged 2.5 mm.\n- Check it!');
  assert.equal(units.length, 3);
});

test('reshape refuses unsupported layouts atomically', () => {
  const rejected = [
    ['1. First item only.', 'numbered_line', 'single_paragraph'],
    ['1. First.\nSecond line is unmarked.\n2. Second.', 'numbered_line', 'single_paragraph'],
    ['1. First.\n  2. Nested.', 'numbered_line', 'single_paragraph'],
    ['1. First.\n3. Third.', 'numbered_line', 'single_paragraph'],
    ['1. First.\n2) Second.', 'numbered_line', 'single_paragraph'],
    ['1.5 meters.\n2.7 meters.', 'numbered_line', 'single_paragraph'],
    ['1. First.\n2. "An unresolved quote.', 'numbered_line', 'single_paragraph'],
    ['1. First.\n2. ~~~', 'numbered_line', 'single_paragraph'],
    ['“Quote.” Second.', 'sentence', 'bullet_lines'],
    ['He said “Use the latch. Second.', 'sentence', 'bullet_lines'],
    ['    An indented code line.', 'sentence', 'bullet_lines'],
    ['First.\n\nSecond.', 'sentence', 'bullet_lines'],
  ];
  for (const [text, inputUnit, outputLayout] of rejected) {
    const { result, units } = execute(reshapeInput(text, inputUnit, outputLayout));
    assert.equal(attrFirst(result, 'status'), 'reshape_unsupported', text);
    assert.equal(attrFirst(result, 'value'), undefined);
    assert.deepEqual(units, []);
  }
});

test('a mismatching goal, count, or original turn does not expose any transformed text', () => {
  const source = reshapeInput('First. Second.', 'sentence', 'bullet_lines', 2);
  const modes = [
    [source, (wires) => wires.map(wire => wire.id === 'goal' ? { ...wire, attrs: { ...wire.attrs, count: ['1'] } } : wire), 'reshape_invalid'],
    [source.replace('First. Second.', 'First. Forged.'), undefined, 'reshape_invalid'],
    [source.replaceAll('count=2', 'count=3'), undefined, 'reshape_count_mismatch'],
    [source.replaceAll('count=2', 'count=65'), undefined, 'reshape_limit'],
  ];
  for (const [input, mutate, status] of modes) {
    const { result, units } = execute(input, mutate);
    assert.equal(attrFirst(result, 'status'), status);
    assert.equal(attrFirst(result, 'value'), undefined);
    assert.deepEqual(units, []);
  }
});
