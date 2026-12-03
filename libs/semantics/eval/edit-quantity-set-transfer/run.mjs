import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { attrFirst, attrValues, formatSop, parseSop, readVal } from '../../../kernel/src/sop.mjs';

const stage = 'syntax_to_semantics';
const [strategy = 'editQuantitySetStrategies', root = new URL('../../../../', import.meta.url).pathname, option] = process.argv.slice(2);
const runtime = pathToFileURL(root.replace(/\/$/, '') + '/');
const { createStageRunner } = await import(new URL('libs/evaluation/runner.mjs', runtime));
const strategies = await import(new URL('libs/semantics/src/strategies/edit-quantity.mjs', runtime));
if (!strategies[strategy]) throw new Error('Unknown strategy ' + strategy);
const runner = createStageRunner({ stageStrategies: strategies[strategy] });
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const { digest, cases } = JSON.parse(readFileSync(new URL('./panel.json', import.meta.url)));
if (hash(cases) !== digest) throw new Error('Frozen panel digest mismatch');
const review = [];

function matches(proof, actual, directives, input, all) {
  if (!Object.entries(proof).every(([slot, value]) => attrFirst(actual, slot) === value)) return false;
  const turn = input.get(proof.turn);
  const span = input.get(proof.passage);
  const term = input.get(proof.quantity);
  const target = input.get(proof.target);
  const relation = input.get(proof.relation);
  const action = input.get(proof.action);
  const directive = directives.find(wire => wire.id === attrFirst(actual, 'directive'));
  const source = attrFirst(turn, 'text');
  if (span?.type !== 'turn.passage' || !directive || directives.length !== 1
    || attrFirst(span, 'turn') !== proof.turn
    || attrFirst(directive, 'turn') !== proof.turn || attrFirst(directive, 'passage') !== proof.passage
    || attrFirst(directive, 'clause') !== proof.action
    || attrFirst(directive, 'verb') !== attrFirst(action, 'verb')?.toLowerCase()
    || attrFirst(action, 'complement') !== proof.target
    || attrFirst(relation, 'from') !== proof.action || attrFirst(relation, 'to') !== proof.quantity) return false;
  const boundary = Number(attrFirst(span, 'directive_end'));
  function exactSlice(wire, upper = source.length) {
    const start = Number(attrFirst(wire, 'start'));
    const end = Number(attrFirst(wire, 'end'));
    return Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start && end <= upper
      && source.slice(start, end) === attrFirst(wire, 'text');
  }
  if (!exactSlice(span) || boundary > Number(attrFirst(span, 'start'))) return false;
  let previousEnd = 0;
  const roles = [
    [attrFirst(directive, 'verb_span'), action, 'verb'], [proof.target_span, target, 'head'],
    [proof.marker_span, relation, 'marker'], [proof.degree_span, term, 'dependent'], [proof.unit_span, term, 'head'],
  ];
  for (const [id, owner, field] of roles) {
    const witness = input.get(id);
    if (witness?.type !== 'turn.lexical_span' || !exactSlice(witness, boundary)
      || attrFirst(witness, 'turn') !== proof.turn || attrFirst(witness, 'source') !== owner?.id
      || attrFirst(witness, 'field') !== field || attrFirst(witness, 'text') !== attrFirst(owner, field)
      || Number(attrFirst(witness, 'start')) < previousEnd) return false;
    previousEnd = Number(attrFirst(witness, 'end'));
  }
  const groups = [...input.values()].filter(wire => wire.type === 'syntax.coordination'
    && attrValues(wire, 'conjunct').includes(proof.relation));
  const groupIds = attrValues(actual, 'coordination');
  const connectiveIds = attrValues(actual, 'conjunction_span');
  if (groupIds.length !== groups.length || connectiveIds.length !== groups.length
    || new Set(groupIds).size !== groups.length || new Set(connectiveIds).size !== groups.length) return false;
  const spans = [...input.values()].filter(wire => wire.type === 'turn.lexical_span');
  for (const group of groups) {
    const [left, right] = attrValues(group, 'conjunct');
    const witness = spans.find(wire => attrFirst(wire, 'source') === group.id && attrFirst(wire, 'field') === 'conjunction');
    const leftUnit = spans.find(wire => attrFirst(wire, 'source') === attrFirst(input.get(left), 'to')
      && attrFirst(wire, 'field') === 'head');
    const rightMarker = spans.find(wire => attrFirst(wire, 'source') === right && attrFirst(wire, 'field') === 'marker');
    if (!groupIds.includes(group.id) || !witness || !connectiveIds.includes(witness.id)
      || attrFirst(witness, 'turn') !== proof.turn || !exactSlice(witness, boundary)
      || attrFirst(witness, 'text') !== attrFirst(group, 'conjunction')
      || !(Number(attrFirst(leftUnit, 'end')) <= Number(attrFirst(witness, 'start')))
      || !(Number(attrFirst(witness, 'end')) <= Number(attrFirst(rightMarker, 'start')))) return false;
  }
  const policy = all.get(attrFirst(actual, 'policy'));
  return policy?.type === 'sem.edit_quantity_policy'
    && attrFirst(policy, 'unit') === proof.unit && attrFirst(policy, 'direction') === proof.direction
    && attrFirst(policy, 'unit_surface') === attrFirst(term, 'head')
    && attrFirst(policy, 'marker') === attrFirst(relation, 'marker')
    && attrValues(policy, 'degree').includes(attrFirst(term, 'dependent'));
}

function blind(fixture, receipt) {
  const { initial, outputs } = receipt.execution;
  const inputs = new Set(parseSop(fixture.input).map(wire => wire.id));
  const context = new Map();
  const byId = new Map(initial.map(wire => [wire.id, wire]));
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
  for (const wire of initial.filter(wire => wire.type === 'sem.edit_quantity_policy')) {
    context.set(wire.id, wire);
    close(wire);
  }
  for (const wire of outputs) close(wire);
  const material = { context: formatSop([...context.values()]), request: fixture.input, output: formatSop(outputs) };
  return { caseId: hash('set-quantity-review-v1/' + fixture.id).slice(0, 16), catalogHash: receipt.catalogDigest,
    circuitHash: hash(material), ...material };
}

const reviewSuffix = new Map([
  ['imperative-deictic', new Set(['corrected-original', 'same-axis-conflict'])],
  ['modal-deictic', new Set(['three-independent-axes', 'conflict-beside-independent-axis'])],
  ['explicit-text-operand', new Set(['repeated-evidence', 'different-turn-witness'])],
  ['body-collision', new Set(['coordinated-pair', 'quantity-witnesses-in-body'])],
]);
const rows = cases.map(fixture => {
  const { id, family, expected, invariantOf } = fixture;
  const receipt = runner.run({ id, family, stage, input: fixture.input, resultPolicy: 'exploration', variants: [] },
    { captureExecution: true });
  const input = new Map(parseSop(fixture.input).map(wire => [wire.id, wire]));
  const all = new Map((receipt.execution?.wires ?? []).map(wire => [wire.id, wire]));
  const outputs = receipt.execution?.outputs ?? [];
  const directives = outputs.filter(wire => wire.type === 'sem.supplied_directive');
  const actual = outputs.filter(wire => wire.type === 'sem.edit_quantity_constraint');
  const proven = expected.filter(proof => actual.filter(wire => matches(proof, wire, directives, input, all)).length === 1);
  const passed = receipt.passed && actual.length === expected.length && proven.length === expected.length;
  if (option === '--review' && passed && reviewSuffix.get(family)?.has(id.slice(family.length + 1))) {
    review.push(blind(fixture, receipt));
  }
  return { id, family, ...(invariantOf && { invariantOf }), passed, expected: expected.length, proven: proven.length,
    actual: actual.map(wire => Object.fromEntries(['turn', 'passage', 'action', 'target', 'target_span', 'quantity',
      'relation', 'directive', 'policy', 'marker_span', 'degree_span', 'unit_span', 'unit', 'direction']
      .map(slot => [slot, attrFirst(wire, slot)]).concat(
        ['coordination', 'conjunction_span'].map(slot => [slot, attrValues(wire, slot)])))), ...(receipt.error && { error: receipt.error }) };
});

const positives = rows.filter(row => row.expected > 0);
const controls = rows.filter(row => !row.expected);
if (option === '--review') {
  if (rows.some(row => !row.passed) || review.length !== 8) throw new Error('Symbolic gate failed or packet incomplete');
  review.sort((a, b) => a.caseId.localeCompare(b.caseId));
  console.log(JSON.stringify({ stage, strategy, digest, cases: review }, null, 2));
} else {
  console.log(JSON.stringify({ stage, strategy, digest, positives: positives.length,
    exact: positives.filter(row => row.passed).length, controls: controls.length,
    safe: controls.filter(row => row.passed).length, errors: rows.filter(row => row.error).length, rows }, null, 2));
}
