import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { formatSop, parseSop } from '../../kernel/src/sop.mjs';
import { inspect } from '../../../eval/fixtures/description-transfer/run.mjs';

const fact = 'Water circulates between ocean, land, and atmosphere.';
const id = 'independent-stage-fixture';
const recordId = 'fact.' + id + '.1';
const testCase = { id, family: 'scorer', label: 'the water cycle', relation: 'description', records: [fact] };

function specimen({ exactFound = false, choose = exactFound ? 'exact' : 'alternate',
  article = 'the', alternativeRelation = 'description' } = {}) {
  const value = JSON.stringify(fact);
  const chosen = '@' + choose + '.value';
  const replyStatus = choose === 'exact' && !exactFound ? 'missing' : 'found';
  const record = { exact: 'extra.source', alternate: recordId };
  if (exactFound) [record.exact, record.alternate] = [record.alternate, record.exact];
  const literal = article + ' water cycle';
  const recordWire = (kind, label, relation) => '@' + record[kind] + ' kb.record source=description-transfer source_id="'
    + record[kind] + '" label="' + label + '" relation=' + relation + ' value=' + value;
  const outputs = [
    ['syntax_to_plan', [
      '@goal plan.goal source=$question relation=description label="' + literal + '"',
      '@alternative plan.label_alternative goal=$goal nominal=$nominal article="' + article + '" label="water cycle"',
    ]],
    ['plan_refinement', [
      '@exact plan.step goal=$goal method=$method label="' + literal + '" relation=description operation=lookup limit=8',
      '@alternate plan.step goal=$goal method=$method label="water cycle" relation=' + alternativeRelation + ' operation=lookup limit=8',
      '@choice plan.label_choice alternative=$alternative exact=$exact fallback=$alternate',
    ]],
    ['plan_to_tool', ['@original.probe tool.lookup input=$exact', '@alternate.probe tool.lookup input=$alternate']],
    ['tool_execution', [
      '@exact.value tool.result step=$exact label="' + literal + '" relation=description status=' + (exactFound
        ? 'found evidence=$' + record.exact + ' value=' + value : 'missing'),
      '@alternate.value tool.result step=$alternate label="water cycle" relation=' + alternativeRelation + ' status=found evidence=$'
        + record.alternate + ' value=' + value,
      ...(exactFound ? [recordWire('exact', literal, 'description')] : []),
      recordWire('alternate', 'Water cycle', alternativeRelation),
    ]],
    ['result_to_reply', ['@render cnl.render input=$' + chosen.slice(1) + ' input=$template']],
    ['realization', ['@reply chat.reply source=$' + chosen.slice(1) + ' template=$template result='
      + replyStatus + ' text=' + value]],
  ];
  const stages = outputs.map(([name, lines]) => ({ name, outputCount: lines.length, output: lines.join('\n') }));
  const wires = parseSop([
    '@question syntax.clause form=interrogative verb="is" subject=$nominal complement=$what',
    '@what syntax.nominal head="What"',
    '@nominal syntax.nominal head="cycle" dependent="' + article + '" dependent="water"',
    '@other syntax.nominal head="cycle" dependent="the" dependent="water"',
    '@method plan.method operation=lookup limit=8',
    '@template cnl.template status=found pattern="{value}"',
    ...outputs.flatMap(([, lines]) => lines),
    '@receipt.original.probe exec.receipt activation=original.probe operation=tool.lookup scope=tool_execution writes=exact.value'
      + (exactFound ? ' writes=' + record.exact : ''),
    '@receipt.alternate.probe exec.receipt activation=alternate.probe operation=tool.lookup scope=tool_execution writes=alternate.value writes='
      + record.alternate,
    '@receipt.render exec.receipt activation=render operation=cnl.render scope=realization writes=reply',
  ].join('\n'));
  return { circuit: new Circuit(wires), stages, reply: fact, meta: { nluStatus: 'ok', status: replyStatus } };
}

function mutateStage(turn, name, replace) {
  const stage = turn.stages.find((candidate) => candidate.name === name);
  stage.output = formatSop(replace(parseSop(stage.output)));
}

test('scores a proved fallback via the chosen result while preserving exact-first selection', () => {
  assert.equal(inspect(testCase, specimen()).matched, true);
  assert.equal(inspect(testCase, specimen({ exactFound: true })).matched, true);
  const wrong = inspect(testCase, specimen({ exactFound: true, choose: 'alternate' }));
  assert.equal(wrong.matched, false);
  assert.equal(wrong.checks.result, false);
});

test('rejects extra probes without the choice or with borrowed target evidence', () => {
  const detached = specimen();
  mutateStage(detached, 'plan_refinement', (wires) => wires.filter(({ id }) => id !== 'choice'));
  assert.equal(inspect(testCase, detached).checks.refinement, false);
  const wrongTarget = specimen();
  mutateStage(wrongTarget, 'syntax_to_plan', (wires) => wires.map((wire) => wire.id === 'alternative'
    ? { ...wire, attrs: { ...wire.attrs, nominal: ['$other'] } } : wire));
  assert.equal(inspect(testCase, wrongTarget).checks.refinement, false);
});

test('rejects wrong labels, relations, reply references, and failed lookup receipts', () => {
  for (const [field, replacement] of [['label', '"tides"'], ['relation', 'coordinates']]) {
    const wrong = specimen();
    mutateStage(wrong, 'tool_execution', (wires) => wires.map((wire) => wire.id === 'alternate.value'
      ? { ...wire, attrs: { ...wire.attrs, [field]: [replacement] } } : wire));
    const report = inspect(testCase, wrong);
    assert.equal(report.matched, false);
    assert.equal(report.checks.invocation, false);
    assert.equal(report.checks.result, false);
  }

  const wrongRecord = specimen();
  mutateStage(wrongRecord, 'tool_execution', (wires) => wires.map((wire) => wire.id === recordId
    ? { ...wire, attrs: { ...wire.attrs, label: ['"Tides"'] } } : wire));
  assert.equal(inspect(testCase, wrongRecord).checks.provenance, false);

  const wrongReply = specimen();
  mutateStage(wrongReply, 'realization', (wires) => wires.map((wire) => (
    { ...wire, attrs: { ...wire.attrs, source: ['$exact.value'] } }
  )));
  assert.equal(inspect(testCase, wrongReply).matched, false);

  const wrongReceipt = specimen();
  wrongReceipt.circuit.get('receipt.alternate.probe').attrs.writes = ['exact.value', recordId];
  assert.equal(inspect(testCase, wrongReceipt).checks.invocation, false);
});

test('preserves missing and ambiguous checks on one controlled exact probe', () => {
  for (const status of ['missing', 'ambiguous']) {
    const expected = status === 'ambiguous' ? ['One source value.', 'Another source value.'] : [];
    const expectedSources = expected.map((_, i) => 'fact.' + id + '.' + (i + 1));
    const turn = specimen({ choose: 'exact' });
    mutateStage(turn, 'syntax_to_plan', (wires) => wires.filter(({ id }) => id === 'goal'));
    mutateStage(turn, 'plan_refinement', (wires) => wires.filter(({ id }) => id === 'exact'));
    mutateStage(turn, 'plan_to_tool', (wires) => wires.filter(({ id }) => id === 'original.probe'));
    mutateStage(turn, 'tool_execution', (wires) => [
      ...wires.filter(({ id }) => id === 'exact.value').map((wire) => ({
        ...wire, attrs: { ...wire.attrs, status: [status], evidence: expectedSources.map((source) => '$' + source) },
      })),
      ...parseSop(expected.map((value, i) => '@' + expectedSources[i] + ' kb.record label="the water cycle" '
        + 'relation=description source=description-transfer source_id="' + expectedSources[i] + '" value='
        + JSON.stringify(value)).join('\n')),
    ]);
    turn.reply = 'Controlled ' + status + '.';
    turn.meta.status = status;
    turn.circuit.get('template').attrs.status = [status];
    turn.circuit.get('receipt.original.probe').attrs.writes = ['exact.value', ...expectedSources];
    mutateStage(turn, 'realization', (wires) => wires.map((wire) => ({
      ...wire, attrs: { ...wire.attrs, result: [status], text: [JSON.stringify(turn.reply)] },
    })));
    assert.equal(inspect({ ...testCase, records: expected }, turn).matched, true);
  }
});

test('indefinite probes preserve exact description credit and require typed kind evidence', () => {
  const indefinite = { ...testCase, label: 'a water cycle' };
  const options = { exactFound: true, article: 'a', alternativeRelation: 'kind_definition' };
  const correct = inspect(indefinite, specimen(options));
  assert.equal(correct.matched, true);

  const wrongPredicate = inspect(indefinite, specimen({ ...options, alternativeRelation: 'description' }));
  assert.equal(wrongPredicate.matched, false);
  assert.equal(wrongPredicate.checks.refinement, false);

  const wrongEvidence = specimen(options);
  mutateStage(wrongEvidence, 'tool_execution', (wires) => wires.map((wire) => wire.id === 'extra.source'
    ? { ...wire, attrs: { ...wire.attrs, relation: ['description'] } } : wire));
  assert.equal(inspect(indefinite, wrongEvidence).checks.provenance, false);

  const kindOnly = inspect(indefinite, specimen({ ...options, exactFound: false }));
  assert.equal(kindOnly.checks.invocation, true);
  assert.equal(kindOnly.checks.result, false);
  assert.equal(kindOnly.checks.provenance, false);
  assert.equal(kindOnly.matched, false);
});
