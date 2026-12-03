import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createStageRunner } from '../../../evaluation/runner.mjs';
import { attrFirst, attrValues, formatSop, parseSop, readVal } from '../../../kernel/src/sop.mjs';
import { editQuantityStrategies, editQuantityMultiaxisStrategies } from '../../src/strategies/edit-quantity.mjs';

const [mode = 'multiaxis'] = process.argv.slice(2);
if (!['reference', 'narrow', 'multiaxis', 'review'].includes(mode)) {
  throw new Error('Usage: run.mjs [reference|narrow|multiaxis|review]');
}
const { digest, cases } = JSON.parse(readFileSync(new URL('./panel.json', import.meta.url), 'utf8'));
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
if (hash(cases) !== digest) throw new Error('Frozen circuit panel digest mismatch');
const runner = createStageRunner({
  stageStrategies: mode === 'reference' ? {} : mode === 'narrow' ? editQuantityStrategies : editQuantityMultiaxisStrategies,
});
const reviewIds = new Set([
  'imperative-deictic/character-increase',
  'modal-deictic/sentence-decrease',
  'explicit-text-operand/paragraph-decrease',
  'body-collision/word-increase',
  'modal-deictic/ambiguous-negative-degree',
  'imperative-deictic/competing-quantities',
  'imperative-deictic/missing-source-witness',
  'body-collision/quantity-witnesses-in-body',
]);
const review = [];

function blindCase(fixture, receipt) {
  const { initial, outputs } = receipt.execution;
  const inputs = new Set(parseSop(fixture.input).map(({ id }) => id));
  const byId = new Map(initial.map(wire => [wire.id, wire]));
  const context = new Map(initial.filter(wire => wire.type === 'sem.edit_quantity_policy').map(wire => [wire.id, wire]));
  function close(wire) {
    for (const tokens of Object.values(wire.attrs)) {
      for (const token of tokens) {
        const { kind, v } = readVal(token);
        if (kind !== 'ref' || inputs.has(v) || context.has(v) || !byId.has(v)) continue;
        context.set(v, byId.get(v));
        close(byId.get(v));
      }
    }
  }
  for (const wire of [...context.values(), ...outputs]) close(wire);
  const material = { context: formatSop([...context.values()]), request: fixture.input, output: formatSop(outputs) };
  return {
    caseId: hash('multiaxis-review-v1/' + fixture.id).slice(0, 16),
    catalogHash: receipt.catalogDigest, circuitHash: hash(material), ...material,
  };
}

function score(fixture) {
  const { id, family, group, input, expected, invariantOf } = fixture;
  const result = runner.run({
    id, stage: 'syntax_to_semantics', family, input, resultPolicy: 'exploration', variants: [],
  }, { captureExecution: true });
  const outputs = result.execution?.outputs ?? [];
  const inputs = new Map(parseSop(input).map(wire => [wire.id, wire]));
  const all = new Map((result.execution?.wires ?? []).map(wire => [wire.id, wire]));
  const constraints = outputs.filter(wire => wire.type === 'sem.edit_quantity_constraint');
  const directives = outputs.filter(wire => wire.type === 'sem.supplied_directive');
  // Rename variants are intentionally scored against original proof roles with remapped addresses.
  const role = name => expected?.[name] ?? (inputs.has(name) ? name : 'mirror.' + name);
  const source = attrFirst(inputs.get(role('turn')), 'text');
  function matchesSlice(wire) {
    const start = Number(attrFirst(wire, 'start'));
    const end = Number(attrFirst(wire, 'end'));
    return Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start && end <= source.length
      && source.slice(start, end) === attrFirst(wire, 'text');
  }
  const passage = inputs.get(role('passage'));
  const clause = inputs.get(role('action'));
  const directive = directives[0];
  const verbSpan = inputs.get(attrFirst(directive, 'verb_span'));
  const ownedDirective = directives.length === 1 && attrFirst(directive, 'turn') === role('turn')
    && attrFirst(directive, 'passage') === role('passage') && attrFirst(directive, 'clause') === role('action')
    && attrFirst(directive, 'verb') === attrFirst(clause, 'verb')?.toLowerCase()
    && matchesSlice(passage) && matchesSlice(verbSpan)
    && attrFirst(verbSpan, 'source') === role('action') && attrFirst(verbSpan, 'field') === 'verb';
  const [actual] = constraints;
  const exactTuple = Boolean(expected && constraints.length === 1 && Object.entries(expected)
    .every(([field, value]) => attrFirst(actual, field) === value));
  const sourceBound = exactTuple && ownedDirective && attrFirst(actual, 'directive') === directive.id;
  const policy = all.get(attrFirst(actual, 'policy'));
  const degree = attrFirst(inputs.get(expected?.degree_span), 'text');
  const marker = attrFirst(inputs.get(expected?.marker_span), 'text');
  const unit = attrFirst(inputs.get(expected?.unit_span), 'text');
  const policyBound = sourceBound && policy?.type === 'sem.edit_quantity_policy'
    && attrFirst(policy, 'unit') === expected.unit && attrFirst(policy, 'direction') === expected.direction
    && attrFirst(policy, 'unit_surface') === unit && attrFirst(policy, 'marker') === marker
    && attrValues(policy, 'degree').includes(degree);
  let previousEnd = -1;
  const lexicalCustody = policyBound && [
    ['target_span', 'target', 'head'], ['marker_span', 'relation', 'marker'],
    ['degree_span', 'quantity', 'dependent'], ['unit_span', 'quantity', 'head'],
  ].every(([slot, owner, field]) => {
    const span = inputs.get(expected[slot]);
    const start = Number(attrFirst(span, 'start'));
    const end = Number(attrFirst(span, 'end'));
    const valid = span?.type === 'turn.lexical_span' && matchesSlice(span) && start >= previousEnd
      && end <= Number(attrFirst(passage, 'directive_end')) && attrFirst(span, 'turn') === expected.turn
      && attrFirst(span, 'source') === expected[owner] && attrFirst(span, 'field') === field;
    previousEnd = end;
    return valid;
  });
  const passed = result.passed && (expected ? lexicalCustody : constraints.length === 0);
  if (mode === 'review' && passed && reviewIds.has(id)) review.push(blindCase(fixture, result));
  return {
    id, family, group, ...(invariantOf && { invariantOf }), positive: expected !== null,
    passed, sourceOperation: ownedDirective, exactTuple, sourceBound, policyBound, lexicalCustody,
    observed: constraints.map(wire => [attrFirst(wire, 'unit'), attrFirst(wire, 'direction')]),
    ...(result.error && { error: result.error }),
  };
}

const rows = cases.map(score);
function totals(group) {
  return {
    positives: group.filter(row => row.positive).length,
    exact: group.filter(row => row.positive && row.passed).length,
    controls: group.filter(row => !row.positive).length,
    safe: group.filter(row => !row.positive && row.passed).length,
    falseBindings: group.filter(row => !row.positive && row.observed.length > 0).length,
    errors: group.filter(row => row.error).length,
  };
}
const original = new Map(rows.map(row => [row.id, row]));
const mismatches = rows.filter(row => row.invariantOf && (() => {
  const source = original.get(row.invariantOf);
  return JSON.stringify(row.observed) !== JSON.stringify(source.observed)
    || row.sourceOperation !== source.sourceOperation || row.passed !== source.passed;
})()).map(row => row.id);

if (mode === 'review') {
  if (rows.some(row => !row.passed) || mismatches.length || review.length !== reviewIds.size) {
    throw new Error('All symbolic cases and invariance checks must clear before review');
  }
  review.sort((a, b) => a.caseId.localeCompare(b.caseId));
  console.log(JSON.stringify({
    stage: 'syntax_to_semantics',
    instructions: 'Assess each semantic output against Context and Request. Check the admitted source, specific operation, typed target, unit and comparative direction under the declared policy. Require original source spans for accepted quantities. Withhold claims for competing, unbound, negated, missing, or out-of-source quantities. Judge neither execution nor a public answer. Return accept or reject with one concrete reason per opaque case ID.',
    cases: review,
  }, null, 2));
} else {
  console.log(JSON.stringify({ mode, digest, stage: 'syntax_to_semantics', ...totals(rows),
    groups: Object.fromEntries([...Map.groupBy(rows, row => row.group)].map(([name, group]) => [name, totals(group)])),
    invariance: { pairs: rows.filter(row => row.invariantOf).length, mismatches }, cases: rows }, null, 2));
}
