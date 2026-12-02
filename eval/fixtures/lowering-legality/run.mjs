import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Circuit } from '../../../src/core/circuit.mjs';
import { preflightGraphRules } from '../../../src/core/graph-rule-preflight.mjs';
import { graphRulePrimitive, parseGraphRules } from '../../../src/core/graph-rules.mjs';
import { attrFirst, writeVal } from '../../../src/core/sop.mjs';
import { executeWireStage, parseWireStages } from '../../../src/core/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { cases } from '../../stages/cases.mjs';
import { runStageCase } from '../../stages/run.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const manifest = JSON.parse(read('cases.json'));
const set = (wire, field, value, kind) => { wire.attrs[field] = [writeVal(value, kind)]; };

function replaceField(source, type, field, value, kind) {
  const wire = source.find(item => item.type === type);
  set(wire, field, value, kind);
}

const mutations = {
  drop(_source, targets) { targets.pop(); },
  duplicate(_source, targets) { targets.push({ ...targets[0], id: 'extra.activation' }); },
  'wrong-kind'(_source, targets) { targets[0].type = 'tool.graph_lookup'; },
  operand(source) { replaceField(source, 'plan.step', 'label', 'Different entity', 'string'); },
  relation(source) { replaceField(source, 'plan.step', 'relation', 'currency'); },
  limit(source) { replaceField(source, 'plan.step', 'limit', 7); },
  'wrong-pair-side'(_source, targets) { set(targets[0], 'input', attrFirst(targets[1], 'input'), 'ref'); },
  order(source) {
    const pair = source.find(wire => wire.type === 'plan.pair');
    [pair.attrs.left, pair.attrs.right] = [pair.attrs.right, pair.attrs.left];
  },
  'graph-predicate'(source) { replaceField(source, 'plan.step', 'predicate', 'http://www.wikidata.org/prop/direct/P36', 'string'); },
  'graph-criterion'(source) { replaceField(source, 'plan.pair', 'criterion', 'capital'); },
  bound(source) { replaceField(source, 'plan.output_bound', 'unit', 'paragraph'); },
  'old-wire-only'(source, targets) { source.push(targets.pop()); },
  'old-wire-plus-target'(source, targets) { source.push({ ...targets[0], id: 'historical.activation' }); },
  'unsupported-target'(source, targets) {
    const { id } = source.find(wire => wire.type === 'plan.step' && attrFirst(wire, 'operation') !== 'lookup');
    targets.push(new Circuit().makeWire('extra.activation', 'tool.lookup', { input: id }, { input: 'ref' }));
  },
};

function benchmarkRow(example, originals, check) {
  let original = originals.get(example.fixture);
  if (!original) {
    const fixture = cases.find(({ id, stage: name }) => id === example.fixture && name === 'plan_to_tool');
    if (!fixture) throw new Error('Unregistered lowering fixture ' + example.fixture);
    original = runStageCase(fixture, { captureExecution: true });
    if (!original.passed) throw new Error(original.error);
    originals.set(example.fixture, original);
  }
  const source = structuredClone(original.execution.initial);
  const targets = structuredClone(original.execution.outputs);
  if (example.mutation) mutations[example.mutation](source, targets);

  return { ...example, ...check(source, targets) };
}

function checkLegality(source, targets, validator, production, stage, registry, schemas, alternatives) {
  const baseline = targets.every(wire => production.outputTypes.has(wire.type))
    && validator.validate([...source, ...targets], { strictUnknownTypes: true }).ok;
  if (!baseline) return { baseline, legality: false, ruleViolations: [] };
  const circuit = new Circuit([...source, ...targets]);
  for (const { id } of source.filter(wire => wire.type === 'plan.step')) {
    circuit.addWire(circuit.makeWire('experiment.source.' + id, 'legality.source', { step: id }, { step: 'ref' }));
  }
  for (const { id } of targets) {
    circuit.addWire(circuit.makeWire('experiment.target.' + id, 'legality.target', { activation: id }, { activation: 'ref' }));
  }
  const checked = executeWireStage(circuit.wires, stage, registry, { schemas, maxWaves: 16, maxFirings: 128 });
  if (checked.status !== 'quiescent') throw new Error('Incomplete legality check: ' + checked.status);
  const ruleViolations = checked.outputs.map(wire => ({
    kind: attrFirst(wire, 'kind'), witness: attrFirst(wire, 'witness'),
  }));
  return { baseline, legality: ruleViolations.length === 0, ruleViolations,
    ...(alternatives && { bundles: checked.wires.filter(wire => wire.type === 'legality.alternative') }) };
}

function summarize(rows, criterion) {
  return {
    accepted: rows.filter(row => row[criterion]).length,
    falseAcceptance: rows.filter(row => row[criterion] && !row.legal).length,
    falseRejection: rows.filter(row => !row[criterion] && row.legal).length,
  };
}

export function compileLegalityCheck({ alternatives = false } = {}) {
  const { validator, program: [{ stage: production }] } = compileWireProgram(null, 'plan_to_tool');
  validator.loadSchemaText(read('schema.sop'));
  if (alternatives) validator.loadSchemaText(read('alternatives-schema.sop'));
  const [stage] = parseWireStages(read(alternatives ? 'alternatives-stage.sop' : 'stage.sop')).values();
  const rules = parseGraphRules(read('lookup.sop') + (alternatives ? '\n' + read('alternatives.sop') : ''));
  preflightGraphRules(rules, stage, { schemaValidator: validator, world: 'lookup.sop' });
  const registry = new Map([['exec.graph', graphRulePrimitive(rules, { maxFirings: 128 })]]);
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  return (source, targets) => checkLegality(source, targets, validator, production, stage, registry, schemas, alternatives);
}

export function runLegalityExperiment() {
  const check = compileLegalityCheck();
  const originals = new Map();
  const rows = manifest.map(example => benchmarkRow(example, originals, check));
  return {
    total: rows.length,
    groups: Object.fromEntries(['development', 'mutation', 'holdout'].map(group => {
      const cases = rows.filter(row => row.group === group);
      return [group, { total: cases.length, baseline: summarize(cases, 'baseline'), legality: summarize(cases, 'legality') }];
    })),
    baseline: summarize(rows, 'baseline'),
    legality: summarize(rows, 'legality'),
    rows,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(runLegalityExperiment(), null, 2));
}
