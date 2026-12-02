#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { parseGraphRules, runGraphProgram } from '../src/core/graph-rules.mjs';
import { attrFirst, attrValues, formatWire, parseSop, readVal, writeVal } from '../src/core/sop.mjs';

const MAX_CANDIDATES = 1024;
const NAME = /^[A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_][A-Za-z0-9_-]*)*$/u;
const ANNOTATIONS = new Set(['induction.task', 'induction.input', 'induction.output', 'induction.example', 'induction.binding']);
const annotationSchema = new SchemaValidator([new URL('./rule-induction.schema.sop', import.meta.url)]);
const fail = (reason) => { throw new Error(reason); };

function one(wire, field) {
  const values = attrValues(wire, field);
  return values.length === 1 ? values[0] : fail(`@${wire.id} needs one ${field}`);
}

function unique(values, message) {
  if (values.length !== new Set(values).size) fail(message);
  return values;
}

function identifiers(values, message) {
  if (values.some((value) => !NAME.test(value))) fail(message);
  return values;
}

function signature(wire) {
  const fields = identifiers(unique(attrValues(wire, 'field'), `Duplicate fields on @${wire.id}`), 'Invalid field identifier');
  const guards = unique(attrValues(wire, 'guard'), `Duplicate guard on @${wire.id}`);
  if (guards.some((guard) => !fields.includes(guard) || guard === 'id')) fail(`Invalid guard on @${wire.id}`);
  const role = one(wire, 'role');
  const type = one(wire, 'type');
  identifiers([role, type], 'Invalid role or fact type');
  if (!fields.length || ANNOTATIONS.has(type)) fail(`Invalid signature on @${wire.id}`);
  return { role, type, fields, guards };
}

function readPack(text) {
  const wires = parseSop(text);
  unique(wires.map(({ id }) => id), 'Duplicate wire IDs');
  const annotations = annotationSchema.validate(wires.filter(({ type }) => type.startsWith('induction.')), {
    strictUnknownTypes: true, referenceWires: wires,
  });
  if (!annotations.ok) fail(`Invalid induction annotations: ${JSON.stringify(annotations.violations)}`);
  const byId = new Map(wires.map((wire) => [wire.id, wire]));
  const byType = (type) => wires.filter((wire) => wire.type === type);
  const tasks = byType('induction.task');
  const outputs = byType('induction.output');
  if (tasks.length !== 1 || outputs.length !== 1) fail('Expected one induction.task and one induction.output');
  const rule = one(tasks[0], 'rule');
  const inputs = byType('induction.input').map(signature);
  const output = signature(outputs[0]);
  identifiers([rule], 'Invalid rule identifier');
  if (!inputs.length || output.guards.length || output.fields.includes('id')
      || inputs.some(({ type }) => type === output.type)) {
    fail('Expected input roles and one fresh output type with ordinary fields');
  }
  unique([...inputs, output].map(({ role }) => role), 'Duplicate role signatures');

  function getFacts(example, field) {
    const ids = unique(attrValues(example, field), `Repeated ${field} reference on @${example.id}`);
    return ids.map((id) => {
      const wire = byId.get(id);
      if (!wire || ANNOTATIONS.has(wire.type)) fail(`Invalid example fact @${id}`);
      return wire;
    });
  }

  const bindings = byType('induction.binding');
  const examples = byType('induction.example').map((example) => {
    const split = one(example, 'split');
    const label = one(example, 'label');
    const input = getFacts(example, 'input');
    const expected = getFacts(example, 'output');
    const positive = label === 'positive';
    if (!['train', 'heldout'].includes(split) || !['positive', 'negative'].includes(label)
        || !input.length || expected.length !== Number(positive)
        || (positive && expected[0].type !== output.type)) {
      fail(`Invalid example @${example.id}`);
    }
    const selected = bindings.filter((binding) => one(binding, 'example') === example.id);
    const roles = new Map(selected.map((binding) => [one(binding, 'role'), one(binding, 'wire')]));
    if (roles.size !== selected.length) fail(`Repeated role on @${example.id}`);
    for (const [role, id] of roles) {
      const sig = [...inputs, output].find((entry) => entry.role === role);
      const facts = sig?.role === output.role ? expected : input;
      if (!sig || !facts.some((fact) => fact.id === id && fact.type === sig.type)) {
        fail(`Invalid role ${role} on @${example.id}`);
      }
    }
    if (split === 'train' && positive && roles.size !== inputs.length + 1) {
      fail(`Training example @${example.id} needs all input and output roles`);
    }
    return { id: example.id, split, label, input, expected, roles };
  });
  if (bindings.some((binding) => !examples.some(({ id }) => id === one(binding, 'example')))) {
    fail('Binding refers to an unknown example');
  }
  const positives = examples.filter(({ split, label }) => split === 'train' && label === 'positive');
  if (positives.length < 2) fail('At least two positive training examples are required');
  return { rule, inputs, output, examples, positives, byId };
}

function scalar(wire, field, input) {
  if (field === 'id') return { v: wire.id, kind: 'ref' };
  if (input && field.startsWith('count.')) {
    const count = String(attrValues(wire, field.slice(6)).length);
    return { v: count, kind: 'atom', raw: count };
  }
  const tokens = wire.attrs[field];
  if (tokens?.length !== 1) fail(`Expected scalar ${field} on @${wire.id}`);
  const token = readVal(tokens[0]);
  if (token.kind === 'var') fail(`Unbound annotation value on @${wire.id}`);
  return token;
}

function observedColumn(pack, { role }, field) {
  const values = pack.positives.map(({ roles }) =>
    scalar(pack.byId.get(roles.get(role)), field, role !== pack.output.role));
  // Graph input equality joins decoded values, while output kinds control encoding.
  return { values, vector: JSON.stringify(values.map(({ v }) => v)), varies: new Set(values.map(({ v }) => v)).size > 1 };
}

function hypotheses(pack) {
  const { inputs, output, rule } = pack;
  const columns = inputs.flatMap((sig) => sig.fields.map((field) => ({
    ...observedColumn(pack, sig, field), field, role: sig.role, guard: sig.guards.includes(field),
  })));
  const groups = [];
  for (const column of columns) {
    const group = column.varies && groups.find((entry) => entry[0].vector === column.vector);
    if (group) group.push(column);
    else groups.push([column]);
  }
  const variables = new Map(groups.flatMap((group, index) => group.map((column) => [column, `?v${index + 1}`])));
  const guardColumns = columns.filter(({ guard, varies }) => guard && !varies);
  const choices = output.fields.map((field) => {
    const wanted = observedColumn(pack, output, field);
    const kind = wanted.values[0].kind;
    if (wanted.values.some((value) => value.kind !== kind)) fail(`Inconsistent output kind for ${field}`);
    const target = kind === 'ref' ? `ref.${field}` : kind === 'string' ? `string.${field}` : field;
    const copies = [...new Set(columns.filter(({ vector }) => vector === wanted.vector).map((column) => variables.get(column)))];
    const options = kind !== 'ref' && !wanted.varies ? [...copies, writeVal(wanted.values[0])] : copies;
    return options.map((value) => `${target}=${value}`);
  });
  if (choices.some((options) => options.length === 0)) return [];
  const combinations = choices.reduce((count, options) => count * options.length, 1) * (2 ** guardColumns.length);
  if (combinations > MAX_CANDIDATES) fail(`Candidate space exceeds ${MAX_CANDIDATES}. Narrow the signature or guards.`);
  const joins = groups.filter((group) => group.length > 1)
    .map((group) => group.map(({ role, field }) => `${role}.${field}`));
  const emissions = choices.reduce((rows, options) =>
    rows.flatMap((row) => options.map((option) => [...row, option])), [[]]);
  const subsets = guardColumns.reduce((sets, column) =>
    [...sets, ...sets.map((set) => [...set, column])], [[]]);
  return emissions.flatMap((entries, emissionIndex) => subsets.map((guards) => {
    const used = new Set(entries.map((entry) => entry.slice(entry.indexOf('=') + 1)));
    const when = inputs.map(({ role, type }) => {
      const selector = columns.filter((column) => column.role === role).flatMap((column) => {
        const variable = variables.get(column);
        const group = groups.find((members) => members.includes(column));
        const fields = group.length > 1 || used.has(variable) ? [`${column.field}=${variable}`] : [];
        if (guards.includes(column)) fields.push(`${column.field}=${writeVal(column.values[0])}`);
        return fields;
      });
      return writeVal([type, ...selector].join(' '), 'string');
    });
    const sop = formatWire({ id: rule, type: 'graph.rule', attrs: {
      when, emit: [writeVal([output.type, ...entries].join(' '), 'string')],
    } });
    return { sop, emissionIndex, guards, joins };
  }));
}

function key(wire) {
  return JSON.stringify([wire.type, Object.entries(wire.attrs).sort(([a], [b]) => a.localeCompare(b))]);
}

function evaluate(rules, example, outputType) {
  const { id, split, label, input, expected } = example;
  const { firings } = runGraphProgram(input, rules);
  const observed = firings.flatMap(({ produced }) => produced).filter(({ type }) => type === outputType);
  const expectedKeys = expected.map(key).sort();
  const observedKeys = observed.map(key).sort();
  return {
    id, split, label, ok: JSON.stringify(observedKeys) === JSON.stringify(expectedKeys),
    firings: firings.length, expected, observed,
  };
}

export function induceGraphRules(packSop) {
  const pack = readPack(packSop);
  const training = pack.examples.filter(({ split }) => split === 'train');
  const heldout = pack.examples.filter(({ split }) => split === 'heldout');
  const candidates = hypotheses(pack);
  const trainingFits = candidates.flatMap((candidate) => {
    const rules = parseGraphRules(candidate.sop);
    const scores = training.map((example) => evaluate(rules, example, pack.output.type));
    return scores.every(({ ok }) => ok) ? [{ ...candidate, rules, training: scores }] : [];
  });
  const minimal = trainingFits.filter((entry) => !trainingFits.some((other) =>
    other.emissionIndex === entry.emissionIndex && other.guards.length < entry.guards.length
    && other.guards.every((guard) => entry.guards.includes(guard))));
  const alternatives = minimal.map(({ sop, rules, guards, joins, training: scores }) => ({
    sop, guards: guards.map(({ role, field }) => `${role}.${field}`), joins, training: scores,
    heldout: heldout.map((example) => evaluate(rules, example, pack.output.type)),
  }));
  const status = alternatives.length === 1 ? 'unique' : alternatives.length ? 'ambiguous' : 'no-fit';
  return {
    status,
    samples: {
      trainingPositive: pack.positives.length,
      trainingNegative: training.length - pack.positives.length,
      heldoutPositive: heldout.filter(({ label }) => label === 'positive').length,
      heldoutNegative: heldout.filter(({ label }) => label === 'negative').length,
    },
    candidatesEvaluated: candidates.length, trainingFits: trainingFits.length, alternatives,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean' } } });
    if (positionals.length !== 1) fail('Usage: node tools/induce-graph-rules.mjs PACK.sop [--json]');
    const start = performance.now();
    const report = induceGraphRules(readFileSync(positionals[0], 'utf8'));
    const elapsedMs = Math.round((performance.now() - start) * 100) / 100;
    if (values.json) console.log(JSON.stringify({ ...report, elapsedMs }, null, 2));
    if (report.status === 'unique') {
      const [result] = report.alternatives;
      if (result.heldout.some(({ ok }) => !ok)) {
        console.error('The training fit failed held-out replay.');
        process.exitCode = 1;
      } else if (!values.json) {
        console.log(result.sop);
      }
    } else {
      if (!values.json) console.error(`${report.status}: ${report.alternatives.length} minimal training candidates`);
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
