import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGraphRules } from '../../src/core/graph-rules.mjs';
import { attrFirst, parseSop } from '../../src/core/sop.mjs';
import { compileWireProgram } from '../../src/runtime/program.mjs';
import { cases } from './cases.mjs';
import { createStageCaseRunner } from './run.mjs';

const knowledge = new URL('../../knowledge/', import.meta.url);
const destination = new URL('../../docs/layer-coverage.md', import.meta.url);
const readWorld = (path) => readFileSync(new URL(path, knowledge), 'utf8');
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const unique = (items) => [...new Set(items)].sort();

const layerScope = {
  expression_analysis: 'Nominates an exact original expression interval and parses it using typed SOP grammar declarations. Outputs are neutral source-linked tokens and syntax trees, including explicit invalid or budget results. No arithmetic plan is authorized here.',
  expression_validation: 'Checks neutral token/node source custody, complete inventory, declared operator mappings and inherited binding-power legality. Sealed evidence is read-only in planning; current raw tuples must still match. Syntax role and whole-request authorization belong to planning.',
  syntax_to_semantics: 'Projects typed mention and reference evidence before planning. Structural examples measure supported shapes, explicit ambiguity and refusal to invent antecedents. Empty advisory output can still permit other planning methods.',
  syntax_to_plan: 'Grounds supported clauses, bounded computations, text transformations, and formal request constraints. Fixtures seed syntax, so reader recall, ambiguity, and general discourse grounding need separate evaluation.',
  plan_refinement: 'Chooses methods and retains ordered bindings or selectors. The fixture families measure declared refinements and their controls. Open-ended goal decomposition and conversational carry-over need separate evaluation.',
  plan_to_tool: 'Lowers selected plans to typed invocations and operand references. Fixtures exercise finite graphs. Provider selection across external capabilities and general dependency recovery need separate evaluation.',
  tool_execution: 'Exercises local operations with controlled records, edges, literals, or strings. Binding firings measure use of a native primitive. They do not enumerate its internal branches or establish open-world data coverage.',
  effect_verification: 'Checks successful transformations against complete source/output span mappings and producer evidence, and checks eligible answer projections against their complete result value and requested shape. Empty output is valid without an applicable successful result; successful reshape results require span verification output. These checks establish declared physical effects, not unrestricted English intent.',
  result_to_reply: 'Selects reply shapes, comparisons, and typed statuses from result wires. Fixtures cover declared joins and fallback cases. General claim synthesis and coverage of all combinations of partial evidence need separate evaluation.',
  realization: 'Renders controlled templates from typed data. These fixtures measure exact surface output for their bindings. Free-form composition, multilingual quality, and usability need separate evaluation.',
  session_export: 'Exports the public text and producing evidence of eligible artifacts for the next turn. An empty export is valid when the reply provides no eligible artifact.',
};

const failureStatuses = new Set([
  'answer_format_unmet', 'unsupported', 'missing', 'ambiguous', 'unavailable', 'incomplete', 'partial', 'invalid', 'limit',
  'division_by_zero', 'sequence_no_model', 'sequence_missing_data', 'practice_unsupported',
  'extract_short', 'extract_invalid', 'extract_limit', 'extract_empty',
]);

function graphDeclaration(rule, source) {
  const selectors = [...rule.when, ...rule.unless, ...(rule.collect ?? [])];
  const outputs = [...rule.emit, ...rule.update];
  const operations = new Set(selectors.flatMap(({ fields }) => fields.flatMap(({ operator, slot }) => {
    const virtual = /^(count\.field\.var|field\.var|first|last|count|all|rest|next|fold|length)\./u.exec(slot)?.[1];
    return virtual ? [operator, virtual] : [operator];
  })));
  for (const { fields } of outputs) {
    for (const { slot } of fields) {
      const projection = /^(ref|refs|string|words)\./u.exec(slot)?.[1];
      if (projection) operations.add(projection);
    }
  }
  if (rule.when.length > 1) operations.add('join');
  if (rule.unless.length) operations.add('unless');
  if (rule.collect?.length) operations.add('collect');
  if (rule.emit.length) operations.add('emit');
  if (rule.update.length) operations.add('update');
  if (rule.consume.length) operations.add('consume');
  return {
    id: rule.id, source, kind: 'graph rule', stratum: rule.stage,
    reads: unique([...rule.when, ...(rule.collect ?? [])].map(({ type }) => type)),
    guards: unique(rule.unless.map(({ type }) => type)),
    writes: unique(outputs.map(({ type }) => type)),
    operators: unique(operations),
  };
}

function declarations(stage, registry) {
  const graph = stage.interfaceName === 'graph_rewrite';
  const rules = graph ? stage.ruleWorlds.flatMap((path) => {
    const source = 'stages/' + path;
    return parseGraphRules(readWorld(source)).map((rule) => graphDeclaration(rule, source));
  }) : [];
  const bindings = [...(graph ? [] : stage.ruleWorlds), ...stage.bindingWorlds].flatMap((path) => {
    const source = 'stages/' + path;
    return parseSop(readWorld(source)).map((wire) => {
      const input = attrFirst(wire, 'type');
      if (!registry.has(input)) throw new Error(`Unregistered inventory binding ${wire.id}`);
      return {
        id: wire.id, source, kind: 'native binding', activationType: input,
        primitive: attrFirst(wire, 'primitive'),
      };
    });
  });
  return [...rules, ...bindings];
}

function newMeasurement() {
  return { activations: 0, direct: 0, usesDefault: 0, cases: new Set(), families: new Set(), writeTypes: new Set() };
}

function observe(measurement, { witnesses, writes }, fixture, defaultIds) {
  measurement.activations++;
  if (witnesses.some((id) => defaultIds.has(id))) measurement.usesDefault++;
  else measurement.direct++;
  measurement.cases.add(fixture.id);
  measurement.families.add(fixture.family ?? fixture.id);
  for (const { type } of writes) measurement.writeTypes.add(type);
}

function serialise(measurement) {
  return {
    ...measurement, cases: unique(measurement.cases), families: unique(measurement.families),
    writeTypes: unique(measurement.writeTypes),
  };
}

function familySummary() {
  return { cases: 0, passing: 0, expectsEmpty: 0, assertsAbsent: 0, negativeStatus: 0, interrupted: 0 };
}

function countFamily(group, fixture, result) {
  group.cases++;
  if (!result.passed) return;
  group.passing++;
  const expected = parseSop(fixture.expected);
  if (expected.length === 0) group.expectsEmpty++;
  if (Object.values(fixture.absent ?? {}).some((fields) => fields.length > 0)) group.assertsAbsent++;
  if (expected.some((wire) => failureStatuses.has(attrFirst(wire, 'status') ?? attrFirst(wire, 'result')))) group.negativeStatus++;
  if (result.expectedStatus !== 'quiescent') group.interrupted++;
}

function layerRow(compiled, fixtures, runStageCase) {
  const { stage, defaults, registry, limits, fingerprint } = compiled;
  const configured = declarations(stage, registry);
  const measurements = new Map(configured.map(({ id }) => [id, newMeasurement()]));
  if (measurements.size !== configured.length) throw new Error(`Duplicate declaration ID in ${stage.name}`);
  const bindingIds = new Map(configured.filter(({ kind }) => kind === 'native binding')
    .map(({ activationType, id }) => [activationType, id]));
  const families = new Map();
  const failures = [];
  for (const fixture of fixtures) {
    const result = runStageCase(fixture, { captureExecution: true });
    const family = result.family;
    if (!families.has(family)) families.set(family, familySummary());
    countFamily(families.get(family), fixture, result);
    if (!result.passed) {
      failures.push({ case: fixture.id, error: result.error });
      continue;
    }
    const defaultIds = new Set(result.defaultIds);
    for (const { firings } of result.execution.waves) {
      for (const firing of firings) {
        if (firing.type === stage.entry) {
          for (const { rule, witnesses, produced } of firing.evidence ?? []) {
            const measurement = measurements.get(rule);
            if (!measurement) throw new Error(`Unknown graph rule in fixture evidence: ${rule}`);
            observe(measurement, { witnesses, writes: produced }, fixture, defaultIds);
          }
        } else {
          const measurement = measurements.get(bindingIds.get(firing.type));
          if (!measurement) throw new Error(`Unknown native action in fixture evidence: ${firing.type}`);
          observe(measurement, {
            witnesses: firing.inputs, writes: [...firing.patch.add, ...firing.patch.rewrite],
          }, fixture, defaultIds);
        }
      }
    }
  }

  return {
    name: stage.name, interface: stage.interfaceName, after: stage.after,
    inputSchema: stage.inputSchema, outputSchema: stage.outputSchema,
    inputTypes: unique(stage.inputTypes), outputTypes: unique(stage.outputTypes),
    internalTypes: unique(stage.internalTypes), consumeTypes: unique(stage.consumeTypes),
    ruleWorlds: stage.ruleWorlds, bindingWorlds: stage.bindingWorlds, contextWorlds: stage.contextWorlds,
    preferenceWorld: stage.preferenceWorld, defaults: defaults.map(({ id, type }) => ({ id, type })), limits,
    fingerprint, fixtureDigest: digest(fixtures), fixtures: fixtures.length, failures,
    families: Object.fromEntries([...families.entries()].sort(([a], [b]) => a.localeCompare(b))),
    declarations: configured.map((declaration) => ({ ...declaration, measured: serialise(measurements.get(declaration.id)) })),
  };
}

export function buildLayerCoverage(fixtures = cases) {
  const { program } = compileWireProgram(null);
  const stages = new Set(program.map(({ stage }) => stage.name));
  for (const fixture of fixtures) {
    if (!stages.has(fixture.stage)) throw new Error(`Unknown fixture stage ${fixture.stage}`);
  }
  const runStageCase = createStageCaseRunner();
  return {
    layers: program.map(compiled => layerRow(compiled,
      fixtures.filter(({ stage }) => stage === compiled.stage.name), runStageCase)),
  };
}

const code = (value) => '`' + value + '`';
const codes = (values) => values.length ? values.map(code).join(', ') : '—';
const table = (columns, rows) => [
  '| ' + columns.join(' | ') + ' |',
  '| ' + columns.map(() => '---').join(' | ') + ' |',
  ...rows.map((row) => '| ' + row.join(' | ') + ' |'),
].join('\n');

function layerMarkdown(layer) {
  const graphRows = layer.declarations.filter(({ kind }) => kind === 'graph rule').map((rule) => [
    code(rule.id), code(rule.source), rule.stratum, codes(rule.reads), codes(rule.guards), codes(rule.writes),
    codes(rule.operators), rule.measured.cases.length, rule.measured.activations,
    rule.measured.direct, rule.measured.usesDefault,
  ]);
  const nativeRows = layer.declarations.filter(({ kind }) => kind === 'native binding').map((binding) => [
    code(binding.id), code(binding.source), code(binding.primitive), code(binding.activationType),
    codes(binding.measured.writeTypes), binding.measured.cases.length, binding.measured.activations,
    binding.measured.direct, binding.measured.usesDefault,
  ]);
  const familyRows = Object.entries(layer.families).map(([family, count]) => [
    code(family), count.passing + '/' + count.cases, count.expectsEmpty, count.assertsAbsent,
    count.negativeStatus, count.interrupted,
    codes(layer.declarations.filter(({ measured }) => measured.families.includes(family)).map(({ id }) => id)),
  ]);
  return [
    '## ' + code(layer.name),
    layerScope[layer.name],
    table(['Signature', 'Declared semantic wire types'], [
      ['Input ' + code(layer.inputSchema), codes(layer.inputTypes)],
      ['Internal', codes(layer.internalTypes)],
      ['Output ' + code(layer.outputSchema), codes(layer.outputTypes)],
      ['Consumable', codes(layer.consumeTypes)],
    ]),
    'Default worlds ' + codes(['preferences/' + layer.preferenceWorld, ...layer.contextWorlds])
      + '. Default wire types ' + codes(unique(layer.defaults.map(({ type }) => type))) + '.',
    graphRows.length ? table(['Graph rule', 'Source within knowledge', 'Stratum', 'Reads', 'Negative guards',
      'Writes', 'Operators', 'Cases', 'Firings', 'Direct', 'Default'], graphRows) : '',
    nativeRows.length ? table(['Binding', 'Source within knowledge', 'Native primitive', 'Activation type',
      'Observed writes', 'Cases', 'Firings', 'Direct', 'Default'], nativeRows) : '',
    familyRows.length ? table(['Fixture family', 'Passing cases', 'Empty output', 'Absent fields',
      'Negative status', 'Interrupted', 'Observed declarations'], familyRows) : 'No fixture families evaluated.',
  ].filter(Boolean).join('\n\n');
}

export function formatLayerCoverage({ layers }) {
  const summary = layers.map((layer) => {
    const count = (predicate) => layer.declarations.filter(predicate).length;
    return [
      code(layer.name), code(layer.interface), layer.fixtures - layer.failures.length + '/' + layer.fixtures,
      Object.keys(layer.families).length, count((item) => item.kind === 'graph rule'),
      count((item) => item.kind === 'native binding'), count((item) => item.measured.activations > 0),
      count((item) => item.measured.activations === 0),
    ];
  });
  return [
    '# Layer coverage inventory',
    'Generated from the production wire program and the deterministic intermediate fixture corpus. Run `npm run eval:coverage -- --write` to regenerate this page.',
    table(['Layer', 'Interface', 'Passing fixtures', 'Families', 'Graph rules', 'Native bindings',
      'Observed declarations', 'Unmeasured declarations'], summary),
    '## Reading the matrix',
    'A declaration is a graph rule or native binding loaded by the production compiler. Wire types describe the semantic data crossing a layer. Graph operators match, join, collect, emit, change, or consume those facts. Native primitives execute an activation type. Their write columns show types that were actually observed, including published evidence.',
    'A graph firing is a recorded state-changing activation in the graph evidence, and a native firing is a scheduled primitive activation. Cases count distinct passing fixtures that observed a declaration. A zero means that this corpus supplies no recorded firing for that declaration. Matches that produced no state change and failed guards are not recorded as firings.',
    'Default firings directly cite at least one input from a configured preference or context world. Direct firings cite no such input. A direct firing can still depend on an earlier fact derived from defaults. Neither column establishes counterfactual necessity.',
    'Family rows show assertions from passing fixtures. Empty output, absent fields, selected negative status, and expected interruption are separate observations and can overlap. The figures establish that a fixture checked those outcomes. They do not assign a prevented firing to a particular guard. A positive firing also leaves other branches and combinations unmeasured.',
    '## Comparing revisions',
    'Run `npm run eval:coverage -- --json` at both revisions and compare the JSON by layer and declaration ID. The fixture digest records the ordered stage fixture definitions, and the program fingerprint records the compiled declaration and world inputs. A changed fixture digest means raw counts are not directly comparable. To isolate a program change, run both revisions against the same fixture corpus and compare observed declarations, families, and path counts. For reader or dialogue coverage, use separate live and frozen-reader evaluations.',
    ...layers.map(layerMarkdown),
  ].join('\n\n') + '\n';
}

function main(args) {
  if (args.length > 1 || (args.length && !['--json', '--write', '--check'].includes(args[0]))) {
    throw new Error('Usage: node eval/stages/coverage.mjs [--json | --write | --check]');
  }
  const coverage = buildLayerCoverage();
  const failures = coverage.layers.flatMap((layer) => layer.failures);
  if (failures.length) {
    for (const { error } of failures) console.error(error);
    process.exitCode = 1;
  }
  const markdown = formatLayerCoverage(coverage);
  switch (args[0]) {
    case '--json': process.stdout.write(JSON.stringify(coverage, null, 2) + '\n'); break;
    case '--write': if (!failures.length) writeFileSync(destination, markdown); break;
    case '--check':
      if (readFileSync(destination, 'utf8') !== markdown) {
        throw new Error('Stale coverage document. Run npm run eval:coverage -- --write.');
      }
      break;
    default: process.stdout.write(markdown);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
