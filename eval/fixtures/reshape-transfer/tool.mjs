import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { executeWireStage } from '../../../src/core/wire-stages.mjs';
import { sourceMatches, unitsMatch, wordingMatches } from './oracle.mjs';
import { goldDigest, rows } from './panel.mjs';

const runtime = resolve(process.argv[2] ?? fileURLToPath(new URL('../../../', import.meta.url)));
const { compileWireProgram } = await import(pathToFileURL(resolve(runtime, 'src/runtime/program.mjs')).href);
const { validator, program: [{ stage, registry, defaults, limits }] } = compileWireProgram(null, 'tool_execution');
const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
const applicable = rows.filter(row => row.mode && row.source);

function inspect(row) {
  if (!registry.has('tool.reshape')) return { id: row.id, status: 'not_installed', complete: null };
  const [prompt] = row.turns;
  const start = prompt.length - row.source.length;
  const directive = prompt.slice(0, start).trimEnd();
  const directiveEnd = directive.endsWith(':') ? directive.length - 1 : directive.length;
  const inputUnit = row.mode === 'bullets' ? 'sentence' : 'numbered_line';
  const outputLayout = row.mode === 'bullets' ? 'bullet_lines' : 'single_paragraph';
  const shape = `input_unit=${inputUnit} output_layout=${outputLayout}`;
  const count = row.mode === 'bullets' ? ' count=' + row.count : '';
  const input = parseSop([
    '@turn turn.input text=' + JSON.stringify(prompt),
    '@clause syntax.clause form=imperative verb="Format"',
    '@source turn.passage turn=$turn boundary="reshape.isolation" directive_end=' + directiveEnd
      + ' start=' + start + ' end=' + prompt.length + ' text=' + JSON.stringify(row.source),
    '@goal plan.reshape_goal source=$source clause=$clause ' + shape + count,
    '@method plan.reshape_method ' + shape,
    '@step plan.reshape_step goal=$goal method=$method source=$source ' + shape + count,
    '@invocation tool.reshape input=$step input=$goal input=$source input=$turn input=$method',
  ].join('\n'));
  const valid = validator.validate(input, { strictUnknownTypes: true });
  if (!valid.ok) throw new Error('Invalid isolation fixture: ' + JSON.stringify(valid.violations));
  const execution = executeWireStage([...input, ...defaults], stage, registry, { schemas, ...limits });
  const outputs = execution.outputs.filter(wire => wire.type === 'tool.reshape_result');
  if (execution.status !== 'quiescent' || outputs.length !== 1) throw new Error('Missing isolation result for ' + row.id);
  const [result] = outputs;
  const status = attrFirst(result, 'status');
  const value = attrFirst(result, 'value');
  const byId = new Map(execution.wires.map(wire => [wire.id, wire]));
  const circuit = { get: id => byId.get(id) };
  const passage = byId.get('source');
  const receipt = byId.get('receipt.invocation');
  const writes = attrValues(receipt, 'writes');
  const linked = attrFirst(result, 'source') === passage.id && attrFirst(result, 'invocation') === 'invocation'
    && attrFirst(result, 'step') === 'step' && attrFirst(receipt, 'scope') === 'tool_execution'
    && attrFirst(receipt, 'operation') === 'tool.reshape' && attrFirst(receipt, 'activation') === 'invocation'
    && writes.includes(result.id);
  const exactSource = Boolean(linked && sourceMatches(row, circuit, passage));
  const wording = wordingMatches(row, value);
  const units = unitsMatch(row, circuit, result, passage, value, writes);
  const complete = row.reason
    ? exactSource && status !== 'reshape_found' && value === undefined && attrValues(result, 'unit').length === 0
    : exactSource && status === 'reshape_found' && wording && units;
  return { id: row.id, status, exactSource, wording, units, complete };
}

const results = applicable.map(inspect);
const byId = new Map(results.map(row => [row.id, row]));
const counts = (control) => {
  const tested = applicable.filter(row => Boolean(row.reason) === control).map(row => byId.get(row.id));
  return { total: tested.length, unavailable: tested.filter(row => row.complete === null).length,
    complete: tested.filter(row => row.complete === true).length };
};
console.log(JSON.stringify({ goldDigest, positives: counts(false), controls: counts(true), results }, null, 2));
