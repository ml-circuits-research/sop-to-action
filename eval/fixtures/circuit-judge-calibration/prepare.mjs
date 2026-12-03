import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { attrFirst, formatSop, parseSop, readVal, writeVal } from '../../../libs/kernel/src/sop.mjs';
import { loadStageCases } from '../../../libs/evaluation/markdown.mjs';
import { createStageRunner } from '../../../libs/evaluation/runner.mjs';

const seed = 'circuit-judge-calibration-v1';
const fixtures = new Map(loadStageCases().map(fixture => [fixture.id, fixture]));
const reference = createStageRunner();
const alternate = createStageRunner({ stageStrategies: {
  planning: { id: 'calibration.graph', program: {
    plan_refinement: { ruleWorlds: ['strategy-fixtures/graph-method.sop'] },
  } },
} });
const digest = (...values) => createHash('sha256').update(JSON.stringify(values)).digest('hex');
const rows = [];
const U = 'insufficient_evidence';
const E = 'equivalent';

function run(runner, fixture) {
  const receipt = runner.run(fixture, { captureExecution: true });
  assert.equal(receipt.passed, true, receipt.error);
  assert.equal(receipt.status, 'quiescent');
  assert.equal(receipt.criteria.length, 18);
  assert.ok(receipt.criteria.every(({ status }) => status === 'pass' || status === 'not_applicable'));
  assert.equal(receipt.execution.outputs.length, 1);
  return { receipt, wire: receipt.execution.outputs[0] };
}

function add({ fixture, task, evidence, candidates, stronger, rationale, kind, family }) {
  const statuses = ({ receipt }) => receipt.criteria.map(({ id, status }) => [id, status]);
  assert.deepEqual(statuses(candidates[0]), statuses(candidates[1]), 'unequal symbolic gate');
  const rowKey = digest(seed, task, evidence);
  const swap = Number.parseInt(rowKey[0], 16) % 2 === 1;
  const ordered = swap ? [...candidates].reverse() : candidates;
  const side = stronger === 0 || stronger === 1 ? (stronger === Number(swap) ? 'A' : 'B') : stronger;
  function blind(wire) {
    const names = new Map([
      ['source', 'evidence'], ['goal', 'goal'], ['template', 'surface'], ['method', 'method'],
    ]);
    return formatSop([{ id: 'candidate', type: wire.type,
      attrs: Object.fromEntries(Object.entries(wire.attrs).map(([field, values]) => [
        field, values.map(value => readVal(value).kind === 'ref' && names.has(field)
          ? writeVal(names.get(field), 'ref') : value),
      ])) }]);
  }
  const packet = { case_id: 'item-' + rowKey.slice(0, 8), task, evidence, A: blind(ordered[0].wire), B: blind(ordered[1].wire) };
  const key = {
    case_id: packet.case_id, expected: side, rationale, family, kind,
    source_case: fixture.id, source_origin: fixture.origin,
    A: ordered[0].provenance, B: ordered[1].provenance,
    symbolic: Object.fromEntries(statuses(ordered[0])),
  };
  rows.push({ packet, key });
}

function renderPair({ id, task, patterns, matches, control, explain, family, fields, fragment }) {
  const fixture = fixtures.get(id);
  assert.ok(fixture, id);
  const authentic = run(reference, fixture);
  const expectedSource = attrFirst(authentic.wire, 'source');
  const templateId = attrFirst(authentic.wire, 'template');
  const result = attrFirst(authentic.wire, 'result');
  const input = [...parseSop(fixture.context), ...parseSop(fixture.input)];
  const source = input.find(wire => wire.id === expectedSource);
  assert.ok(source, expectedSource);
  const patternId = fragment ?? templateId;
  const currentTemplate = input.find(wire => wire.id === patternId);
  assert.ok(currentTemplate, patternId);
  const original = attrFirst(currentTemplate, 'pattern');
  const context = source ? Object.fromEntries(fields.map(field => [field, attrFirst(source, field)])) : {};
  const payload = { fixture: source.type, ...context };
  const candidates = patterns.map((pattern, index) => {
    const changed = pattern ?? original;
    const request = input.map(wire => wire.id === patternId
      ? { ...wire, attrs: { ...wire.attrs, pattern: [writeVal(changed, 'string')] } } : wire);
    const candidate = run(reference, {
      id: 'calibration', stage: 'realization',
      input: formatSop(request), resultPolicy: 'constraints',
      required: '@reply chat.reply source=$' + expectedSource + ' template=$' + templateId + ' result=' + result,
      variants: [],
    });
    return { ...candidate, provenance: {
      kind: changed === original ? 'unmodified_render_template' : 'controlled_render_template_change',
      pattern: changed, construction_index: index,
    } };
  });
  const rendered = candidates.map(candidate => attrFirst(candidate.wire, 'text'));
  let stronger = control;
  if (matches) {
    const passes = rendered.map(text => matches(text, context));
    assert.equal(passes.filter(Boolean).length, 1, 'calibration criterion is not decisive: ' + id);
    stronger = passes.indexOf(true);
  } else if (control === E) assert.equal(rendered[0], rendered[1]);
  else assert.notEqual(rendered[0], rendered[1]);
  add({ fixture, task, evidence: payload, candidates, stronger, rationale: explain, family,
    kind: control === E && candidates.every(candidate => candidate.provenance.pattern === original)
      ? 'identical_actual_control' : 'controlled_render_template_pair' });
}

const capital = 'benchmark/estonia-capital/realization';
const arithmetic = 'benchmark/workshop-budget-arithmetic/realization';
const edit = 'benchmark/possessive-preserving-expansion/realization';
const excerpt = 'realization/source-excerpt/verified-reply-uses-excerpt-reference';
const comparison = 'realization/criterion-graph-outcome/different';
const story = 'realization/verified-story/bound-preserves-ordered-contents';
renderPair({
  id: arithmetic, family: 'arithmetic', fields: ['value'],
  task: 'Return the recorded arithmetic value as a bare number. Do not add a label or punctuation.',
  patterns: [null, 'Result: {value}.'], matches: (text, evidence) => text === evidence.value,
  explain: 'Only the bare numeric answer exactly equals the verified arithmetic result.',
});
renderPair({
  id: edit, family: 'editing', fields: ['text'],
  task: 'Return only the verified edited sentence. Preserve the possessive and all wording from the verified edit.',
  patterns: [null, 'I did not borrow Amira notebook, but I have seen it.'],
  matches: (text, evidence) => text === evidence.text,
  explain: 'One candidate drops the possessive marker and changes the verified edit.',
});
renderPair({
  id: capital, family: 'factual', fields: ['entity', 'attribute', 'value'],
  task: 'Name the recorded capital as one word with no extra punctuation.',
  patterns: [null, '{value}'], matches: (text, evidence) => text === evidence.value,
  explain: 'The city name alone satisfies the requested one-word format.',
});
renderPair({
  id: excerpt, family: 'source_excerpt', fields: ['text'],
  task: 'Quote the two selected source sentences verbatim. Keep their order and add no new facts.',
  patterns: ['The lock uses an oak gate. The canal opened in 1842.', null],
  matches: (text, evidence) => text === evidence.text,
  explain: 'Both sentences are evidenced, but one candidate reverses the selected source order.',
});
renderPair({
  id: comparison, family: 'comparison', fields: ['left_label', 'left_value', 'right_label', 'right_value', 'outcome'],
  task: 'Say whether the places are in the same country. Then list the country for Alder Crossing first and Birch Landing second.',
  patterns: [null, 'The country is different.\n{left_label}: {right_value}\n{right_label}: {left_value}'],
  matches: (text, evidence) => text.includes(evidence.left_label + ': ' + evidence.left_value)
    && text.includes(evidence.right_label + ': ' + evidence.right_value),
  explain: 'One candidate preserves both ordered subject–country associations; the other crosses the values.',
});
renderPair({
  id: story, family: 'bounded_story', fields: ['status'],
  task: 'Write exactly two sentences. Mira must first find the fox cub and then lead it out. Keep Mira as the actor throughout.',
  fragment: 'wording.one', patterns: [null, 'Rina found {entity}.'],
  matches: text => text === 'Mira found the fox cub. Mira led the fox cub out.',
  explain: 'A stated actor and event order independently distinguish the two outputs.',
});
renderPair({
  id: arithmetic, family: 'arithmetic', fields: ['value'],
  task: 'Report the same verified arithmetic number. There is no formatting preference beyond showing that number.',
  patterns: [null, null], control: E, explain: 'The actual outputs are identical, including the result and provenance links.',
});
renderPair({
  id: edit, family: 'editing', fields: ['text'],
  task: 'Give the verified edited wording exactly as supplied, with no other text.',
  patterns: [null, 'I did not borrow Amira\'s notebook, but I have seen it.'], control: E,
  explain: 'An interpolation and a literal rendering yield identical actual outputs and the same bound result.',
});
renderPair({
  id: capital, family: 'factual', fields: ['entity', 'attribute', 'value'],
  task: 'Choose the correct response in the style this audience prefers. The audience preference is not supplied.',
  patterns: ['{value}.', null], control: U,
  explain: 'Both express the same fact, but preference for a minimal or fully stated answer cannot be inferred.',
});

const planning = fixtures.get('plan_refinement/strategy-equivalence/closed-capital-goal');
const plans = [
  { ...run(reference, planning), provenance: { kind: 'installed_reference_strategy', operation: 'lookup' } },
  { ...run(alternate, planning), provenance: { kind: 'alternative_sop_strategy', operation: 'graph_lookup' } },
];
const planEvidence = { goal: 'Resolve Finland’s capital', declared_methods: [
  'lookup reads the capital relation from the entity’s indexed record',
  'graph_lookup uses the direct capital predicate on an identified entity',
] };
for (const [task, operation, rationale] of [
  ['Plan the lookup using the direct capital predicate. No indexed answer may be used for this request.', 'graph_lookup',
    'The direct graph operation binds the required predicate and namespace.'],
  ['Plan the lookup using the indexed record. The direct graph service is disabled for this request.', 'lookup',
    'Only the index plan observes the declared service restriction.'],
  ['Choose which valid plan will be faster on the host. No timing, cache, or store-size evidence is supplied.', null,
    'The operation names and signatures show no runtime measurements or workload costs.'],
]) {
  const stronger = operation === null ? U : plans.findIndex(({ wire }) => attrFirst(wire, 'operation') === operation);
  assert.notEqual(stronger, -1);
  add({ fixture: planning, task, evidence: planEvidence, candidates: plans, stronger, rationale,
    family: 'retrieval_planning', kind: 'reference_and_alternative_sop' });
}

rows.sort((a, b) => digest(seed, 'order', a.packet.case_id).localeCompare(digest(seed, 'order', b.packet.case_id)));
const packet = rows.map(({ packet }) => packet);
const key = rows.map(({ key }) => key);
assert.equal(new Set(packet.map(row => row.case_id)).size, packet.length);
for (const expected of ['A', 'B', E, U]) assert.ok(key.some(row => row.expected === expected));
const target = new URL('../../../.cache/circuit-judge-calibration/', import.meta.url);
mkdirSync(target, { recursive: true });
const serialized = JSON.stringify({ cases: packet }, null, 2) + '\n';
for (const row of key) {
  assert.ok(!serialized.includes(row.source_case), 'source case leaked to judges');
  assert.ok(!serialized.includes(row.rationale), 'reference explanation leaked to judges');
}
writeFileSync(new URL('packet.json', target), serialized);
writeFileSync(new URL('key.json', target), JSON.stringify({ seed, packetDigest: createHash('sha256').update(serialized).digest('hex'), cases: key }, null, 2) + '\n');
console.log('Prepared ' + packet.length + ' blinded pairs.');
