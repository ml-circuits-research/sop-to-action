import { fixtureCollection, q, ref, sop, rawWire, wire, allRefs, turnText, defaults, receipt, alter, remove, passage, span } from '../../../evaluation/circuit-fixtures.mjs';
import { parseSop, formatSop } from '../../../kernel/src/sop.mjs';

const { cases, add } = fixtureCollection();

function answerHandoff(content, syntax, kind) {
  const only = ['result', 'phrase'].includes(kind);
  const marker = only || kind === 'number' ? 'with' : 'in';
  const form = only ? (kind === 'phrase' ? 'only the transformed phrase' : 'only the result') : 'one ' + kind;
  const phrase = '@form syntax.nominal head=' + q(kind) + (only
    ? ' dependent="only" dependent="the"' + (kind === 'phrase' ? ' dependent="transformed"' : '')
    : ' dependent="one"');
  const split = content.length + 1;
  const text = content + ' Answer ' + marker + ' ' + form + '.';
  const syntaxWires = parseSop(sop(syntax));
  const verb = JSON.parse(syntaxWires.find(wire => wire.id === 'q').attrs.verb[0]);
  const contentStart = content.indexOf(verb);
  const wordsBefore = position => Array.from(text.slice(0, position).matchAll(/[\p{L}\p{N}_]+/gu)).length;
  const contentSpan = span('content.verb', {
    owner: 'q', field: 'verb', first: wordsBefore(contentStart), start: contentStart, end: contentStart + verb.length, text: verb,
  });
  const answerSpan = span('answer.verb', {
    owner: 'answer', field: 'verb', first: wordsBefore(split), start: split, end: split + 6, text: 'Answer',
  });
  const scope = '@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.' + kind
    + ' region=$region clause=$q content_span=$content.verb nominal=$form presentation_clause=$answer presentation_relation=$edge';
  return sop(turnText(text), syntax, '@answer syntax.clause form=imperative verb="Answer"',
    '@edge syntax.relation from=$answer to=$form marker=' + q(marker), phrase, formatSop([contentSpan, answerSpan]),
    '@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$edge boundary=$answer.verb'
      + ' split=' + split + ' token="Answer" kind=$answer.kind.' + kind + ' policy=$answer.policy span=$answer.verb',
    '@request tool.request_region turn=$turn owner=$answer boundary=$answer.verb split=' + split
      + ' side=before policy=$answer.region.punctuation input=$turn input=$answer input=$answer.verb input=$answer.region.punctuation',
    wire('region', 'tool.request_region_result', { query: '$request', turn: '$turn', owner: '$answer', boundary: '$answer.verb',
      status: 'verified', start: 0, end: split, text: q(text.slice(0, split)) }),
    scope);
}

function lookupEvidence({ label = 'Alder Harbor', relation = 'description', kind = 'sentence', value }) {
  return sop(answerHandoff('What is ' + label + '?', [
    '@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject',
    '@what syntax.nominal head="What"', '@subject syntax.nominal head=' + q(label),
  ], kind),
  wire('goal', 'plan.goal', { source: '$q', relation, label: q(label) }),
  '@method plan.method operation=lookup limit=3',
  wire('step', 'plan.step', { goal: '$goal', method: '$method', operation: 'lookup', limit: 3, relation, label: q(label) }),
  wire('source', 'tool.result', { step: '$step', status: 'found', relation, label: q(label), value: q(value) }));
}

function arithmeticEvidence(expression, value, kind = 'number') {
  const imperative = '@q syntax.clause form=imperative verb="Compute"';
  const [left, operation, right] = expression.split(' ');
  const root = right ? sop(
    wire('left', 'plan.arithmetic_node', { op: 'literal', literal: q(left) }),
    wire('right', 'plan.arithmetic_node', { op: 'literal', literal: q(right) }),
    wire('root', 'plan.arithmetic_node', { op: { '+': 'add', '-': 'subtract', '/': 'divide' }[operation], left: '$left', right: '$right' }),
  ) : wire('root', 'plan.arithmetic_node', { op: 'literal', literal: q(left) });
  return sop(defaults('expression-grammar'), root, answerHandoff('Compute ' + expression + '.', [imperative], kind),
    wire('expression', 'ground.expression', {
      source: '$q', turn: '$turn', input: '$expression.english', text: q(expression), start: 8, end: 8 + expression.length,
      presentation: 'plain',
    }),
    '@goal plan.arithmetic_goal root=$root source=$expression presentation=bare',
    '@step plan.arithmetic_step root=$root goal=$goal presentation=bare',
    '@mapping plan.arithmetic_mapping node=$root value=$source',
    wire('source', 'tool.arithmetic_value', { root: true, status: 'found', value: q(value) }));
}

function textEvidence(payload, value, kind) {
  return sop(answerHandoff('Repeat "' + payload + '".', [
    '@q syntax.clause form=imperative verb="Repeat" complement=$object', '@object syntax.nominal head=' + q(payload),
  ], kind),
  wire('goal', 'plan.text_goal', { source: '$turn', syntax: '$q', mode: 'repeat', text: q(payload) }),
  wire('step', 'plan.text_step', { goal: '$goal', mode: 'repeat', text: q(payload) }),
  wire('source', 'tool.text_result', { step: '$step', status: 'found', value: q(value) }));
}

function projection(name, family, input, status, value) {
  add('effect_verification', family, name, { input, exact: !status, expected: status
    ? wire('projection', 'tool.answer_projection_result', { source: '$source', status, value: value === undefined ? undefined : q(value) })
    : '', absent: status && status !== 'verified' ? { projection: ['value'] } : undefined });
}

for (const [name, kind, value, status] of [
  ['simple-sentence', 'sentence', 'The eastern channel is narrow.', 'verified'],
  ['single-question', 'sentence', 'Is the gate closed?', 'verified'],
  ['punctuated-quote', 'sentence', 'A sign read “Closed!”', 'verified'],
  ['decimal-inside-sentence', 'sentence', 'The station recorded 3.5 cm of rain.', 'verified'],
  ['sentence-retains-margins', 'sentence', '  The ferry sailed.\t ', 'verified'],
  ['two-sentences-are-not-shortened', 'sentence', 'The ferry sailed. The fog cleared.', 'mismatch'],
  ['fragment-has-no-terminal', 'sentence', 'A waterfront station', 'mismatch'],
  ['newline-separated-sentences', 'sentence', 'The crow landed.\nThe finch left.', 'mismatch'],
  ['semicolon-remains-in-one-sentence', 'sentence', 'The gate opened; the visitors entered.', 'verified'],
  ['quoted-single-word', 'word', '“closed”', 'verified'],
  ['accented-single-word', 'word', 'réouverture', 'verified'],
  ['one-word-with-whitespace', 'word', '\tCedar\n', 'verified'],
  ['one-word-contraction', 'word', "don't", 'verified'],
  ['emoji-plus-word', 'word', '🌿 cedar', 'verified'],
  ['emoji-only-is-not-a-word', 'word', '🌿', 'mismatch'],
  ['multiple-words', 'word', 'Alder Harbor', 'mismatch'],
  ['hyphenated-two-parts', 'word', 'north-west', 'mismatch'],
  ['punctuation-only-is-not-a-word', 'word', '?!', 'mismatch'],
  ['empty-output-is-invalid', 'word', '', 'invalid'],
  ['whitespace-output-is-invalid', 'sentence', ' \n\t', 'invalid'],
  ['bare-output-preserves-line-breaks', 'result', 'Alder\nHarbor', 'verified'],
  ['bare-output-does-not-trim', 'result', '  Alder Harbor  ', 'verified'],
  ['native-source-value-bound', 'result', 'a'.repeat(16001), 'limit'],
]) projection(name, 'lookup-result-projection', lookupEvidence({ kind, value }), status, status === 'verified' ? value : undefined);

for (const [name, expression, value, status, kind] of [
  ['plain-number', '14 + 3', '17', 'verified'],
  ['negative-number', '3 - 10', '-7', 'verified'],
  ['zero-number', '3 - 3', '0', 'verified'],
  ['finite-decimal-number', '1 / 8', '0.125', 'verified'],
  ['reduced-fraction-number', '2 / 3', '2/3', 'verified'],
  ['signed-fraction-number', '-2 / 3', '-2/3', 'verified'],
  ['malformed-zero-denominator', '2 / 3', '2/0', 'mismatch'],
  ['numeric-output-cannot-append-units', '3 + 7', '10 cm', 'mismatch'],
  ['numeric-output-cannot-prepend-label', '3 + 7', 'Result: 10', 'mismatch'],
  ['no-locale-number-separator', '1000', '1,000', 'mismatch'],
  ['bare-numeric-result', '1 / 3', '1/3', 'verified', 'result'],
  ['unlicensed-number-to-word-capability', '1 + 1', '2', undefined, 'word'],
]) projection(name, 'arithmetic-result-projection', arithmeticEvidence(expression, value, kind),
  status, status === 'verified' ? value : undefined);

for (const [name, value, kind, status] of [
  ['opaque-single-word', 'naïve', 'word', 'verified'],
  ['opaque-two-word-mismatch', 'blue fern', 'word', 'mismatch'],
  ['opaque-empty-output-invalid', '', 'word', 'invalid'],
  ['opaque-punctuation-only-mismatch', '...', 'word', 'mismatch'],
  ['opaque-single-sentence', 'The fan stopped.', 'sentence', 'verified'],
  ['opaque-two-sentence-mismatch', 'Wind rose. Then it stopped.', 'sentence', 'mismatch'],
  ['opaque-phrase-preserves-whitespace', '\t a short phrase \n', 'phrase', 'verified'],
  ['opaque-phrase-keeps-internal-separator', 'first; second.\nthird', 'phrase', 'verified'],
  ['opaque-no-number-by-inference', 'two', 'number', 'mismatch'],
  ['opaque-registered-numeric-text', '02', 'number', 'verified'],
]) {
  projection(name, 'text-result-projection', textEvidence(value || 'payload', value, kind),
    status, status === 'verified' ? value : undefined);
}

const lookupProjection = lookupEvidence({ value: 'Alder Harbor lies in a sheltered bay.' });
const arithProjection = arithmeticEvidence('14 + 3', '17');
const opaqueProjection = textEvidence('birch', 'birch', 'word');
for (const [name, input] of [
  ['missing-format-scope', remove(lookupProjection, 'scope')],
  ['owner-and-scope-turns-disagree', alter(lookupProjection, 'scope', { turn: '$other' }) + '\n@other turn.input text="Another request."'],
  ['method-not-a-lookup', alter(lookupProjection, 'method', { operation: 'compare' })],
  ['bound-lookup-step-not-in-projection-capability', sop(alter(lookupProjection, 'step', { bound: '$bound' }),
    '@artifact.goal plan.artifact_goal source=$q object=$subject artifact=description',
    '@bound plan.output_bound goal=$artifact.goal source=$subject unit=sentence min=1 max=1')],
  ['lookup-result-not-found', alter(lookupProjection, 'source', { status: 'missing' })],
  ['lookup-result-points-to-other-step', sop(alter(lookupProjection, 'source', { step: '$other' }),
    '@other plan.step goal=$goal method=$method operation=lookup limit=3 relation=description label="Other Harbor"')],
  ['competing-result-for-same-step', sop(lookupProjection, '@second tool.result step=$step status=found relation=description label="Alder Harbor" value="Other."')],
  ['qualification-lookup-with-right-label', alter(lookupProjection, 'goal', { right_label: q('West Bay') })],
  ['definition-needs-single-evidence', alter(lookupProjection, 'source', { relation: 'kind_definition' })],
  ['undefined-arithmetic-cannot-project', alter(arithProjection, 'source', { status: 'division_by_zero', value: undefined })],
  ['nonroot-arithmetic-cannot-project', alter(arithProjection, 'source', { root: false })],
  ['competing-arithmetic-roots', sop(arithProjection, '@other tool.arithmetic_value root=true status=found value="17"')],
  ['text-goal-and-step-modes-disagree', alter(opaqueProjection, 'step', { mode: 'reverse' })],
  ['text-result-has-no-payload', alter(opaqueProjection, 'source', { value: undefined })],
]) projection(name, 'projection-requires-eligible-proof', input);

function reshapeEvidence(parts, { numbered = false, sourceGap = ' ', tail = '', header, marks, outputPrefix,
  unitPrefix, outputSeparator, suffix = '' } = {}) {
  header ??= numbered ? 'Join this numbered list in a paragraph' : 'Reformat as bullet points';
  unitPrefix ??= numbered ? '' : '- ';
  outputSeparator ??= numbered ? ' ' : '\n';
  outputPrefix ??= '';
  const type = numbered ? 'numbered_line' : 'sentence';
  const layout = numbered ? 'single_paragraph' : 'bullet_lines';
  const count = numbered ? undefined : parts.length;
  const method = 'reshape.method.' + (numbered ? 'paragraph' : 'bullets');
  let body = '';
  let value = outputPrefix;
  const units = [];
  for (const [index, text] of parts.entries()) {
    if (index) {
      body += sourceGap;
      value += outputSeparator;
    }
    if (numbered) body += (index + 1) + (marks?.[index] ?? ')') + ' ';
    value += unitPrefix;
    const sourceStart = header.length + 2 + body.length;
    const outputStart = value.length;
    body += text;
    value += text;
    units.push(rawWire('unit.' + index, 'tool.reshape_unit', {
      source: '$passage', source_start: sourceStart, source_end: sourceStart + text.length,
      output_start: outputStart, output_end: outputStart + text.length, text: q(text),
    }));
  }
  body += tail;
  value += suffix;
  const request = sop(turnText(header + ': ' + body), passage(body, header));
  const execution = sop(defaults('reshape'),
    '@q syntax.clause form=imperative verb="Reformat"',
    wire('goal', 'plan.reshape_goal', { source: '$passage', clause: '$q', input_unit: type, output_layout: layout, count }),
    wire('step', 'plan.reshape_step', { source: '$passage', goal: '$goal', method: ref(method),
      input_unit: type, output_layout: layout, count }),
    wire('call', 'tool.reshape', { input: ['$step', '$goal', '$passage', '$turn', ref(method)] }),
    receipt('call', 'tool_execution', 'tool.reshape', ['result', ...units.map(({ id }) => id)]),
    wire('result', 'tool.reshape_result', {
      invocation: '$call', step: '$step', source: '$passage', status: 'reshape_found', value: q(value), unit: allRefs(units),
    }),
    formatSop(units),
  );
  return { request, execution, units, value, body };
}

function spanMap(name, family, evidence, status, changes = {}) {
  add('effect_verification', family, name, {
    input: changes.input ?? evidence.request, context: changes.context ?? evidence.execution,
    exact: !status, status: changes.stageStatus, withoutDefaults: changes.withoutDefaults,
    expected: status ? wire('verification', 'tool.span_map_result', {
      source: '$passage', result: '$result', status, unit: status === 'verified' ? allRefs(evidence.units) : undefined,
    }) : '',
    absent: status && status !== 'verified' ? { verification: ['unit'] } : undefined,
  });
}

for (const [name, parts, options] of [
  ['one-sentence', ['The fog lifted.']],
  ['multiple-sentences', ['The fog lifted.', 'The ferry departed.', 'The quay cleared.']],
  ['identical-text-distinct-occurrences', ['The bell rang.', 'The bell rang.']],
  ['whitespace-newline-margin', ['Rain fell.', 'The path flooded.'], { sourceGap: '\r\n\t', tail: '\r\n' }],
  ['astral-and-combining-source', ['🦉 Owls flew.', 'Cafe\u0301s closed.'], { header: 'Reformat 🧾 as bullets' }],
  ['nonbreaking-space-in-gap', ['North quay.', 'South quay.'], { sourceGap: '\u00a0' }],
  ['quoted-source-units', ['The board said “OPEN”.', 'No one entered.']],
  ['numbered-parentheses', ['Alder Bay.', 'Cedar Cove.'], { numbered: true, sourceGap: '\n' }],
  ['numbered-periods', ['The first gate.', 'The second gate.'], { numbered: true, sourceGap: '\r\n', marks: ['.', '.'] }],
  ['numbered-tail-newline', ['Mira entered.', 'Nora left.'], { numbered: true, sourceGap: '\r\n', tail: '\n' }],
  ['numbered-one-line', ['First and only item.'], { numbered: true }],
  ['numbered-multidigit-ordinals', Array.from({ length: 12 }, (_, i) => 'Station ' + (i + 1) + '.'), {
    numbered: true, sourceGap: '\n',
  }],
]) spanMap(name, 'span-map-complete-copies', reshapeEvidence(parts, options), 'verified');

const repeatedSpans = reshapeEvidence(['The bell rang.', 'The bell rang.']);
const plainSpans = reshapeEvidence(['🦉 Owls flew.', 'The ferry departed.']);
const numberedSpans = reshapeEvidence(['Cedar.', 'Birch.'], { numbered: true, sourceGap: '\n' });
const alternateBulletStyle = reshapeEvidence(['Quay closed.', 'Use the east gate.'], { unitPrefix: '• ' });
const alternateMapPolicy = alter(defaults('span-map'), 'span.map.bullets', { unit_prefix: q('• ') })
  .replaceAll('span.map.bullets', 'fixture.span.map');
const alternateMap = '@fixture.profile plan.reshape_effect_profile layout=bullet_lines policy=$fixture.span.map';
const alternateMapContext = sop(alternateBulletStyle.execution, remove(alternateMapPolicy, 'span.map.paragraph'), alternateMap);
spanMap('alternate-affix-by-declared-policy', 'span-map-policy-selection', alternateBulletStyle, 'verified', {
  context: alternateMapContext, withoutDefaults: ['reshape.effect_check.bullets'],
});
spanMap('alternate-affix-mismatches-original-policy', 'span-map-policy-selection', alternateBulletStyle, 'invalid');
spanMap('ambiguous-layout-effect-policy', 'span-map-policy-selection', alternateBulletStyle, undefined, {
  context: alternateMapContext, stageStatus: 'contract',
});
spanMap('no-layout-effect-policy', 'span-map-policy-selection', alternateBulletStyle, undefined, {
  withoutDefaults: ['reshape.effect_check.bullets'], stageStatus: 'contract',
});
const getUnit = (evidence, unit, field) => Number(evidence.units[unit].attrs[field][0]);
for (const [name, fixture, changes] of [
  ['receipt-does-not-list-every-unit', plainSpans, ['receipt.call', { writes: ['result', 'unit.0'] }]],
  ['receipt-lists-unrelated-extra-write', plainSpans, ['receipt.call', { writes: ['result', 'unit.0', 'unit.1', 'extra'] }]],
  ['wrong-scope-receipt', plainSpans, ['receipt.call', { scope: 'plan_to_tool' }]],
  ['producer-omits-original-turn', plainSpans, ['call', { input: ['$step', '$goal', '$passage', '$reshape.method.bullets'] }]],
  ['source-occurrence-reused-for-equal-copy', repeatedSpans, ['unit.1', {
    source_start: getUnit(repeatedSpans, 0, 'source_start'), source_end: getUnit(repeatedSpans, 0, 'source_end'),
  }]],
  ['output-occurrence-reused-for-equal-copy', repeatedSpans, ['unit.1', {
    output_start: getUnit(repeatedSpans, 0, 'output_start'), output_end: getUnit(repeatedSpans, 0, 'output_end'),
  }]],
  ['source-inventory-reordered', repeatedSpans, ['result', { unit: ['$unit.1', '$unit.0'] }]],
  ['source-inventory-duplicates-unit', repeatedSpans, ['result', { unit: ['$unit.0', '$unit.0'] }]],
  ['unverified-output-affix', plainSpans, ['result', { value: q(plainSpans.value.replace('- ', '* ')) }]],
  ['trailing-added-output', plainSpans, ['result', { value: q(plainSpans.value + '\nDone.') }]],
  ['source-byte-claim-changed', plainSpans, ['unit.1', { text: q('The ferry arrived.') }]],
  ['source-start-splits-surrogate', plainSpans, ['unit.0', { source_start: getUnit(plainSpans, 0, 'source_start') + 1 }]],
  ['output-start-splits-surrogate', plainSpans, ['unit.0', { output_start: getUnit(plainSpans, 0, 'output_start') + 1 }]],
  ['source-slice-no-longer-matches', plainSpans, ['turn', { text: q('Reformat as bullet points: ' + plainSpans.body.replace('departed', 'returned')) }]],
  ['omitted-nonwhitespace-between-units', reshapeEvidence(['Cedar.', 'Birch.'], { sourceGap: ' [aside] ' }), []],
  ['omitted-nonwhitespace-at-tail', reshapeEvidence(['Cedar.'], { tail: ' and then leave.' }), []],
  ['mixed-numbering-marks', reshapeEvidence(['Cedar.', 'Birch.'], { numbered: true, sourceGap: '\n', marks: [')', '.'] }), []],
  ['missing-line-break-before-ordinal', reshapeEvidence(['Cedar.', 'Birch.'], { numbered: true, sourceGap: ' ' }), []],
  ['ordinal-does-not-match-position', numberedSpans, ['turn', { text: q('Join this numbered list in a paragraph: 1) Cedar.\n3) Birch.') }]],
]) {
  let input = fixture.request;
  let context = fixture.execution;
  if (changes[0] === 'turn') input = alter(input, ...changes);
  else if (changes.length) context = alter(context, ...changes);
  if (name === 'ordinal-does-not-match-position') input = alter(input, 'passage', { text: q('1) Cedar.\n3) Birch.') });
  const missingEffect = name === 'wrong-scope-receipt';
  spanMap(name, 'span-map-rejects-incomplete-custody', fixture, missingEffect ? undefined : 'invalid',
    { input, context, stageStatus: missingEffect ? 'contract' : undefined });
}
spanMap('source-size-bound', 'span-map-resource-boundaries', reshapeEvidence(['x'.repeat(32769)]), 'limit');
spanMap('unit-count-bound', 'span-map-resource-boundaries', reshapeEvidence(Array.from({ length: 129 }, (_, i) => 'Item ' + i + '.'),
  { numbered: true, sourceGap: '\n' }), 'limit');
for (const [name, context] of [
  ['producer-explicitly-failed', alter(plainSpans.execution, 'result', { status: 'reshape_invalid', value: undefined, unit: undefined })],
  ['producer-count-mismatch', alter(plainSpans.execution, 'result', { status: 'reshape_count_mismatch', value: undefined, unit: undefined })],
  ['producer-exceeded-budget', alter(plainSpans.execution, 'result', { status: 'reshape_limit', value: undefined, unit: undefined })],
  ['producer-unsupported', alter(plainSpans.execution, 'result', { status: 'reshape_unsupported', value: undefined, unit: undefined })],
]) spanMap(name, 'span-map-does-not-check-failed-result', plainSpans, undefined, { context });

export { cases };
