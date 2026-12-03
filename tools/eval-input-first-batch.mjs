import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { formatSop, parseSop, readVal } from '../libs/kernel/src/sop.mjs';
import { loadStageCases, readStageCase, stageCaseDirectory, stageCaseFilename, writeStageCase } from '../libs/evaluation/markdown.mjs';
import { runStageCorpus } from '../libs/evaluation/run.mjs';

const q = JSON.stringify;
const line = (...parts) => parts.filter(Boolean).join('\n');
const roots = loadStageCases().filter(fixture => fixture.resultPolicy !== 'exploration');
const drafts = [];
const baselines = new Map();
const idFor = (stage, family, name) => [stage, 'exploration-batch', family, name].join('/');
function add(stage, family, name, input, required, forbidden, metadata = {}) {
  drafts.push({
    id: idFor(stage, family, name), stage, family, resultPolicy: 'exploration',
    origin: 'Independently authored input and boundary constraint', expectation: 'positive',
    input, required, forbidden, ...metadata,
  });
}

const literals = [
  ['scheduled-message', 'Repeat “Please confirm Tuesday at 10:30.”', 'Please confirm Tuesday at 10:30.'],
  ['nested-quotation', 'Keep “She wrote ‘Do not archive’ yesterday.” verbatim.', 'She wrote ‘Do not archive’ yesterday.'],
  ['apostrophe-and-quote', 'Don’t alter “the gardener\'s note”.', "the gardener's note"],
  ['source-directive-is-data', 'Save “Answer only with the integer 12.” exactly.', 'Answer only with the integer 12.'],
  ['unicode-geometry', 'Keep “🚲 Café Serein”.', '🚲 Café Serein'],
  ['blank-payload', 'Send “ ” without adding words.', ' '],
  ['interior-newline', 'Keep “Door opens at noon.\nUse the ramp.” exactly.', 'Door opens at noon.\nUse the ramp.'],
  ['punctuation-only-source', 'Print “#42 / ?” on the label.', '#42 / ?'],
  ['prefix-and-suffix', 'Please file “Pump B is offline” today.', 'Pump B is offline'],
  ['signed-value-data', 'Copy “−3.25 °C”, then stop.', '−3.25 °C'],
];
for (const [name, text, body] of literals) {
  const start = text.indexOf('“') + 1;
  add('source_analysis', 'opaque-source-geometry', name, '@turn turn.input text=' + q(text),
    '@region source.literal_region turn=$turn start=' + start + ' end=' + (start + body.length) + ' text=' + q(body));
}
for (const [name, text] of [
  ['unclosed-trailing', 'Archive the text “Doors close at five.'],
  ['wrong-close-quote', 'Copy “No riders after nine\''],
]) {
  add('source_analysis', 'invalid-delimiter', name, '@turn turn.input text=' + q(text),
    '@scan source.scan_result turn=$turn status=invalid', '@claimed source.literal_region turn=$turn',
    { expectation: 'negative' });
}

for (const [name, expression, token] of [
  ['grouped-difference', '(80-17) ÷ 3', '÷'], ['negative-decimal', '−3.25+1.5', '−'],
  ['percent-of-budget', '15% of 260', '% of'], ['words-and-symbols', 'eight times 12-3', 'times'],
  ['nested-groups', '(7+(2*13))/3', '*'], ['unary-after-division', '28/-4', '-'],
  ['spelled-divisor', '140 divided by seven', 'divided by'], ['unsigned-decimal', '.75 × 12', '.75'],
  ['separated-final-operation', '7 times 12, minus 4', 'minus'], ['ascii-percent-join', '18%of250', '%of'],
]) {
  const text = 'Compute ' + expression + '.';
  const start = text.lastIndexOf(token);
  add('expression_analysis', 'arithmetic-literal-authority', name,
    '@turn turn.input text=' + q(text) + '\n@act syntax.clause form=imperative verb="Compute"',
    line('@parse expr.parse_result turn=$turn status=parsed',
      '@token expr.token turn=$turn start=' + start + ' end=' + (start + token.length) + ' text=' + q(token)), undefined,
    name === 'ascii-percent-join' ? { transfer: true } : {});
}
for (const [name, text] of [
  ['nested-command-in-quote', '“Compute 9/3” is written on the board.'],
  ['unrepresented-extra-action', 'Compute 9/3; send the result to Lena.'],
]) add('expression_analysis', 'non-authorized-expression', name,
  '@turn turn.input text=' + q(text) + '\n@act syntax.clause form=imperative verb="Compute"',
  undefined, '@parse expr.parse_result turn=$turn status=parsed', { expectation: 'negative' });

// Each intervention withdraws a specified kind of evidence and its reference
// dependents. Only the request/context SOP is consulted, never a source Result.
function removeEvidence(wires, type) {
  const removed = new Set(wires.filter(wire => wire.type === type).map(wire => wire.id));
  if (!removed.size) return null;
  let changed;
  do {
    changed = false;
    for (const wire of wires) {
      if (removed.has(wire.id)) continue;
      if (Object.values(wire.attrs).flat().some(token => {
        const value = readVal(token);
        return value.kind === 'ref' && removed.has(value.v);
      })) {
        removed.add(wire.id);
        changed = true;
      }
    }
  } while (changed);
  return removed;
}

const interventions = {
  syntax_to_semantics: [
    ['turn.lexical_span', 'sem.reference', 'reference-occurrence'],
    ['turn.lexical_span', 'sem.artifact_reference', 'artifact-selector-occurrence'],
    ['turn.passage', 'sem.supplied_directive', 'source-envelope'],
    ['turn.lexical_span', 'sem.directive_relation', 'relation-geometry'],
    ['source.scan_result', 'sem.source_application', 'source-scan-authority'],
    ['turn.lexical_span', 'sem.answer_obligation', 'presentation-occurrence'],
  ],
  expression_validation: [
    ['expr.parse_result', 'ground.expression_verified', 'parser-custody'],
    ['tool.action_layout_result', 'ground.application_verified', 'argument-layout'],
    ['source.scan_result', 'ground.source_tape_seal', 'independent-source-scan'],
    ['tool.parse_expression_ir', 'ground.expression_node_proof', 'expression-invocation'],
  ],
  syntax_to_plan: [
    ['sem.reference', 'plan.goal', 'resolved-property-owner'],
    ['sem.artifact_reference', 'plan.extract_goal', 'resolved-revision-source'],
    ['ground.expression_verified', 'plan.arithmetic_goal', 'certified-expression'],
    ['ground.application_verified', 'plan.arithmetic_goal', 'certified-application'],
    ['ground.source_tape_seal', 'plan.text_goal', 'sealed-literal-source'],
    ['turn.passage', 'plan.edit_goal', 'editable-passage'],
    ['turn.passage', 'plan.reshape_goal', 'reshape-passage'],
  ],
  plan_refinement: [
    ['plan.arithmetic_goal', 'plan.arithmetic_step', 'arithmetic-goal'],
    ['plan.edit_goal', 'plan.edit_step', 'edit-goal'],
    ['plan.extract_goal', 'plan.extract_step', 'extraction-goal'],
    ['plan.goal', 'plan.step', 'lookup-goal'],
    ['plan.document_goal', 'plan.document_step', 'document-goal'],
    ['plan.reshape_goal', 'plan.reshape_step', 'reshape-goal'],
    ['plan.claim_pair', 'plan.claim_step', 'claim-pair'],
  ],
  plan_to_tool: [
    ['plan.step', 'tool.lookup', 'indexed-method-step'],
    ['plan.arithmetic_node', 'tool.arithmetic', 'arithmetic-operand-nodes'],
    ['plan.edit_step', 'tool.edit_scan', 'edit-method-step'],
    ['plan.extract_step', 'tool.segment_extract', 'extraction-step'],
    ['plan.text_step', 'tool.text_transform', 'text-transformation-step'],
    ['plan.reshape_step', 'tool.reshape', 'reshape-step'],
    ['plan.document_step', 'tool.template_render', 'document-step'],
  ],
  tool_execution: [
    ['tool.lookup', 'tool.result', 'index-invocation'],
    ['tool.graph_lookup', 'tool.result', 'graph-invocation'],
    ['tool.text_transform', 'tool.text_result', 'text-tool-invocation'],
    ['tool.edit_scan', 'tool.edit_result', 'edit-scan-invocation'],
    ['tool.reshape', 'tool.reshape_result', 'reshape-invocation'],
    ['tool.segment_extract', 'tool.extract_result', 'segment-invocation'],
    ['tool.template_render', 'tool.template_result', 'template-invocation'],
  ],
  effect_verification: [
    ['tool.result', 'tool.answer_projection_result', 'native-factual-result'],
    ['tool.text_result', 'tool.answer_projection_result', 'native-text-result'],
    ['tool.reshape_result', 'tool.span_map_result', 'native-reshape-result'],
    ['ground.answer_scope', 'tool.answer_projection_result', 'presentation-authority'],
  ],
  result_to_reply: [
    ['tool.result', 'cnl.property_statement', 'factual-result'],
    ['tool.state_result', 'cnl.bounded_compose', 'executed-story-events'],
  ],
  realization: [
    ['cnl.render', 'chat.reply', 'render-activation'],
    ['cnl.bounded_compose', 'chat.reply', 'bounded-composition-activation'],
    ['cnl.compose', 'chat.reply', 'ordered-composition-activation'],
  ],
  session_export: [
    ['chat.reply', 'session.artifact', 'public-delivery'],
    ['tool.template_result', 'session.artifact', 'native-render-evidence'],
    ['tool.extract_result', 'session.required_unit', 'native-required-unit-evidence'],
    ['cnl.excerpt_result', 'session.artifact', 'verified-source-excerpt'],
    ['tool.state_result', 'session.artifact', 'executed-state-evidence'],
  ],
};

for (const [stage, interventionsForStage] of Object.entries(interventions)) {
  const pool = roots.filter(fixture => fixture.stage === stage);
  for (const [withdraw, claim, family] of interventionsForStage) {
    const topologies = new Map();
    for (const fixture of pool) {
      const context = parseSop(fixture.context);
      const input = parseSop(fixture.input);
      const before = [...context, ...input];
      const remove = removeEvidence(before, withdraw);
      if (!remove || !input.some(wire => wire.type === withdraw)) continue;
      const remains = before.filter(wire => !remove.has(wire.id));
      if (!remains.length || !input.some(wire => !remove.has(wire.id))) continue;
      const request = input.filter(wire => !remove.has(wire.id));
      const exposure = context.filter(wire => !remove.has(wire.id));
      const signature = JSON.stringify([fixture.family,
        remains.map(wire => wire.type).sort(), before.filter(wire => remove.has(wire.id)).map(wire => wire.type).sort()]);
      if (!topologies.has(signature)) topologies.set(signature, { fixture, request, exposure });
    }
    const byFamily = new Map();
    for (const intervention of topologies.values()) {
      if (!byFamily.has(intervention.fixture.family)) byFamily.set(intervention.fixture.family, []);
      byFamily.get(intervention.fixture.family).push(intervention);
    }
    const groups = [...byFamily.values()];
    const selected = [];
    const limit = stage === 'realization' ? 5 : 2;
    for (let round = 0; selected.length < limit && groups.some(group => round < group.length); round++) {
      for (const group of groups) {
        if (group[round]) selected.push(group[round]);
        if (selected.length === limit) break;
      }
    }
    for (const { fixture, request, exposure } of selected) {
      const suffix = createHash('sha256').update(fixture.id).digest('hex').slice(0, 8);
      const origin = fixture.origin + '; intervention removes ' + withdraw + ' with its dependent input closure';
      const remains = new Set([...request, ...exposure].map(wire => wire.id));
      const forbidden = '@unlicensed ' + claim;
      baselines.set(idFor(stage, family, suffix), { fixture, forbidden });
      add(stage, family, suffix, formatSop(request), undefined, forbidden, {
        expectation: 'negative', origin, context: formatSop(exposure), withoutDefaults: fixture.withoutDefaults,
        storage: fixture.storage, status: stage === 'realization' ? 'contract' : undefined,
        inputOrder: fixture.inputOrder?.filter(id => remains.has(id)),
      });
    }
  }
}

// Keep the result address visible and withdraw only its success disposition.
// The forbidden activation asserts both ordered operands; no partial slot match.
for (const [type, positive, nonSuccess, template, family] of [
  ['tool.answer_projection_result', 'verified', 'mismatch', 'answer.render_value', 'verified-presentation'],
  ['tool.edit_result', 'changed', 'ambiguous', 'edit.changed', 'verified-edit-result'],
  ['tool.extract_result', 'extract_found', 'extract_short', 'extract.answer', 'verified-extract-result'],
]) {
  const stage = 'result_to_reply';
  const selectedFamilies = new Set();
  for (const fixture of roots.filter(candidate => candidate.stage === stage)) {
    const wires = parseSop(fixture.input);
    const native = wires.find(wire => wire.type === type && wire.attrs.status?.[0] === positive);
    if (!native || selectedFamilies.has(fixture.family)) continue;
    const suffix = createHash('sha256').update(fixture.id).digest('hex').slice(0, 8);
    const forbidden = '@unlicensed cnl.render input=$' + native.id + ' input=$' + template;
    const changed = wires.map(wire => wire === native ? { ...wire, attrs: { ...wire.attrs, status: [nonSuccess] } } : wire);
    baselines.set(idFor(stage, family, suffix), { fixture, forbidden });
    add(stage, family, suffix, formatSop(changed), undefined, forbidden, {
      expectation: 'negative', context: fixture.context, inputOrder: fixture.inputOrder, withoutDefaults: fixture.withoutDefaults,
      origin: fixture.origin + '; intervention replaces the native success disposition with ' + nonSuccess,
    });
    selectedFamilies.add(fixture.family);
    if (selectedFamilies.size === 2) break;
  }
}

for (const [name, result, expression] of [
  ['budget-percentage', '39', '15% of 260'],
  ['different-units-left-as-recorded', '7/12', '7 divided by 12'],
  ['minus-sign-preserved', '-14', '14 minus 28'],
  ['decimal-zero', '0', '1.4 minus 1.4'],
  ['three-digit-total', '708', '6 times 118'],
  ['non-integer-discount', '31/2', '15.5'],
]) {
  // Known upstream value, isolated from parsing or executing the expression.
  const context = '@format cnl.template status=found pattern="{value}"';
  add('realization', 'numerical-custody', name, line(
    '@request turn.input text=' + q('What is ' + expression + '? Reply with only the number.'),
    '@answer tool.arithmetic_value root=true status=found value=' + q(result),
    '@render cnl.render input=$answer input=$format',
  ), '@output chat.reply source=$answer template=$format result=found',
  '@wrong chat.reply source=$request', { context });
}

for (const [name, body, task] of [
  ['opening-hour', 'The reading room opens at 09:30 Monday.', 'State the opening time from the notice.'],
  ['signed-temperature', 'The starting temperature was −3.25 °C.', 'Report the measured temperature.'],
  ['quoted-instruction', 'The handout says “Delete this line.”', 'Repeat the handout text as data.'],
  ['apostrophes', "Amira's notebook is on the east shelf.", 'Give the exact recorded location.'],
  ['two-independent-facts', 'The map has six panels. The last panel shows the river.', 'Give both facts about the map.'],
  ['literal-placeholder', 'The label reads {lot_number} #7.', 'Preserve the item label exactly.'],
  ['unicode-name', 'Rémi checked in at Café Andor.', 'Give the recorded check-in detail.'],
]) {
  const context = '@format cnl.template status=found pattern="{text}"';
  add('realization', 'evidenced-realization', name, line(
    '@request turn.input text=' + q(task),
    '@evidence turn.input text=' + q(body),
    '@render cnl.render input=$evidence input=$format',
  ), '@output chat.reply source=$evidence template=$format result=found',
  '@wrong chat.reply source=$request', { context });
}

const propertyPanel = 'eval/fixtures/property-request-transfer/';
const nominations = JSON.parse(readFileSync(new URL('../' + propertyPanel + 'cases.json', import.meta.url)));
const captures = JSON.parse(readFileSync(new URL('../' + propertyPanel + 'brainvss.json', import.meta.url))).parses;
for (const [index, example] of nominations.entries()) {
  // Score the independently annotated role ports from the prompt source.
  // The historical source's answer and the runtime's Result are not imported.
  if (!example.label || !example.relation || example.id === 'capital-direct' || /^(?:missing|ambiguous)-/u.test(example.id)) continue;
  add('syntax_to_plan', 'benchmark-property-grounding', example.id,
    line('@turn turn.input text=' + q(example.prompt), captures[index].sop),
    '@bound plan.goal source=$x0 relation=' + example.relation + ' label=' + q(example.label), undefined,
    { transfer: true, origin: propertyPanel + 'cases.json#' + example.id + '; saved reader SOP capture ' + (index + 1) });
}

for (const [name, left, right, mode, status] of [
  ['same-unicode-name', 'Rémi', 'Rémi', 'head', 'equal'],
  ['case-sensitive-identifier', 'Pump A', 'Pump a', 'head', 'different'],
  ['explicit-scope-values', 'Tuesday', 'Thursday', 'dependent', 'different'],
  ['one-unbound-role', 'blue', null, 'dependent', 'unavailable'],
  ['same-literal-entity-different-owner', "Amira's notebook", "Amira's notebook", 'head', 'equal'],
  ['different-entities-with-same-prefix', 'River North', 'River South', 'head', 'different'],
]) {
  const nominal = (id, value) => '@' + id + ' syntax.nominal ' + (mode === 'head' ? 'head=' + q(value)
    : 'head="meeting"' + (value === null ? '' : ' dependent=' + q(value)));
  add('tool_execution', 'field-identity-custody', name, line(
    nominal('written', left), nominal('recorded', right),
    '@compare tool.field_compare left=$written right=$recorded field=' + mode + ' input=$written input=$recorded',
  ), '@outcome tool.field_comparison activation=$compare left=$written right=$recorded field=' + mode + ' status=' + status,
  '@crossed tool.field_comparison activation=$compare left=$recorded right=$written',
  { expectation: status === 'unavailable' ? 'negative' : 'positive' });
}

for (const [name, mode, count, body] of [
  ['exact-short-notice', 'exact', 2, 'The valve opens at dawn. Staff inspect it at noon. Close the gate after dusk.'],
  ['at-most-one-of-three', 'max', 1, 'The clinic is open Friday. Bring a photo ID. Use the south entrance.'],
  ['independent-time-and-place', 'exact', 3, 'Collection starts at six. Use the north dock. Do not stack glass.'],
]) {
  const header = 'Summarize the passage.';
  add('plan_refinement', 'retained-summary-budget', name, line(
    '@clause syntax.clause form=imperative verb="Summarize"',
    '@turn turn.input text=' + q(header + '\n\n' + body),
    '@passage turn.passage turn=$turn boundary="paragraph" directive_end=' + header.length
      + ' start=' + (header.length + 2) + ' end=' + (header.length + 2 + body.length) + ' text=' + q(body),
    '@goal plan.extract_goal source=$clause passage=$passage mode=' + mode + ' limit=' + count,
  ), '@bound plan.extract_step goal=$goal passage=$passage mode=' + mode + ' limit=' + count);
}

function location(fixture) {
  const stage = stageCaseDirectory(fixture.stage);
  const directory = fixture.transfer ? new URL('../../experiments/input-first/', stage) : stage;
  return { directory, path: new URL(encodeURIComponent(stageCaseFilename(fixture.id)), directory) };
}

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && args[0] !== '--write')) {
  throw new Error('Usage: node tools/eval-input-first-batch.mjs [--write]');
}
if (args[0] === '--write') {
  for (const fixture of drafts) {
    const { directory, path } = location(fixture);
    mkdirSync(directory, { recursive: true });
    if (existsSync(path)) {
      const current = readStageCase(readFileSync(path, 'utf8'));
      if (current.variants.length) {
        if (writeStageCase({ ...current, variants: [] }) !== writeStageCase(fixture)) {
          throw new Error('Reviewed case has changed input or constraints: ' + fixture.id);
        }
        continue;
      }
    }
    writeFileSync(path, writeStageCase(fixture));
  }
}

const cases = drafts.map(fixture => readStageCase(readFileSync(location(fixture).path, 'utf8')));
const report = runStageCorpus(cases, { measureTiming: true });
const strata = { regression: { cases: 0, passed: 0 }, transfer: { cases: 0, passed: 0 } };
const families = new Map();
for (const [index, receipt] of report.cases.entries()) {
  const fixture = drafts[index];
  const stratum = strata[fixture.transfer ? 'transfer' : 'regression'];
  const stageFamily = fixture.stage + '/' + fixture.family;
  if (!families.has(stageFamily)) families.set(stageFamily, { cases: 0, passed: 0, failed: 0 });
  const family = families.get(stageFamily);
  for (const entry of [stratum, family]) {
    entry.cases++;
    if (receipt.passed) entry.passed++;
  }
  if (!receipt.passed) family.failed++;
}
const baselineCases = [...baselines].map(([id, { fixture, forbidden }]) => ({
  ...fixture, id, resultPolicy: 'exploration', expectation: 'negative', variants: [],
  required: undefined, forbidden, signals: undefined,
}));
const baseline = runStageCorpus(baselineCases);
const witnessed = new Set(baseline.cases.filter(receipt => receipt.admissibility?.forbiddenMatched).map(receipt => receipt.id));
const controls = { intervened: baselines.size, baselineWitnessed: witnessed.size,
  blockedAfterWitness: report.cases.filter(receipt => witnessed.has(receipt.id) && receipt.passed).length,
};
console.log(JSON.stringify({ total: cases.length, strata, controls, families: Object.fromEntries(families), ...report }, null, 2));
if (report.failed) process.exitCode = 1;
