import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';
import { executeWireStage } from '../../../src/core/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { assessExtract, promptFor } from './oracle.mjs';

const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const installed = readFileSync(new URL('../../../knowledge/preferences/defaults/extract.sop', import.meta.url), 'utf8');
const sourceOrder = installed.replace(/recurrence_weight=\d+/u, 'recurrence_weight=0')
  .replace(/lead_bonus=\d+/u, 'lead_bonus=0');
const quote = JSON.stringify;
const { validator, program: [{ stage, registry, defaults, limits }] } = compileWireProgram(null, 'tool_execution');
const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);

function extract(test, method, mode, limit) {
  const prompt = promptFor(test);
  const passage = test.sentences.join(' ');
  const start = prompt.length - passage.length;
  const directiveEnd = test.directive.endsWith(':') ? test.directive.length - 1 : test.directive.length;
  const input = parseSop([
    '@directive syntax.clause form=imperative verb="Summarize"',
    '@turn turn.input text=' + quote(prompt),
    '@passage turn.passage turn=$turn boundary="offline.fixture" directive_end=' + directiveEnd
      + ' start=' + start + ' end=' + prompt.length + ' text=' + quote(passage),
    '@goal plan.extract_goal source=$directive passage=$passage mode=' + mode + ' limit=' + limit,
    '@step plan.extract_step goal=$goal passage=$passage method=$method.extract mode=' + mode + ' limit=' + limit,
    '@activation tool.segment_extract input=$step input=$passage input=$method.extract',
    method,
  ].join('\n'));
  const validation = validator.validate(input, { strictUnknownTypes: true });
  if (!validation.ok) throw new Error('Invalid isolated passage and budget: ' + JSON.stringify(validation.violations));
  const execution = executeWireStage([...input, ...defaults], stage, registry, { ...limits, schemas });
  const results = execution.outputs.filter(wire => wire.type === 'tool.extract_result');
  if (execution.status !== 'quiescent' || results.length !== 1) throw new Error('Unexpected extractor output for ' + test.id);
  const result = results[0];
  const status = attrFirst(result, 'status');
  const value = attrFirst(result, 'value');
  return { status, ...assessExtract(test, value, status) };
}

function summarize(rows, arm) {
  const selected = rows.map(row => row[arm]);
  const keys = new Set(selected.flatMap(row => Object.keys(row.checks)));
  return {
    passed: selected.filter(row => row.matched).length,
    counts: Object.fromEntries([...keys].map(key => [key, selected.filter(row => row.checks[key]).length])),
  };
}

export function runRankingIsolation() {
  const positives = cases.filter(test => !test.control);
  const rows = positives.map(test => {
    const mode = test.exact === undefined ? 'max' : 'exact';
    const limit = test.exact ?? test.max;
    // This authored witness checks the panel's attainable ceiling. It is
    // never supplied to either extraction method.
    const witness = [...new Set(test.must.map(group => group[0]))].sort((a, b) => a - b)
      .map(index => test.sentences[index]).join(' ');
    return {
      id: test.id, mode, limit,
      installed: extract(test, installed, mode, limit),
      sourceOrder: extract(test, sourceOrder, mode, limit),
      authoredWitness: assessExtract(test, witness, 'extract_found').matched,
    };
  });
  // The only contrast whose obligation fits the injected tool schema is the
  // independently authored exact-four-sentences request with two sentences.
  const underfill = cases.find(test => test.id === 'more-sentences-than-source');
  const skippedControls = cases.filter(test => test.control && test !== underfill).map(test => test.id);
  return {
    positives: rows.length,
    installed: summarize(rows, 'installed'),
    sourceOrder: summarize(rows, 'sourceOrder'),
    attainable: rows.filter(row => row.authoredWitness).length,
    controls: {
      total: skippedControls.length + 1,
      tested: {
        id: underfill.id,
        installed: extract(underfill, installed, 'exact', 4),
        sourceOrder: extract(underfill, sourceOrder, 'exact', 4),
      },
      skipped: skippedControls,
    },
    rows,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(runRankingIsolation(), null, 2));
}
