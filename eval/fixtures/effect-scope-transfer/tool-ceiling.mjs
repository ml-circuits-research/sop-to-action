import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rows } from './panel.mjs';

const runtime = resolve(process.argv[2] ?? '.');
const load = file => import(pathToFileURL(resolve(runtime, file)).href);
const { attrFirst, attrValues, parseSop } = await load('src/core/sop.mjs');
const { executeReshape } = await load('src/runtime/reshape.mjs');
const inputFixture = 'libs/execution/test/fixtures/reshape-input.mjs';
const { reshapeInput } = await load(existsSync(resolve(runtime, inputFixture))
  ? inputFixture : 'eval/stages/reshape-cases.mjs');

const results = rows.filter(row => row.mode === 'bullets' && !row.reason).map(row => {
  const wires = parseSop(reshapeInput(row.source, 'sentence', 'bullet_lines', row.units.length));
  const activation = wires.find(wire => wire.type === 'tool.reshape');
  const turn = wires.find(wire => wire.type === 'turn.input');
  const input = attrFirst(turn, 'text');
  const { add } = executeReshape(wires.filter(wire => wire.id !== activation.id && wire.id !== 'clause'), activation);
  const result = add.find(wire => wire.type === 'tool.reshape_result');
  const output = attrFirst(result, 'value');
  const units = attrValues(result, 'unit').map(id => add.find(wire => wire.id === id));
  let sourceStart = input.length - row.source.length;
  let outputStart = 2;
  const occurrences = units.length === row.units.length && units.every((unit, index) => {
    const text = row.units[index];
    const end = sourceStart + text.length;
    const outputEnd = outputStart + text.length;
    const exact = attrFirst(unit, 'source') === 'passage' && attrFirst(unit, 'text') === text
      && Number(attrFirst(unit, 'source_start')) === sourceStart
      && Number(attrFirst(unit, 'source_end')) === end
      && Number(attrFirst(unit, 'output_start')) === outputStart
      && Number(attrFirst(unit, 'output_end')) === outputEnd
      && input.slice(sourceStart, end) === text && output?.slice(outputStart, outputEnd) === text;
    sourceStart = end + 1;
    outputStart = outputEnd + 3;
    return exact;
  });
  const status = attrFirst(result, 'status');
  const literal = output === row.units.map(text => '- ' + text).join('\n');
  return { id: row.id, status, literal, occurrences, complete: status === 'reshape_found' && literal && occurrences };
});
console.log(JSON.stringify({ passed: results.filter(row => row.complete).length, total: results.length, results }, null, 2));
