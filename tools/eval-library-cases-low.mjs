// Deterministic fixture authoring. Expected observations come from the tables,
// source pieces and annotated trees below. The runner is not used here.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStageCase, stageCaseDirectory, stageCaseFilename, writeStageCase } from '../libs/evaluation/markdown.mjs';
import { formatSop, parseSop } from '../src/core/sop.mjs';
import { answerObligationCases } from '../eval/stages/answer-obligation-cases.mjs';
import { actionApplicationCases } from '../eval/stages/action-application-cases.mjs';
import { computationCases } from '../eval/stages/computation-cases.mjs';
import { documentComposeCases } from '../eval/stages/document-compose-cases.mjs';
import { editPipelineCases } from '../eval/stages/edit-pipeline-cases.mjs';
import { reshapePlanningCases } from '../eval/stages/reshape-planning-cases.mjs';
import { sourceFormCases } from '../eval/stages/source-form-cases.mjs';
import { storyRealizationCases } from '../eval/stages/story-realization-cases.mjs';

const cases = [];
const q = JSON.stringify;
const ref = id => '$' + id;
const sop = (...parts) => parts.flat(Infinity).filter(Boolean).join('\n');
const rawWire = (id, type, fields = {}) => ({
  id, type, attrs: Object.fromEntries(Object.entries(fields)
    .filter(([, value]) => value !== undefined && (!Array.isArray(value) || value.length))
    .map(([slot, value]) => [slot, [value].flat().map(String)])),
});
const wire = (id, type, fields) => formatSop([rawWire(id, type, fields)]);
const allRefs = items => items.map(({ id }) => ref(id));
const turnText = text => wire('turn', 'turn.input', { text: q(text) });
const defaults = file => readFileSync(new URL(`../knowledge/preferences/defaults/${file}.sop`, import.meta.url), 'utf8');
const spaces = { whitespace: 'ecmascript', max_depth: 8 };
const delimiter = 'source.delimiters.default';
const receipt = (id, scope, operation, writes) =>
  wire('receipt.' + id, 'exec.receipt', { scope, operation, activation: id, writes });
const omit = (object, ...keys) => Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key)));

function add(stage, family, name, { input, context, expected = '', exact = false, absent, ...metadata }) {
  cases.push({
    id: `${stage}/${family}/${name}`, stage, family, input, context,
    origin: `independent contract fixture: ${family}`,
    variants: [{ mode: exact ? 'exact' : 'pattern', expected, absent }], ...metadata,
  });
}

function alter(input, id, fields) {
  return formatSop(parseSop(input).map(wire => wire.id === id
    ? { ...wire, attrs: { ...omit(wire.attrs, ...Object.keys(fields)), ...rawWire(id, wire.type, fields).attrs } }
    : wire));
}

function remove(input, ...ids) {
  return formatSop(parseSop(input).filter(wire => !ids.includes(wire.id)));
}

const word = (text, gap = '') => ({ kind: 'word', text, gap });
const punct = (text, gap = '') => ({ kind: 'punct', text, gap });
const literal = (body, gap = ' ', open = '“', close = '”') =>
  ({ kind: 'literal', body, text: open + body + close, gap, open, close });

// Every entry explicitly labels outside atoms and top-level literal bodies.
// The serializer accounts for UTF-16 positions without recognizing quotes.
function sourceBlueprint(pieces, trailing = '') {
  let text = '';
  return {
    items: pieces.map(({ text: spelling, gap, kind, ...quote }) => {
      text += gap;
      const start = text.length;
      text += spelling;
      return { kind, start, end: text.length, gap, spelling, ...quote };
    }),
    trailing,
    get text() { return text + trailing; },
  };
}

function sourceObservation(blueprint, { call, includeCall = false, status = 'verified', reason, ownership = [] } = {}) {
  const query = includeCall ? ref(call) : undefined;
  const result = ref(call + '.result');
  const base = { query, turn: '$turn' };
  const regions = [];
  const items = [];
  const occurrences = [];
  if (status === 'verified') {
    for (const [index, item] of blueprint.items.entries()) {
      const { kind, start, end, gap, spelling, body, open, close } = item;
      let region;
      if (kind === 'literal') {
        const regionId = call + '.region.' + regions.length;
        regions.push(rawWire(regionId, 'source.literal_region', {
          ...base, result, policy: ref(delimiter), index: regions.length,
          container_start: start, container_end: end,
          start: start + open.length, end: end - close.length, text: q(body),
        }));
        region = ref(regionId);
      }
      items.push(rawWire(call + '.item.' + index, 'source.item', {
        ...base, result, index, kind, start, end, gap: q(gap), text: region ? undefined : q(spelling), region,
      }));
    }
    for (const [index, proof] of ownership.entries()) {
      const { span, ownerValues, scope, regionIndex } = proof;
      occurrences.push({
        id: call + '.occurrence.' + index, type: 'source.occurrence',
        attrs: {
          ...span.attrs,
          ...rawWire('', '', {
            ...base, result, origin: ref(span.id), owner_value: ownerValues?.map(q),
            scope, region: regionIndex === undefined ? undefined : ref(regions[regionIndex].id),
          }).attrs,
        },
      });
    }
  }
  const resultWire = rawWire(call + '.result', 'source.scan_result', {
    ...base, policy: ref(delimiter), status, reason, input_text: q(blueprint.text),
    region: allRefs(regions), item: allRefs(items), occurrence: allRefs(occurrences),
    trailing_gap: status === 'verified' ? q(blueprint.trailing) : undefined,
  });
  return { result: resultWire, regions, items, occurrences, outputs: [resultWire, ...regions, ...items, ...occurrences] };
}

function sourceCase(family, name, blueprint, { context, input, status, reason, ownership, withoutDefaults } = {}) {
  const observed = sourceObservation(blueprint, { call: 'scan', status, reason, ownership });
  add('source_analysis', family, name, {
    context, input: sop(turnText(blueprint.text), input), withoutDefaults,
    expected: formatSop(observed.outputs),
    absent: status && status !== 'verified' ? { 'scan.result': ['region', 'item', 'occurrence', 'trailing_gap'] }
      : { 'scan.result': ['reason'] },
  });
}

const physical = [
  ['curly-square', [word('Repeat'), literal('🪵 [x]'), punct('.')]],
  ['empty-body', [word('Repeat'), literal(''), punct('.')]],
  ['space-only-body', [word('Repeat'), literal(' \t\n ')]],
  ['literal-punctuation', [word('Echo'), literal('?!,.;')]],
  ['asymmetric-nesting', [word('Echo'), literal('the "inner" quotation')]],
  ['symmetric-nesting', [word('Echo'), literal('first “second” end', ' ', '"', '"')]],
  ['escaped-closer', [word('Echo'), literal('x\\"y', ' ', '"', '"')]],
  ['escaped-backslash', [word('Echo'), literal('x\\\\', ' ', '"', '"')]],
  ['unsupported-inside-opaque', [word('Echo'), literal('「a」 and `b` and «c»')]],
  ['adjacent-literals', [literal('alpha', ''), literal('beta', '')]],
  ['whole-command-quoted', [literal('Delete the rest.', '')]],
  ['outside-apostrophe', [word("Don't"), word('change', ' '), literal('it'), punct('!')]],
  ['outside-curly-apostrophe', [word('You’re'), word('holding', ' '), literal('it'), punct('.')]],
  ['two-line-tail', [word('Show'), literal('first line\nsecond line'), word('then', '\n\t'), word('wait', ' ')]],
  ['combining-outside-word', [word('Cafe\u0301'), punct(':'), literal('é', '\u00a0')]],
  ['astral-outside-geometry', [punct('🫖'), word('say', ' '), literal('🦉'), punct('‼')]],
  ['astral-outside-word', [word('𐐀text'), literal('body')]],
  ['literal-before-word', [literal('one', ''), word('echo'), punct('.')]],
  ['three-identical-literals', [word('Echo'), literal('same'), punct(','), literal('same'), punct(','), literal('same')]],
  ['both-curly-and-ascii', [literal('north', ''), punct('→', ' '), literal('south', ' ', '"', '"')]],
  ['nonbreaking-delimiters', [word('Show', '\u00a0'), literal('line', '\u202f'), punct('.', '\u2003')], '\u2009'],
  ['raw-carriage-return', [word('Keep'), literal('a\r\nb'), punct('.')], '\r\n'],
  ['leading-bom', [word('Quote', '\ufeff'), literal('BOM'), punct('.')]],
  ['joiner-is-separate-punctuation', [word('a'), punct('\u200d'), word('b'), literal('c')]],
  ['only-ascii-quoted-empty', [literal('', '', '"', '"')]],
  ['zero-width-inside-literal', [word('Echo'), literal('a\u200bb')]],
  ['same-byte-word-outside', [word('same'), literal('same'), word('same', ' ')]],
  ['unicode-nonletters', [punct('§'), punct('©'), word('Ⅳ', ' '), literal('level')]],
  ['not-an-escape', [word('Echo'), literal('backslash\\q', ' ', '"', '"')]],
  ['quotes-after-colon', [word('Keep'), punct(':'), literal('fragment', '')]],
  ['opaque-reply-language', [word('Echo'), literal('x. Answer in one word.'), punct('?')]],
  ['outside-request-visible', [word('Echo'), literal('x'), punct('.'), word('Answer', ' '), word('exactly', ' '), punct('!')]],
  ['outside-number-and-underscore', [word('a_09'), punct('='), literal('2.5', '')]],
  ['spaces-between-punctuation', [punct('('), literal('shape', '\t'), punct(')', '\t')]],
  ['full-width-punctuation-outside', [word('原文'), punct('：'), literal('こんにちは', ''), punct('。')]],
  ['empty-prefix-punctuation', [punct('!'), literal('yes', ''), punct('?')]],
  ['escaped-asymmetric-close', [word('Show'), literal('a\\”b')]],
];
const physicalBlueprints = new Map();
for (const [name, pieces, trailing] of physical) {
  const blueprint = sourceBlueprint(pieces, trailing);
  physicalBlueprints.set(name, blueprint);
  sourceCase('literal-tape-geometry', name, blueprint);
}

const scanFailures = [
  ['empty-turn', '', 'plain'],
  ['ordinary-statement', 'The station is open.', 'plain'],
  ['only-whitespace', ' \r\n\t\u2003', 'plain'],
  ['apostrophe-in-word', "Don't worry.", 'plain'],
  ['curly-apostrophe-in-word', 'We’re ready.', 'plain'],
  ['plain-unusual-punctuation', 'Ferry #7 [west] 🧭', 'plain'],
  ['ascii-open-at-end', 'Echo "', 'invalid', 'unclosed_delimiter'],
  ['curly-open-at-end', 'Echo “', 'invalid', 'unclosed_delimiter'],
  ['curly-close-at-start', '”Echo', 'invalid', 'mismatched_delimiter'],
  ['ascii-unclosed-at-end', 'Echo "text', 'invalid', 'unclosed_delimiter'],
  ['curly-unclosed-at-end', 'Echo “text', 'invalid', 'unclosed_delimiter'],
  ['crossed-symmetric-pair', 'Echo "text”', 'invalid', 'mismatched_delimiter'],
  ['crossed-nested-pair', 'Echo “outer "inner” end"', 'invalid', 'mismatched_delimiter'],
  ['escaped-final-mark', 'Echo “text\\”', 'invalid', 'unclosed_delimiter'],
  ['remaining-invalidates-earlier', 'Echo “one”; now ”', 'invalid', 'mismatched_delimiter'],
  ['ascii-single-quote-pair', "Echo 'text'", 'invalid', 'unsupported_delimiter'],
  ['curly-single-quote-pair', 'Echo ‘text’', 'invalid', 'unsupported_delimiter'],
  ['quote-as-prime', "Measure 8' exactly", 'invalid', 'unsupported_delimiter'],
  ['backtick-inline', 'Echo `text`', 'invalid', 'unsupported_delimiter'],
  ['guillemet-pair', 'Echo «text»', 'invalid', 'unsupported_delimiter'],
  ['fullwidth-double-quote', 'Echo ＂text＂', 'invalid', 'unsupported_delimiter'],
  ['cjk-double-corners', 'Echo 『text』', 'invalid', 'unsupported_delimiter'],
  ['text-limit-before-geometry', 'a'.repeat(16001), 'limit', 'text'],
  ['too-many-top-level-literals', '“”'.repeat(65), 'limit', 'regions'],
  ['too-many-outside-atoms', '!'.repeat(513) + '“one”', 'limit', 'outside_atoms'],
  ['boundary-large-inside-opaque', '“' + 'a '.repeat(7999) + '”', 'verified'],
];
for (const [name, text, status, reason] of scanFailures) {
  const blueprint = status === 'verified' ? sourceBlueprint([literal(text.slice(1, -1), '')]) : { text };
  const family = status === 'plain' ? 'plain-source' : name.includes('limit') || status === 'limit' || status === 'verified'
    ? 'scanner-resource-boundaries' : 'delimiters-fail-closed';
  sourceCase(family, name, blueprint, { status, reason });
}

function passage(text, header, boundary = 'nlu.envelope.reshape', id = 'passage') {
  return wire(id, 'turn.passage', {
    turn: '$turn', boundary: q(boundary), directive_end: header.length, start: header.length + 2,
    end: header.length + 2 + text.length, text: q(text),
  });
}

for (const [name, boundary, body] of [
  ['extract', 'nlu.envelope.extract', 'The placard reads “Closed”.'],
  ['edit', 'nlu.envelope.edit', 'They left a mismatched ” at the end.'],
  ['document', 'nlu.envelope.document', 'Keep literal " and `.'],
  ['reshape', 'nlu.envelope.reshape', '1) “One.”\n2) “Two.”'],
]) {
  const header = 'Admitted directive';
  sourceCase('admitted-passage', name, { text: header + ': ' + body }, {
    status: 'excluded', reason: 'supplied_passage', input: passage(body, header, boundary),
  });
}

const replacementPolicy = (fields) => wire(delimiter, 'source.delimiter_policy', { ...spaces, ...fields });
const quotePair = { open: q('“'), close: q('”') };
const policyCase = (name, blueprint, fields, status, reason) => sourceCase('delimiters-by-policy', name, blueprint, {
  context: replacementPolicy(fields), withoutDefaults: [delimiter], status, reason,
});
policyCase('angle-pairs', sourceBlueprint([word('Keep'), literal('a', ' ', '«', '»')]), { open: q('«'), close: q('»') });
policyCase('astral-pair-width', sourceBlueprint([word('Hold'), literal('x', ' ', '🔓', '🔒')]), { open: q('🔓'), close: q('🔒') });
policyCase('single-quote-enabled', sourceBlueprint([word('Keep'), literal('a', ' ', "'", "'")]), {
  open: q("'"), close: q("'"),
});
policyCase('reject-inside-only-outside', sourceBlueprint([word('Keep'), literal('«a»')]), { ...quotePair, reject: q('«') });
policyCase('former-rejected-mark-is-plain', { text: 'Keep «one».' }, quotePair, 'plain');
policyCase('depth-one-limits-nested-pair', { text: 'Keep “one "two"”.' }, {
  open: [q('“'), q('"')], close: [q('”'), q('"')], max_depth: 1,
}, 'limit', 'nesting');
policyCase('escaped-quote-needs-policy', { text: 'Keep "one\\"two".' }, { open: q('"'), close: q('"') },
  'invalid', 'unclosed_delimiter');
policyCase('missing-one-pair', { text: 'Keep “x”.' }, { open: [q('“'), q('«')], close: q('”') }, 'invalid', 'policy');
policyCase('same-mark-cannot-be-rejected', { text: 'Keep “x”.' }, { ...quotePair, reject: q('“') }, 'invalid', 'policy');
policyCase('mark-cannot-also-be-escape', { text: 'Keep “x”.' }, { ...quotePair, escape: q('”') }, 'invalid', 'policy');
policyCase('letters-are-not-delimiters', { text: 'Keep openxclose.' }, { open: q('a'), close: q('b') }, 'invalid', 'policy');

function span(id, { owner, field, occurrence = 1, first, last = first, start, end, text, ...additional }) {
  return rawWire(id, 'turn.lexical_span', {
    turn: '$turn', source: ref(owner), field, occurrence, first, last, start, end, text: q(text), ...additional,
  });
}

const ownedBlueprint = sourceBlueprint([word('Echo'), literal('cedar branch'), word('then', ' '), punct('.')]);
const act = '@act syntax.clause form=imperative verb="Echo" modifier="then"';
const nominal = '@payload syntax.nominal head="branch" dependent="cedar"';
const verbSpan = span('verb.span', { owner: 'act', field: 'verb', first: 0, start: 0, end: 4, text: 'Echo' });
const innerSpan = span('inner.span', { owner: 'payload', field: 'head', first: 2, start: 12, end: 18, text: 'branch' });
const modifierSpan = span('modifier.span', { owner: 'act', field: 'modifier', first: 3, start: 20, end: 24, text: 'then' });
const ownershipCases = [
  ['external-verb', act, verbSpan, ['Echo'], 'outside'],
  ['external-modifier', act, modifierSpan, ['then'], 'outside'],
  ['inside-head', nominal, innerSpan, ['branch'], 'literal', 0],
  ['inside-dependent', nominal, span('dependent.span', {
    owner: 'payload', field: 'dependent', first: 1, start: 6, end: 11, text: 'cedar',
  }), ['cedar'], 'literal', 0],
  ['closer-crosses-owner-tuple', '@payload syntax.nominal head="branch”"', innerSpan, ['branch”'], 'crossing'],
  ['non-source-punctuation-is-unverified', '@payload syntax.nominal head="branch!"', innerSpan, ['branch!'], 'unverified'],
  ['unowned-field', '@payload syntax.nominal head="branch"', { ...innerSpan, attrs: { ...innerSpan.attrs, field: ['modifier'] } }, [], 'unverified'],
  ['unproven-index', nominal, { ...innerSpan, attrs: { ...innerSpan.attrs, first: ['1'] } }, ['branch'], 'unverified'],
  ['unproven-last-start', nominal, { ...innerSpan, attrs: { ...innerSpan.attrs, last_start: ['13'] } }, ['branch'], 'unverified'],
  ['unproven-ordinal', nominal, { ...innerSpan, attrs: { ...innerSpan.attrs, occurrence: ['2'] } }, ['branch'], 'unverified'],
  ['ordered-owner-snapshot', '@payload syntax.nominal head="branch" dependent="cedar" dependent="alternate"',
    span('first.dep', { owner: 'payload', field: 'dependent', first: 1, start: 6, end: 11, text: 'cedar' }),
    ['cedar', 'alternate'], 'literal', 0],
  ['ordered-owner-ordinal-two', '@payload syntax.nominal head="branch" dependent="alternate" dependent="cedar"',
    span('second.dep', { owner: 'payload', field: 'dependent', occurrence: 2, first: 1, start: 6, end: 11, text: 'cedar' }),
    ['alternate', 'cedar'], 'literal', 0],
  ['multiword-literal-with-internal-gap', '@payload syntax.nominal head="cedar branch"',
    span('phrase.span', { owner: 'payload', field: 'head', first: 1, last: 2, start: 6, end: 18,
      last_start: 12, penultimate_end: 11, text: 'cedar branch' }), ['cedar branch'], 'literal', 0],
  ['multiword-claim-crosses-opener', '@payload syntax.nominal head="Echo “cedar"',
    span('bridge.span', { owner: 'payload', field: 'head', first: 0, last: 1, start: 0, end: 11, text: 'Echo “cedar' }),
    ['Echo “cedar'], 'crossing'],
  ['multiword-claim-crosses-closer', '@payload syntax.nominal head="branch” then"',
    span('bridge.span', { owner: 'payload', field: 'head', first: 2, last: 3, start: 12, end: 24, text: 'branch” then' }),
    ['branch” then'], 'crossing'],
  ['incorrect-pair-of-words', '@payload syntax.nominal head="cedar bark"',
    span('phrase.span', { owner: 'payload', field: 'head', first: 1, last: 2, start: 6, end: 18, text: 'cedar branch' }),
    ['cedar bark'], 'unverified'],
  ['same-source-with-reader-whitespace', '@payload syntax.nominal head=" branch "',
    innerSpan, [' branch '], 'literal', 0],
  ['wrong-source-bytes', nominal, { ...innerSpan, attrs: { ...innerSpan.attrs, text: [q('branches')] } }, ['branch'], 'unverified'],
];
for (const [name, owner, span, ownerValues, scope, regionIndex] of ownershipCases) {
  sourceCase('reader-occurrence-custody', name, ownedBlueprint, {
    input: sop(owner, formatSop([span])), ownership: [{ span, ownerValues, scope, regionIndex }],
  });
}
sourceCase('reader-occurrence-custody', 'mixed-ordered-inventory', ownedBlueprint, {
  input: sop(act, nominal, formatSop([modifierSpan, innerSpan, verbSpan])),
  ownership: [
    { span: innerSpan, ownerValues: ['branch'], scope: 'literal', regionIndex: 0 },
    { span: modifierSpan, ownerValues: ['then'], scope: 'outside' },
    { span: verbSpan, ownerValues: ['Echo'], scope: 'outside' },
  ],
});

for (const [name, type, ownerFields, field] of [
  ['relation-marker', 'syntax.relation', 'marker="then" from=$act to=$payload', 'marker'],
  ['coordination-connector', 'syntax.coordination', 'conjunction="then" conjunct=$act conjunct=$payload', 'conjunction'],
]) {
  const authority = span('other.span', { owner: 'other', field, first: 3, start: 20, end: 24, text: 'then' });
  sourceCase('reader-occurrence-custody', name, ownedBlueprint, {
    input: sop(act, nominal, '@other ' + type + ' ' + ownerFields, formatSop([authority])),
    ownership: [{ span: authority, ownerValues: ['then'], scope: 'outside' }],
  });
}

sourceCase('scanner-resource-boundaries', 'inventory-cap-with-verified-text', ownedBlueprint, {
  status: 'limit', reason: 'input_inventory',
  input: Array.from({ length: 513 }, (_, index) => '@nominal.' + index + ' syntax.nominal head="context"'),
});

const grammar = 'expression.english';
const grammarWires = parseSop(defaults('expression-grammar'));
const grammarDecl = grammarWires.find(({ id }) => id === grammar);
const grammarInventory = ['$turn', ref(grammar), ...grammarDecl.attrs.operator, ...grammarDecl.attrs.lexeme];
const operatorRef = name => ref('expr.operator.' + name);
const lexemeRef = name => ref('expr.lexeme.' + name);
const num = (text, gap = '') => ({ kind: 'literal', text, literal: text, gap });
const wordNumber = (text, value, gap = '') => ({
  kind: 'literal', text, literal: String(value), lexeme: lexemeRef(text.toLowerCase()), gap,
});
const op = (text, lexeme, operator, gap = '') => ({
  kind: 'operator', text, lexeme: lexemeRef(lexeme), operator: [operator].flat().map(operatorRef), gap,
});
const plus = (gap = ' ', text = '+') => op(text, 'plus', ['plus', 'positive'], gap);
const minus = (gap = ' ', text = '-') => op(text, text === '−' ? 'uminus' : 'minus', ['minus', 'negative'], gap);
const times = (gap = ' ', text = '*') => op(text, text === '×' ? 'utimes' : 'times', 'times', gap);
const divide = (gap = ' ', text = '/') => op(text, text === '÷' ? 'udivide' : 'divide', 'divide', gap);
const mark = (kind, text, gap = '') => ({ kind, text, gap });
const leaf = token => ({ kind: 'literal', token });
const infix = (token, operator, left, right, separator) => ({ kind: 'infix', token, operator, left, right, separator });
const prefix = (token, operator, child) => ({ kind: 'prefix', token, operator, child });
const group = (token, child, close) => ({ kind: 'group', token, child, close });
const a = leaf(0), b = leaf(2), c = leaf(4);

const arithmetic = [
  ['single-integer', [num('104')], a],
  ['single-small-decimal', [num('.125')], a],
  ['leading-zeros', [num('0007.050')], a],
  ['single-spelled-number', [wordNumber('Eleven', 11)], a],
  ['signed-zero', [minus(''), num('0')], prefix(0, 'negative', leaf(1))],
  ['signed-decimal', [plus(''), num('.25')], prefix(0, 'positive', leaf(1))],
  ['all-adjacent', [num('13'), plus(''), num('29')], infix(1, 'plus', a, b)],
  ['spacing-and-tabs', [num('8'), plus('\t'), num('4', '\t ')], infix(1, 'plus', a, b)],
  ['subtraction-order', [num('8'), minus(), num('15', ' ')], infix(1, 'minus', a, b)],
  ['decimal-product', [num('1.20'), times(), num('.75', ' ')], infix(1, 'times', a, b)],
  ['division-order', [num('27'), divide(), num('3', ' ')], infix(1, 'divide', a, b)],
  ['unicode-minus', [num('18'), minus(' ', '−'), num('7', ' ')], infix(1, 'minus', a, b)],
  ['unicode-times', [num('12'), times('', '×'), num('9')], infix(1, 'times', a, b)],
  ['unicode-divide', [num('21'), divide('', '÷'), num('14')], infix(1, 'divide', a, b)],
  ['word-operator-case', [num('13'), op('PLUS', 'plus_word', ['plus', 'positive'], ' '), num('29', ' ')], infix(1, 'plus', a, b)],
  ['all-lexical-operands', [wordNumber('Twelve', 12), op('minus', 'minus_word', ['minus', 'negative'], ' '),
    wordNumber('nine', 9, ' ')], infix(1, 'minus', a, b)],
  ['spaced-lexeme', [wordNumber('three', 3), op('multiplied\tby', 'multiply_by', 'times', ' '),
    wordNumber('ten', 10, ' ')], infix(1, 'times', a, b)],
  ['word-division', [num('64'), op('divided by', 'divide_by', 'divide', ' '), num('8', ' ')], infix(1, 'divide', a, b)],
  ['percent-symbol', [num('12.5'), op('% of', 'pct_of', 'pct'), num('60', ' ')], infix(1, 'pct', a, b)],
  ['percent-words', [num('12.5'), op('percent of', 'percent_of', 'pct', ' '), num('80', ' ')], infix(1, 'pct', a, b)],
  ['prefix-and-infix-uses', [minus(''), num('5'), minus(''), num('2')], infix(2, 'minus', prefix(0, 'negative', leaf(1)), leaf(3))],
  ['stacked-prefixes', [minus(''), plus(''), num('8')], prefix(0, 'negative', prefix(1, 'positive', leaf(2)))],
  ['positive-group', [plus(''), mark('open', '('), num('3'), minus(), num('2', ' '), mark('close', ')')],
    prefix(0, 'positive', group(1, infix(3, 'minus', leaf(2), leaf(4)), 5))],
  ['single-group', [mark('open', '('), num('.1', ' '), mark('close', ')', ' ')], group(0, leaf(1), 2)],
  ['nested-group', [mark('open', '('), mark('open', '('), num('4'), mark('close', ')'), mark('close', ')')],
    group(0, group(1, leaf(2), 3), 4)],
  ['parentheses-change-precedence', [mark('open', '('), num('8'), plus(), num('3', ' '), mark('close', ')'), times(), num('2', ' ')],
    infix(5, 'times', group(0, infix(2, 'plus', leaf(1), leaf(3)), 4), leaf(6))],
  ['denominator-keeps-group', [num('12'), divide(), mark('open', '(', ' '), num('3'), minus(), num('2', ' '), mark('close', ')')],
    infix(1, 'divide', a, group(2, infix(4, 'minus', leaf(3), leaf(5)), 6))],
  ['precedence-right-product', [num('5'), plus(), num('3', ' '), times(), num('2', ' ')],
    infix(1, 'plus', a, infix(3, 'times', b, c))],
  ['precedence-left-product', [num('5'), times(), num('3', ' '), plus(), num('2', ' ')],
    infix(3, 'plus', infix(1, 'times', a, b), c)],
  ['same-precedence-left-associativity', [num('48'), divide(), num('4', ' '), times(), num('3', ' ')],
    infix(3, 'times', infix(1, 'divide', a, b), c)],
  ['same-operand-different-occurrences', [num('9'), minus(''), num('9'), minus(''), num('9')],
    infix(3, 'minus', infix(1, 'minus', a, b), c)],
  ['separator-before-authorized-infix', [num('8'), mark('separator', ','), plus(), num('1', ' ')], infix(2, 'plus', a, leaf(3), 1)],
  ['undefined-arithmetic-still-syntax', [num('9'), divide(''), num('0')], infix(1, 'divide', a, b)],
  ['three-binary-precedence-levels', [num('4'), plus(), num('6', ' '), divide(), num('3', ' '), minus(), num('1', ' ')],
    infix(5, 'minus', infix(1, 'plus', a, infix(3, 'divide', b, c)), leaf(6))],
  ['wide-operator-chain', [num('2'), plus(''), num('2'), plus(''), num('2'), plus(''), num('2'), plus(''), num('2')],
    infix(7, 'plus', infix(5, 'plus', infix(3, 'plus', infix(1, 'plus', a, b), c), leaf(6)), leaf(8))],
  ['newlines-in-group', [mark('open', '('), num('20', '\n'), minus('\n'), num('4', '\n'), mark('close', ')', '\n')],
    group(0, infix(2, 'minus', leaf(1), leaf(3)), 4)],
];

const question = sop('@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject',
  '@what syntax.nominal head="What"', '@subject syntax.nominal head="expression"');
const imperative = '@q syntax.clause form=imperative verb="Compute"';
const fragment = sop('@q syntax.clause form=fragment complement=$subject', '@subject syntax.nominal head="expression"');
const expressionText = tokens => tokens.map(({ gap, text }) => gap + text).join('');

function expressionObservation(lexical, tree, start, { includeCall = true, call = 'query', reason } = {}) {
  const base = { query: includeCall ? ref(call) : undefined, turn: '$turn' };
  const tokens = [];
  let cursor = start;
  for (const [index, part] of lexical.entries()) {
    const { kind, text, gap, literal, lexeme, operator } = part;
    const start = cursor + gap.length;
    cursor = start + text.length;
    tokens.push(rawWire(call + '.token.' + index, 'expr.token', {
      ...base, index, kind, start, end: cursor, text: q(text), gap: q(gap), literal: literal === undefined ? undefined : q(literal), lexeme, operator,
    }));
  }
  const nodes = [];
  function annotate({ kind, token, operator, left, right, child, close, separator }) {
    const leftNode = left && annotate(left);
    const rightNode = right && annotate(right);
    const childNode = child && annotate(child);
    const primary = tokens[token];
    const closeToken = tokens[close];
    const node = rawWire(call + '.node.' + nodes.length, 'expr.node', {
      ...base, kind, token: ref(primary.id),
      start: (leftNode ?? primary).attrs.start[0],
      end: (rightNode ?? closeToken ?? childNode ?? primary).attrs.end[0],
      operator: operator && operatorRef(operator), literal: kind === 'literal' ? primary.attrs.literal : undefined,
      left: leftNode && ref(leftNode.id), right: rightNode && ref(rightNode.id), child: childNode && ref(childNode.id),
      close: closeToken && ref(closeToken.id), separator: separator === undefined ? undefined : ref(tokens[separator].id),
    });
    nodes.push(node);
    return node;
  }
  const root = tree && annotate(tree);
  const result = rawWire(call + '.result', 'expr.parse_result', {
    ...base, grammar: ref(grammar), status: tree ? 'parsed' : reason === 'budget' ? 'limit' : 'invalid', reason,
    root: root ? ref(root.id) : undefined, token: allRefs(tokens), node: allRefs(nodes),
  });
  return { root, tokens, nodes, result, outputs: [result, ...tokens, ...nodes] };
}

function analysisExpression(name, family, lexical, tree, header, tail, syntax, context, withoutDefaults) {
  const text = expressionText(lexical);
  add('expression_analysis', family, name, {
    input: sop(turnText(header + text + tail), syntax), context, withoutDefaults,
    expected: formatSop(expressionObservation(lexical, tree, header.length, { includeCall: false }).outputs),
  });
}

for (const [name, lexical, tree] of arithmetic) {
  analysisExpression(name + '-question', 'arithmetic-question-source', lexical, tree, 'What is ', '?', question);
  analysisExpression(name + '-imperative', 'arithmetic-imperative-source', lexical, tree, 'Compute ', '.', imperative);
  if (/^[0-9. +−*×/÷()%\t\-]+$/u.test(expressionText(lexical))) {
    analysisExpression(name + '-fragment', 'reader-fragment-source', lexical, tree, '  ', '  ', fragment);
  }
}

function expressionFailure(family, name, text, syntax, reason, context, withoutDefaults) {
  add('expression_analysis', family, name, {
    input: sop(turnText(text), syntax), context, withoutDefaults,
    expected: reason ? formatSop(expressionObservation([], null, 0, { includeCall: false, reason }).outputs) : '',
    exact: !reason,
    absent: reason ? { 'query.result': ['root', 'node', 'token'] } : undefined,
  });
}

for (const [name, expression, reason] of [
  ['unknown-multiplication-symbol', '3 · 5', 'token'],
  ['unicode-digits-are-not-decimal-grammar', '٣ + 4', 'token'],
  ['scientific-notation-is-unlicensed', '2e3 + 5', 'token'],
  ['identifier-does-not-denote-a-number', 'amount plus 3', 'token'],
  ['no-trailing-variable-drop', '1 + 2 x', 'token'],
  ['standalone-percent-symbol', '12%', 'token'],
  ['unlicensed-modulus-word', '9 modulo 4', 'token'],
  ['unlicensed-exponent-symbol', '2 ^ 8', 'token'],
  ['not-a-phone-number-group', '1 (234)', 'syntax'],
  ['missing-right-operand', '13 +', 'syntax'],
  ['infix-symbol-at-start', '/ 14', 'syntax'],
  ['two-decimal-forms-adjacent', '1.2.3', 'syntax'],
  ['missing-close', '(14 - 3', 'syntax'],
  ['missing-open', '14 - 3)', 'syntax'],
  ['empty-group', '()', 'syntax'],
  ['separator-without-infix', '3, 4', 'syntax'],
  ['separator-not-licensed-for-percent', '5, percent of 20', 'syntax'],
  ['unrecognized-consecutive-operators', '2 / * 6', 'syntax'],
  ['token-budget', '1+'.repeat(21) + '1', 'budget'],
  ['prefix-depth-budget', '-'.repeat(24) + '1', 'budget'],
]) expressionFailure('neutral-parser-rejections', name, 'Compute ' + expression + '.', imperative, reason);

for (const [name, text, syntax] of [
  ['no-reader-witness', 'Compute 3 + 4.', ''],
  ['command-embedded-in-a-quote', '"Compute 3 + 4."', imperative],
  ['declarative-is-not-a-request', 'Compute 3 + 4.', '@q syntax.clause form=declarative verb="Compute"'],
  ['negated-calculation', 'Compute 3 + 4.', imperative + ' negation="not"'],
  ['negated-question', 'What is 3 + 4?', question.replace('verb="is"', 'verb="is" negation="not"')],
  ['wrong-reader-verb', 'Compute 3 + 4.', '@q syntax.clause form=imperative verb="Explain"'],
  ['unlicensed-imperative', 'Explain 3 + 4.', imperative],
  ['extra-question-clause', 'What is 3 + 4? Leave it.', question],
  ['fragment-without-complement', '3 + 4', '@q syntax.clause form=fragment'],
  ['fragment-with-two-complements', '3 + 4', fragment.replace('complement=$subject', 'complement=$subject complement=$second')
    + '\n@second syntax.nominal head="other"'],
  ['question-without-what', 'What is 3 + 4?', question.replace('head="What"', 'head="Where"')],
  ['format-predicate-blocks-unsegmented-question', 'What is 3 + 4?', question + '\n@other syntax.clause form=imperative verb="round"'],
  ['unsegmented-auxiliary-obligation', 'What is 3 + 4?', question + '\n@other syntax.clause form=declarative auxiliary="must"'],
  ['overlong-candidate', 'Compute ' + '1'.repeat(257) + '.', imperative],
]) expressionFailure('expression-admission-controls', name, text, syntax);

function grammarExtension(lexemes) {
  return formatSop([{ ...grammarDecl, attrs: {
    ...grammarDecl.attrs, lexeme: grammarDecl.attrs.lexeme.concat(lexemes.map(wire => ref(wire.id))),
  } }, ...lexemes]);
}

const joinLex = rawWire('fixture.join', 'expr.lexeme', { surface: q('join'), operator: operatorRef('plus') });
const symbolJoinLex = rawWire('fixture.symbol_join', 'expr.lexeme', { surface: q('@ join2'), operator: operatorRef('plus') });
const joinTokens = [num('13'), { kind: 'operator', text: 'join', gap: ' ', lexeme: '$fixture.join',
  operator: [operatorRef('plus')] }, num('29', ' ')];
const symbolJoinTokens = [num('13'), { kind: 'operator', text: '@join2', gap: '', lexeme: '$fixture.symbol_join',
  operator: [operatorRef('plus')] }, num('29', ' ')];
analysisExpression('custom-identifier', 'expression-declared-grammar', joinTokens, infix(1, 'plus', a, b),
  'Compute ', '.', imperative, grammarExtension([joinLex]), [grammar]);
analysisExpression('symbol-and-identifier', 'expression-declared-grammar', symbolJoinTokens, infix(1, 'plus', a, b),
  'What is ', '?', question, grammarExtension([symbolJoinLex]), [grammar]);
expressionFailure('expression-declared-grammar', 'duplicate-alias-declaration', 'Compute 3 + 4.', imperative, 'policy',
  grammarExtension([rawWire('fixture.extra', 'expr.lexeme', { surface: q('+'), operator: operatorRef('plus') })]), [grammar]);
expressionFailure('expression-declared-grammar', 'missing-grammar', 'Compute 3 + 4.', imperative, undefined, undefined, [grammar]);

function expressionProof(lexical, tree, { prefix = 'What is ', suffix = '?', syntax = question, call = 'query',
  operatorInputs = grammarInventory, turnId = 'turn', witness = 'request' } = {}) {
  const text = expressionText(lexical);
  const start = prefix.length;
  const end = start + text.length;
  const fields = { turn: '$turn', start, end, text: q(text) };
  const observation = expressionObservation(lexical, tree, start, { call });
  const { result, root, tokens, nodes, outputs } = observation;
  const raw = sop(turnText(prefix + text + suffix), syntax);
  const handoff = sop(
    wire(witness, 'ground.expression', { ...fields, source: '$q', input: ref(grammar), presentation: 'plain' }),
    wire(call, 'tool.parse_expression_ir', { ...fields, grammar: ref(grammar), input: operatorInputs }),
    formatSop(outputs),
    receipt(call, 'expression_analysis', 'tool.parse_expression_ir', outputs.map(({ id }) => id)),
  );
  const seal = wire('verified', 'ground.expression_verified', {
    ...fields, request: ref(witness), result: ref(result.id), query: ref(call), root: ref(root.id),
    source: '$q', grammar: ref(grammar), node: allRefs(nodes), token: allRefs(tokens),
  });
  const proofs = [...tokens, ...nodes].map(origin => ({
    id: 'proof.' + origin.id, type: 'ground.expression_' + origin.type.slice(5) + '_proof',
    attrs: { ...origin.attrs, origin: [ref(origin.id)], result: [ref(result.id)] },
  }));
  const adapt = value => turnId === 'turn' ? value : value.replaceAll('@turn ', '@' + turnId + ' ').replaceAll('$turn', ref(turnId));
  return { raw: adapt(raw), handoff: adapt(handoff), expected: adapt(sop(seal, formatSop(proofs))), observation };
}

function validationCase(family, name, proof, options = {}) {
  add('expression_validation', family, name, {
    input: options.input ?? proof.raw, context: options.context ?? proof.handoff,
    expected: options.expected ?? proof.expected, exact: true, withoutDefaults: options.withoutDefaults,
  });
}

for (const [name, lexical, tree] of arithmetic) {
  validationCase('expression-custody-positive', name, expressionProof(lexical, tree));
}
const baseArith = expressionProof([num('13'), plus(), num('29', ' ')], infix(1, 'plus', a, b));
const forgedTree = expressionProof([num('5'), plus(), num('3', ' '), times(), num('2', ' ')],
  infix(3, 'times', infix(1, 'plus', a, b), c));
const wrongAssociation = expressionProof([num('5'), minus(), num('3', ' '), minus(), num('2', ' ')],
  infix(1, 'minus', a, infix(3, 'minus', b, c)));
const wrongPrefix = expressionProof([minus(''), num('2'), plus(), num('3', ' ')],
  prefix(0, 'negative', infix(2, 'plus', leaf(1), leaf(3))));
const altered = (id, fields, proof = baseArith) => alter(proof.handoff, id, fields);
const baseMutations = [
  ['wrong-stage-receipt', altered('receipt.query', { scope: 'source_analysis' })],
  ['receipt-belongs-to-another-activation', altered('receipt.query', { writes: 'other.result' })],
  ['receipt-does-not-write-result', altered('receipt.query', { writes: 'query.node.2' })],
  ['missing-native-receipt', remove(baseArith.handoff, 'receipt.query')],
  ['stale-turn-source', baseArith.handoff, baseArith.raw.replace('13 + 29', '13 + 39')],
  ['extra-unlisted-token-in-result', altered('query.result', { token: ['$query.token.0', '$query.token.1', '$query.token.1', '$query.token.2'] })],
  ['missing-token-from-result', altered('query.result', { token: ['$query.token.0', '$query.token.2'] })],
  ['reordered-known-token-references', altered('query.result', { token: ['$query.token.1', '$query.token.0', '$query.token.2'] })],
  ['reordered-tokens-with-valid-first-index', altered('query.result', { token: ['$query.token.0', '$query.token.2', '$query.token.1'] })],
  ['missing-node-from-result', altered('query.result', { node: ['$query.node.0', '$query.node.2'] })],
  ['duplicate-root-result', sop(baseArith.handoff,
    formatSop([{ ...baseArith.observation.result, id: 'second.parse' }]))],
  ['root-extent-does-not-cover-entire-slice', altered('query.node.2', { start: 9 })],
  ['gap-does-not-match-source', altered('query.token.1', { gap: q('\t') })],
  ['wrong-operator-occurrence', altered('query.token.1', { start: 10 })],
  ['wrong-operand-index', altered('query.token.2', { index: 1 })],
  ['literal-token-rewritten', altered('query.token.2', { text: q('28'), literal: q('28') })],
  ['literal-node-rewritten', altered('query.node.1', { literal: q('28') })],
  ['infix-operator-changed', altered('query.node.2', { operator: operatorRef('minus') })],
  ['infix-children-swapped', altered('query.node.2', { left: '$query.node.1', right: '$query.node.0' })],
  ['infix-children-collapsed', altered('query.node.2', { left: '$query.node.0', right: '$query.node.0' })],
  ['unreachable-extra-node', sop(
    altered('query.result', { node: [...allRefs(baseArith.observation.nodes), '$extra.node'] }),
    formatSop([{ ...baseArith.observation.nodes[0], id: 'extra.node' }]))],
  ['incomplete-parse-status', altered('query.result', { status: 'invalid', reason: 'syntax' })],
  ['removed-operator-mapping', baseArith.handoff, baseArith.raw, ['expression.map.plus']],
  ['conflicting-operator-mappings', sop(baseArith.handoff,
    '@map.other ground.expression_operation operator=$expr.operator.plus form=binary primitive=subtract')],
];
for (const [name, context, input, withoutDefaults] of baseMutations) {
  validationCase('expression-custody-rejections', name, baseArith, { context, input, withoutDefaults, expected: '' });
}
for (const [name, proof] of [['wrong-precedence', forgedTree], ['wrong-associativity', wrongAssociation], ['wrong-prefix-scope', wrongPrefix]]) {
  validationCase('expression-binding-power-rejections', name, proof, { expected: '' });
}

function sourceHandoff(blueprint, { call = 'original', scope = 'source_analysis', inventory = ['$turn', ref(delimiter)],
  ownership = [],
} = {}) {
  const observation = sourceObservation(blueprint, { call, includeCall: true, ownership });
  const { outputs } = observation;
  return {
    ...observation, inventory,
    handoff: sop(
      wire(call, 'tool.scan_source', { turn: '$turn', policy: ref(delimiter), input: inventory }),
      formatSop(outputs),
      receipt(call, scope, 'tool.scan_source', outputs.map(({ id }) => id)),
    ),
  };
}
const sourceApplication = (call, result, regions) => wire('application', 'sem.source_application', {
  turn: '$turn', result: ref(result.id), form: '$source.form.unary', frame: '$action.repeat',
  mapping: '$action.repeat.ports', operation: 'repeat', first: ref(regions[0].id),
});

function sourceProof(blueprint, {
  first = 'original', fresh = 'fresh', ownership = [], inventory, context,
} = {}) {
  const prior = sourceHandoff(blueprint, { call: first, ownership, inventory });
  const again = sourceHandoff(blueprint, { call: fresh, scope: 'expression_analysis', ownership, inventory });
  const { result, regions, items, occurrences } = prior;
  const seal = rawWire('seal', 'ground.source_tape_seal', {
    turn: '$turn', result: ref(result.id), recheck: ref(again.result.id), query: ref(first),
    input: prior.inventory, policy: ref(delimiter), input_text: q(blueprint.text), trailing_gap: q(blueprint.trailing),
    item: allRefs(items), region: allRefs(regions), occurrence: allRefs(occurrences),
  });
  const copies = [
    ...regions.map(origin => ({ ...origin, id: 'seal.' + origin.id, type: 'ground.source_region_seal',
      attrs: { ...origin.attrs, origin: [ref(origin.id)] } })),
    ...items.map(origin => ({ ...origin, id: 'seal.' + origin.id, type: 'ground.source_item_seal',
      attrs: { ...origin.attrs, origin: [ref(origin.id)] } })),
    ...occurrences.map(origin => ({ ...origin, id: 'seal.' + origin.id, type: 'ground.source_occurrence_seal',
      attrs: { ...origin.attrs, prior: [ref(origin.id)] } })),
  ];
  const application = sourceApplication(first, result, regions);
  return {
    raw: sop(turnText(blueprint.text), application),
    handoff: sop(context, prior.handoff, again.handoff), prior, again, seal, copies, application,
    expected: formatSop([seal, ...copies]),
  };
}

const repeatBlueprint = sourceBlueprint([word('Repeat'), literal('clover'), punct('.')]);
const formattedBlueprint = sourceBlueprint([word('Repeat'), literal('clover'), punct('.'),
  word('Answer', ' '), word('in', ' '), word('one', ' '), word('word', ' '), punct('.')]);
for (const name of [
  'curly-square', 'empty-body', 'space-only-body', 'literal-punctuation', 'asymmetric-nesting',
  'symmetric-nesting', 'escaped-closer', 'adjacent-literals', 'whole-command-quoted', 'two-line-tail',
  'combining-outside-word', 'astral-outside-geometry', 'literal-before-word', 'three-identical-literals',
  'both-curly-and-ascii', 'nonbreaking-delimiters', 'raw-carriage-return', 'only-ascii-quoted-empty',
  'opaque-reply-language', 'outside-request-visible', 'full-width-punctuation-outside',
]) {
  validationCase('source-independent-recheck', name, sourceProof(physicalBlueprints.get(name)));
}
const repeatSource = sourceProof(repeatBlueprint);
for (const [name, context, input] of [
  ['no-independent-scan', repeatSource.prior.handoff],
  ['only-one-scan-in-analysis-scope', alter(repeatSource.prior.handoff, 'receipt.original', { scope: 'expression_analysis' })],
  ['stale-original-turn', repeatSource.handoff, repeatSource.raw.replace('clover', 'dahlia')],
  ['prior-receipt-stage-is-wrong', alter(repeatSource.handoff, 'receipt.original', { scope: 'syntax_to_semantics' })],
  ['fresh-receipt-stage-is-wrong', alter(repeatSource.handoff, 'receipt.fresh', { scope: 'syntax_to_semantics' })],
  ['initial-receipt-does-not-write-result', alter(repeatSource.handoff, 'receipt.original', { writes: 'original.item.0' })],
  ['fresh-result-not-in-receipt', alter(repeatSource.handoff, 'receipt.fresh', { writes: 'fresh.item.0' })],
  ['inventory-order-differs', alter(repeatSource.handoff, 'fresh', { input: [ref(delimiter), '$turn'] })],
  ['unverified-recheck', alter(repeatSource.handoff, 'fresh.result', { status: 'invalid', reason: 'inventory' })],
  ['different-trailing-gap', alter(repeatSource.handoff, 'fresh.result', { trailing_gap: q(' ') })],
  ['different-original-snapshot', alter(repeatSource.handoff, 'fresh.result', { input_text: q('Repeat “clover”!') })],
  ['missing-application-proof', repeatSource.handoff, remove(repeatSource.raw, 'application')],
]) validationCase('source-scan-pair-rejections', name, repeatSource, { context, input, expected: '' });

function tupleMismatch(name, proof, change, exclude) {
  validationCase('source-recheck-retains-only-certified-tuples', name, proof, {
    context: change(proof.handoff),
    expected: formatSop(proof.copies.filter(({ id }) => !exclude.includes(id))),
  });
}
tupleMismatch('region-body-bytes-differ', repeatSource,
  input => alter(input, 'fresh.region.0', { text: q('Clover') }), ['seal.original.region.0', 'seal.original.item.1']);
tupleMismatch('gap-differs', repeatSource, input => alter(input, 'fresh.item.1', { gap: q('\t') }), ['seal.original.item.1']);
tupleMismatch('punctuation-differs', repeatSource, input => alter(input, 'fresh.item.2', { text: q('!') }), ['seal.original.item.2']);
tupleMismatch('terminal-item-lacks-producer-receipt', repeatSource,
  input => alter(input, 'receipt.fresh', { writes: ['fresh.result', 'fresh.region.0', 'fresh.item.0', 'fresh.item.1'] }),
  ['seal.original.item.2']);
tupleMismatch('literal-region-cannot-switch-identical-copies', sourceProof(physicalBlueprints.get('three-identical-literals')),
  input => alter(input, 'fresh.item.1', { region: '$fresh.region.1' }), ['seal.original.item.1']);
tupleMismatch('ordered-tape-inventory-must-follow-index', repeatSource,
  input => alter(input, 'fresh.result', { item: ['$fresh.item.0', '$fresh.item.2', '$fresh.item.1'] }), []);

const mixedSource = sourceProof(ownedBlueprint, {
  context: sop(act, nominal, formatSop([verbSpan, innerSpan])),
  inventory: ['$turn', ref(delimiter), '$act', '$payload', '$verb.span', '$inner.span'],
  ownership: [
    { span: verbSpan, ownerValues: ['Echo'], scope: 'outside' },
    { span: innerSpan, ownerValues: ['branch'], scope: 'literal', regionIndex: 0 },
  ],
});
validationCase('source-occurrence-recheck', 'outside-and-literal-owners', mixedSource);
tupleMismatch('owner-value-snapshot-differs', mixedSource,
  input => alter(input, 'fresh.occurrence.0', { owner_value: [q('Echo'), q('Say')] }),
  ['seal.original.occurrence.0']);
tupleMismatch('literal-occurrence-scope-differs', mixedSource,
  input => alter(input, 'fresh.occurrence.1', { scope: 'crossing', region: undefined }),
  ['seal.original.occurrence.1']);
tupleMismatch('lexical-ordinal-differs', mixedSource,
  input => alter(input, 'fresh.occurrence.0', { occurrence: 2 }), ['seal.original.occurrence.0']);
tupleMismatch('source-address-differs', mixedSource,
  input => alter(input, 'fresh.occurrence.0', { origin: '$inner.span' }), ['seal.original.occurrence.0']);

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
  const [left, operation, right] = expression.split(' ');
  const root = right ? sop(
    wire('left', 'plan.arithmetic_node', { op: 'literal', literal: q(left) }),
    wire('right', 'plan.arithmetic_node', { op: 'literal', literal: q(right) }),
    wire('root', 'plan.arithmetic_node', { op: { '+': 'add', '-': 'subtract', '/': 'divide' }[operation], left: '$left', right: '$right' }),
  ) : wire('root', 'plan.arithmetic_node', { op: 'literal', literal: q(left) });
  return sop(defaults('expression-grammar'), root, answerHandoff('Compute ' + expression + '.', [imperative], kind),
    wire('expression', 'ground.expression', {
      source: '$q', turn: '$turn', input: ref(grammar), text: q(expression), start: 8, end: 8 + expression.length,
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

const turnNumber = number => wire('now', 'turn.context', { number });
const artifactWire = ({ id = 'artifact', kind, text, number = 7, reply = 'reply', evidence = 'result', required }) =>
  wire(id, 'session.artifact', {
    kind, text: q(text), turn: number, reply_id: q(reply), evidence_id: q(evidence), required_count: required,
  });
const unitWire = ({ id = 'unit', artifact = 'artifact', role, predicate, argument, budget, text, start, end, origin, originTurn = 7 }) =>
  wire(id, 'session.required_unit', {
    artifact: ref(artifact), role, predicate, argument: q(argument), budget, text: q(text),
    start, end, origin_id: q(origin), origin_turn: originTurn,
  });
const replyWires = (text, status, scope) => sop(
  wire('reply.template', 'cnl.template', { scope, status, pattern: q('{text}') }),
  wire('reply', 'chat.reply', { source: '$result', template: '$reply.template', result: status, text: q(text) }),
);

function sessionCase(family, name, fixture, change = {}) {
  add('session_export', family, name, {
    context: change.context ?? fixture.context,
    input: change.input ?? fixture.input,
    expected: change.expected ?? fixture.expected,
    exact: true,
  });
}

const artifactProof = (kind, text, context, evidence, status, scope, options = {}) => ({
  context, input: sop(evidence, replyWires(text, status, scope)),
  expected: artifactWire({ kind, text, ...options }), kind, text,
});

function factualArtifact(kind, label, text, number = 7) {
  const relation = kind === 'definition' ? 'kind_definition' : 'description';
  const context = sop(
    turnNumber(number), '@clause syntax.clause form=interrogative verb="is" subject=$label',
    '@label syntax.nominal head=' + q(label), '@method plan.method operation=lookup limit=1',
    wire('goal', 'plan.goal', { source: '$clause', relation, label: q(label) }),
    wire('step', 'plan.step', { goal: '$goal', method: '$method', operation: 'lookup', limit: 1,
      relation, label: q(label.toLowerCase()) }),
  );
  const evidence = sop(
    wire('record', 'kb.record', { label: q(label), relation, value: q(text), source: 'fixture', source_id: q('source:record') }),
    wire('result', 'tool.result', { step: '$step', status: 'found', relation, evidence: '$record', label: q(label), value: q(text) }),
  );
  return artifactProof(kind, text, context, evidence, 'found', undefined, { number });
}

function excerptArtifact(kind, text, number = 7) {
  const context = sop(turnNumber(number),
    '@clause syntax.clause form=imperative verb="Describe" complement=$noun', '@noun syntax.nominal head="lighthouse"',
    '@method plan.method operation=lookup limit=1', '@lookup.goal plan.goal source=$clause relation=description label="lighthouse"',
    '@lookup.step plan.step goal=$lookup.goal method=$method operation=lookup limit=1 relation=description label="lighthouse"',
    wire('goal', 'plan.artifact_goal', { source: '$clause', object: '$noun', artifact: kind }),
    '@bound plan.output_bound goal=$goal source=$noun unit=sentence min=1 max=1');
  const evidence = sop(
    wire('record', 'kb.record', { label: q('lighthouse'), relation: 'description', value: q(text + ' The beacon still operates.'),
      source: 'fixture', source_id: q('source:excerpt') }),
    wire('lookup', 'tool.result', { step: '$lookup.step', status: 'found', relation: 'description', label: q('lighthouse'),
      value: q(text + ' The beacon still operates.'), evidence: '$record' }),
    wire('part', 'cnl.source_span', { source: '$record', start: 0, end: text.length, text: q(text) }),
    wire('result', 'cnl.excerpt_result', { lookup: '$lookup', source: '$record', bound: '$bound', text: q(text),
      span: '$part', status: 'excerpt_found' }),
  );
  return artifactProof(kind, text, context, evidence, 'excerpt_found', 'excerpt', { number });
}

function storyArtifact(text, scope = 'story', number = 7) {
  const context = sop(turnNumber(number),
    '@clause syntax.clause form=imperative verb="Write" complement=$noun',
    '@noun syntax.nominal head="story"',
    '@goal plan.artifact_goal source=$clause object=$noun artifact=story',
    '@scene state.problem domain=named_character entity="a fox cub" initial=lost target=safe',
    '@action.1 state.action domain=named_character event=locate priority=0 requires=lost adds=found',
    '@action.2 state.action domain=named_character event=guide priority=0 requires=found adds=safe',
    '@plan plan.state_plan goal=$goal binding=$actor problem=$scene status=ready step=$step.1 step=$step.2',
    '@step.1 plan.state_step plan=$plan action=$action.1 ordinal=1 before=lost after=lost after=found',
    '@step.2 plan.state_step plan=$plan action=$action.2 ordinal=2 previous=$step.1 before=lost before=found after=lost after=found after=safe',
    wire('actor', 'plan.actor_binding', { goal: '$goal', domain: 'named_character', actor: q('Noor'),
      role: scope === 'story_role' ? q('a guide') : undefined }),
  );
  return artifactProof('story', text, context, wire('result', 'tool.state_result', {
    plan: '$plan', problem: '$scene', binding: '$actor', status: 'state_found', step: ['$step.1', '$step.2'],
  }), 'state_found', scope, { number });
}

function extractArtifact(text, mode = 'max', prior, units = [], number = 7) {
  const harvest = prior ? '$prior' : '$passage';
  const header = 'Extract one sentence';
  const body = text + ' The rest was extraneous.';
  const context = sop(turnNumber(number),
    prior ? artifactWire({ ...prior, id: 'prior' }) : sop(turnText(header + ': ' + body), passage(body, header, 'nlu.envelope.extract')),
    units.map(unit => unitWire({
      ...unit, id: 'old.' + unit.id, artifact: 'prior',
      start: unit.priorStart ?? unit.start, end: unit.priorEnd ?? unit.end,
    })));
  const evidence = sop(
    wire('segment', 'tool.segment_extract', { input: harvest }),
    wire('select', 'tool.select_extract', { input: [harvest, '$span'], invocation: '$segment', status: 'ready' }),
    wire('span', 'tool.source_sentence', { passage: harvest, start: 0, end: text.length, text: q(text) }),
    wire('selection', 'tool.extract_selection', {
      invocation: '$select', passage: prior ? '$prior' : '$passage', status: 'extract_found', mode, limit: 1,
      strict_reduction: prior ? true : undefined, span: '$span',
    }),
    wire('result', 'tool.extract_result', { selection: '$selection', status: 'extract_found', value: q(text),
      required_count: prior?.required }),
    units.map(unit => wire('copy.' + unit.id, 'tool.extract_required_unit', {
      result: '$result', requirement: ref('old.' + unit.id), text: q(unit.text), start: unit.start, end: unit.end,
    })),
  );
  const proof = artifactProof(prior?.kind ?? 'summary', text, context, evidence, 'extract_found', prior ? 'artifact_revision' : 'extract',
    { required: prior?.required, number });
  proof.expected = sop(proof.expected, units.map(unit => unitWire({ ...unit, artifact: 'artifact' })));
  return proof;
}

function editArtifact(text, number = 7) {
  const header = 'Expand contractions';
  const source = "We're ready. We'll leave.\r\n🗺";
  const context = sop(turnNumber(number), turnText(header + ': ' + source), passage(source, header, 'nlu.envelope.edit'),
    '@clause syntax.clause form=imperative verb="Expand"',
    '@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions',
    '@policy tool.edit_policy boundary=word quotes=literal max_chars=1000 max_candidates=8',
    '@method plan.edit_method requirement=expand_contractions family=fixture policy=$policy claim=literal_edit',
    `@rule.1 tool.edit_rule family=fixture from="We're" to="We are"`,
    `@rule.2 tool.edit_rule family=fixture from="We'll" to="We will"`,
    `@span.1 tool.edit_span passage=$passage rule=$rule.1 start=0 end=5 original="We're" replacement="We are"`,
    `@span.2 tool.edit_span passage=$passage rule=$rule.2 start=13 end=18 original="We'll" replacement="We will"`,
    '@editor plan.edit_step goal=$goal passage=$passage method=$method policy=$policy rule=$rule.1 rule=$rule.2 claim=literal_edit');
  return artifactProof('edited_text', text, context, wire('result', 'tool.edit_result', {
    plan: '$editor', passage: '$passage', status: 'changed', span: ['$span.1', '$span.2'], text: q(text),
  }), 'edit_changed', 'edit', { number });
}

const summary = extractArtifact('The main gate reopened.', 'max');
const revision = extractArtifact('The previous note still applies.', 'exact',
  { kind: 'note', text: 'The previous note still applies. This part can go.', number: 4, reply: 'older', evidence: 'older.result' });
const protectedHeading = {
  id: 'address', role: 'audience', predicate: 'address', argument: 'Aida', budget: 'structural',
  text: 'Dear Aida,\n\n', start: 0, end: 12, origin: 'template.address', originTurn: 4,
};
const protectedSentence = {
  id: 'intent', role: 'communicative_intent', predicate: 'request', argument: 'the amended agenda', budget: 'sentence',
  text: 'Please send the amended agenda.', start: 12, end: 43, origin: 'template.intent', originTurn: 4,
};
const protectedRevision = extractArtifact(protectedHeading.text + protectedSentence.text, 'max', {
  kind: 'letter', text: protectedHeading.text + protectedSentence.text + '\nA lengthy background detail.',
  number: 4, required: 2, reply: 'older', evidence: 'older.result',
}, [protectedHeading, protectedSentence]);
const actualDefinition = factualArtifact('definition', 'mycelium', 'The network of filaments in a fungus.');
const fullDescription = factualArtifact('description', 'Café Meridian', 'Café Meridian serves “house blend” coffee. ☕');
const limitedDescription = excerptArtifact('description', 'The fog lifted by dawn.');
const limitedParagraph = excerptArtifact('paragraph', 'Oars creaked while the current carried the ferry.');
const reportedEdit = editArtifact('We are ready. We will leave.\r\n🗺');
const resolvedStory = storyArtifact('Noor found the cub. Noor led it to shelter.');
const namedStory = storyArtifact('Noor was a guide. Noor led the cub to shelter.', 'story_role', 11);

for (const [name, fixture] of [
  ['description', fullDescription], ['definition', actualDefinition], ['bounded-description', limitedDescription],
  ['bounded-paragraph', limitedParagraph], ['summary-maximum', summary],
  ['summary-exact', extractArtifact('One crane remained.', 'exact')], ['literal-edit', reportedEdit],
  ['plain-story', resolvedStory], ['story-with-named-role', namedStory],
  ['unprotected-revision', revision], ['protected-revision', protectedRevision],
]) {
  sessionCase('delivered-artifact-routes', name, fixture);
  sessionCase('export-addresses-current-turn', name + '-no-turn', fixture,
    { context: remove(fixture.context, 'now'), expected: '' });
  sessionCase('export-addresses-current-turn', name + '-new-turn', fixture, {
    context: alter(fixture.context, 'now', { number: 19 }), expected: fixture.expected.replace(/\bturn=(7|11)\b/u, 'turn=19'),
  });
  sessionCase('export-requires-published-reply', name + '-no-public-reply', fixture,
    { input: remove(fixture.input, 'reply'), expected: '' });
  sessionCase('export-requires-published-reply', name + '-foreign-result', fixture, {
    input: sop(alter(fixture.input, 'reply', { source: '$unknown.result' }),
      '@unknown.result tool.arithmetic_value root=true status=found value="7"'), expected: '',
  });
}

for (const [name, fixture, id, changes] of [
  ['record-text-mismatch', fullDescription, 'record', { value: q('Original text differs.') }],
  ['description-record-label-mismatch', fullDescription, 'record', { label: q('Other Café') }],
  ['factual-reply-was-wrapped', fullDescription, 'reply', { text: q('Here is the description: ' + fullDescription.text) }],
  ['definition-several-records', actualDefinition, 'result', { evidence: ['$record', '$record.duplicate'] }],
  ['incorrect-definition-relation', actualDefinition, 'result', { relation: 'description' }],
  ['wrong-excerpt-status', limitedDescription, 'result', { status: 'excerpt_short' }],
  ['excerpt-does-not-exhibit-a-sourced-span', limitedDescription, 'result', { span: undefined }],
  ['summary-selection-does-not-exhibit-a-sourced-span', summary, 'selection', { span: undefined }],
  ['summary-selection-was-limited', summary, 'selection', { status: 'extract_limit' }],
  ['summary-reply-is-an-exact-mismatch', summary, 'reply', { text: q('The gate reopened.') }],
  ['literal-edit-has-no-edited-span', reportedEdit, 'result', { span: undefined }],
  ['literal-edit-result-is-a-refusal', reportedEdit, 'result', { status: 'unchanged' }],
  ['story-no-delivered-events', resolvedStory, 'result', { step: undefined }],
  ['story-unreachable-is-not-a-delivered-artifact', namedStory, 'result', { status: 'state_unreachable' }],
  ['revision-no-source-reduction', revision, 'selection', { strict_reduction: false }],
  ['protected-revision-wrong-required-count', protectedRevision, 'result', { required_count: 1 }],
]) {
  const input = alter(fixture.input, id, changes);
  const extraEvidence = name === 'definition-several-records'
    && '@record.duplicate kb.record label="mycelium" relation=kind_definition value="The network of filaments in a fungus." source=fixture source_id="source:second"';
  sessionCase('export-rejects-crossed-or-failed-evidence', name, fixture, { input: sop(input, extraEvidence), expected: '' });
}
sessionCase('export-rejects-crossed-or-failed-evidence', 'partial-edit-has-no-literal-edit-export', reportedEdit, {
  context: alter(reportedEdit.context, 'editor', { claim: 'partial_edit' }), expected: '',
});
sessionCase('export-rejects-crossed-or-failed-evidence', 'story-template-scope-is-foreign', namedStory, {
  input: alter(namedStory.input, 'reply.template', { scope: 'other' }), expected: '',
});
const removedPreamble = 'Context is available on the noticeboard.\n';
const rebasedRevision = extractArtifact(protectedHeading.text + protectedSentence.text, 'max', {
  kind: 'letter', text: protectedHeading.text + removedPreamble + protectedSentence.text,
  number: 4, required: 2, reply: 'older', evidence: 'older.result',
}, [protectedHeading, {
  ...protectedSentence,
  priorStart: protectedSentence.start + removedPreamble.length,
  priorEnd: protectedSentence.end + removedPreamble.length,
}]);
sessionCase('export-revision-requirements', 'rebased-unit-retains-original-evidence', rebasedRevision);
sessionCase('export-revision-requirements', 'unmatched-protected-copy-is-not-exported', protectedRevision, {
  input: alter(protectedRevision.input, 'copy.intent', { text: q('A different demand.') }),
  expected: remove(protectedRevision.expected, 'intent'),
});
sessionCase('export-revision-requirements', 'revision-without-required-count-cannot-use-protected-artifact', protectedRevision, {
  input: alter(protectedRevision.input, 'result', { required_count: undefined }), expected: '',
});
function literalDocument(format, body, audience, number = 7) {
  const directive = 'Draft a ' + format + (audience ? ' to ' + audience : '');
  const heading = audience ? (format === 'letter' ? 'Dear ' + audience + ',\n\n' : 'To: ' + audience + '\n\n') : '';
  const text = heading + body;
  const context = sop(
    turnNumber(number), turnText(directive + ': ' + body), passage(body, directive, 'nlu.envelope.document'),
    '@directive syntax.clause form=imperative verb="Draft" complement=$noun',
    '@noun syntax.nominal head=' + q(format),
    audience && '@recipient syntax.nominal head=' + q(audience),
    audience && '@to syntax.relation from=$directive to=$recipient marker="to"',
    wire('goal', 'plan.document_goal', { request: '$turn', clause: '$directive', artifact: '$noun', format }),
    wire('content', 'plan.document_role', { goal: '$goal', role: 'content', value: q(body), evidence: '$passage' }),
    audience && wire('audience', 'plan.document_role', {
      goal: '$goal', role: 'audience', value: q(audience), evidence: '$to', target: '$recipient',
    }),
    wire('ready', 'plan.document_ready', { goal: '$goal', format, content_role: '$content', content: q(body),
      audience: audience === undefined ? undefined : q(audience) }),
    wire('step', 'plan.document_step', { ready: '$ready', layout: '$layout', passage: '$passage',
      content: q(body), audience: audience === undefined ? undefined : q(audience), audience_role: audience && '$audience' }),
    wire('layout', 'cnl.document_layout', { format, addressed: Boolean(audience), template: '$layout.template',
      address: audience ? (format === 'letter' ? 'salutation' : 'recipient') : undefined }),
    wire('layout.template', 'cnl.template', { scope: 'document_layout', status: 'literal',
      pattern: q(audience ? '{heading}{content}' : '{content}') }),
  );
  const evidence = sop(
    '@call tool.template_render source=$step template=$layout.template input=$step input=$layout.template',
    wire('result', 'tool.template_result', { invocation: '$call', value: q(text), required_count: audience ? 1 : undefined }),
    audience && wire('rendered.address', 'tool.template_unit', {
      result: '$result', field: 'audience', budget: 'structural', start: 0, end: heading.length, text: q(heading),
    }),
  );
  const proof = artifactProof(format, text, context, evidence, 'document_literal', 'document', { required: audience ? 1 : undefined, number });
  if (audience) proof.expected = sop(proof.expected, unitWire({
    id: 'structural', role: 'audience', predicate: 'address', budget: 'structural', argument: audience,
    text: heading, start: 0, end: heading.length, origin: 'rendered.address', originTurn: number,
  }));
  return proof;
}

for (const [format, body, audience] of [
  ['email', 'Please review the schedule.\n\nRegards, Ada', 'Ada Chen'],
  ['letter', 'The old timetable remains in force.\r\nKeep {name}.', 'Inez'],
  ['note', 'Return the brass key before dusk.'],
  ['message', 'The tram runs until 22:00. 🛤'],
  ['announcement', 'A new entrance opens tomorrow.\nUse the north stairs.'],
  ['post', '🌱 Spring planting starts Friday.'],
]) {
  const proof = literalDocument(format, body, audience);
  sessionCase('literal-document-artifact', format, proof);
  sessionCase('literal-document-artifact', format + '-rendered-body-mismatch', proof, {
    input: alter(proof.input, 'result', { value: q(body + ' Extra.') }), expected: '',
  });
  sessionCase('literal-document-artifact', format + '-source-passage-mismatch', proof, {
    context: alter(proof.context, 'passage', { text: q(body + ' Different source.') }), expected: '',
  });
  sessionCase('literal-document-artifact', format + '-foreign-format-layout', proof, {
    context: alter(proof.context, 'layout', { format: format === 'letter' ? 'note' : 'letter' }), expected: '',
  });
}

const addressedDocument = literalDocument('letter', 'The new meeting starts on time.', 'Aida');
for (const [name, id, fields] of [
  ['count-does-not-match-address-contract', 'result', { required_count: 2 }],
  ['audience-unit-is-not-structural', 'rendered.address', { budget: 'sentence' }],
  ['unit-field-is-not-audience', 'rendered.address', { field: 'body' }],
]) sessionCase('literal-document-address-evidence', name, addressedDocument, {
  input: alter(addressedDocument.input, id, fields), expected: '',
});
sessionCase('literal-document-address-evidence', 'duplicate-rendered-audience-is-ambiguous', addressedDocument, {
  input: sop(addressedDocument.input, '@extra tool.template_unit result=$result field=audience budget=structural start=0 end=12 text="Dear Aida,\\n\\n"'),
  expected: '',
});
sessionCase('literal-document-address-evidence', 'wrong-audience-role-value', addressedDocument, {
  context: alter(addressedDocument.context, 'audience', { value: q('Nour') }), expected: '',
});
sessionCase('literal-document-address-evidence', 'wrong-audience-role-goal', addressedDocument, {
  context: sop(alter(addressedDocument.context, 'audience', { goal: '$other.goal' }),
    '@other.goal plan.document_goal request=$turn clause=$directive artifact=$noun format=note'), expected: '',
});

function authoredFixture(collection, stage, name) {
  const fixture = collection.find(item => item.stage === stage && item.id.endsWith('/' + name));
  if (!fixture) throw new Error('Missing authored fixture ' + stage + '/' + name);
  return fixture;
}
const composedFixture = authoredFixture(documentComposeCases, 'session_export', 'composed-artifact');
const composedDocument = { input: composedFixture.input, expected: composedFixture.expected, context: '' };
for (const [name, id, fields] of [
  ['composition-unit-refers-to-different-result', 'call.unit.2', { result: '$other.result' }],
  ['composition-unit-has-incorrect-budget', 'call.unit.2', { budget: 'structural' }],
  ['composition-object-crossed-after-realization', 'action', { object: q('the previous agenda') }],
  ['composition-layout-format-changed', 'document.request.letter.addressed', { format: 'note' }],
]) sessionCase('composed-document-unit-evidence', name, composedDocument, {
  input: sop(alter(composedDocument.input, id, fields),
    name === 'composition-unit-refers-to-different-result'
      && '@other.result tool.template_result invocation=$call value="A separate rendering."'), expected: '',
});
sessionCase('composed-document-unit-evidence', 'missing-structural-unit-keeps-only-intent', composedDocument, {
  input: remove(composedDocument.input, 'call.unit.1'), expected: remove(composedDocument.expected, 'address_unit'),
});
sessionCase('composed-document-unit-evidence', 'duplicate-object-unit-blocks-artifact', composedDocument, {
  input: sop(composedDocument.input, '@duplicate tool.template_unit result=$result field=object budget=sentence start=12 end=30 text="Another request."'),
  expected: '',
});

function appendAuthoredCases(collection, file, rewriteExpected = fixture => fixture.expected) {
  for (const fixture of collection) {
    if (!new Set(['source_analysis', 'expression_analysis', 'expression_validation', 'effect_verification', 'session_export']).has(fixture.stage)) continue;
    cases.push({ ...fixture, expected: rewriteExpected(fixture), origin: 'eval/stages/' + file + '#' + fixture.id });
  }
}

for (const [collection, file] of [
  [answerObligationCases, 'answer-obligation-cases.mjs'],
  [documentComposeCases, 'document-compose-cases.mjs'],
  [editPipelineCases, 'edit-pipeline-cases.mjs'],
  [reshapePlanningCases, 'reshape-planning-cases.mjs'],
  [storyRealizationCases, 'story-realization-cases.mjs'],
]) appendAuthoredCases(collection, file);

// The graph-property refinement producer also binds the predicate and
// namespace. Include these in the replayed step as required by its method.
const graphProjection = authoredFixture(cases, 'effect_verification', 'projected-label-result-uses-the-original-factual-profile');
graphProjection.input = alter(graphProjection.input, 'step', {
  predicate: q('urn:capital'), subject_namespace: q('urn:entity:'),
});

// The earlier fixture helper used the layout primitive for these bytes.
// Spell out the independent Count operands and their anchors here.
function countLayoutSeal() {
  const clause = '$act';
  const turn = '$turn.input';
  const query = '$layout.initial';
  const layout = '$layout.initial.result';
  const policy = '$action.layout.default';
  const first = '$layout.initial.value.0';
  const second = '$layout.initial.value.1';
  const header = ['$turn.input.span.1', '$turn.input.span.3'];
  const argumentsByOrder = ['$arg.1', '$arg.2'];
  const inputText = 'Count "ab" in "abab".';
  const anchors = [
    ['act', 'verb', 'Count', 0, 5],
    ['object', 'head', 'ab', 7, 9],
    ['edge', 'marker', 'in', 11, 13],
    ['target', 'head', 'abab', 15, 19],
  ];
  return sop(
    wire('verified', 'ground.application_verified', {
      turn, clause, frame: '$action.count', mapping: '$action.count.ports', query, layout,
      first: second, second: first, recheck: '$layout.rechecked.result', family: 'text', operation: 'count',
      input_text: q(inputText), object: first, marked: second, argument: argumentsByOrder, header,
      input: [turn, policy, clause, ...argumentsByOrder, ...header, '$action.count.needle',
        '$action.count.haystack', '$object', '$target', '$turn.input.span.2', '$turn.input.span.4', '$edge'],
    }),
    [1, 3].map((at, index) => {
      const [owner, , text, start, end] = anchors[at];
      return wire('value.proof.' + (index + 1), 'ground.application_value_proof', {
        origin: [first, second][index], query, turn, policy, action: clause, layout,
        argument: argumentsByOrder[index], role: ['$action.count.needle', '$action.count.haystack'][index],
        owner: ref(owner), anchor: '$turn.input.span.' + (at + 1), codec: 'quoted',
        start, end, container_start: start - 1, container_end: end + 1, text: q(text),
      });
    }),
    anchors.map(([owner, field, text, start, end], index) => wire('anchor.proof.' + (index + 1), 'ground.application_anchor_proof', {
      turn, source: ref(owner), field, occurrence: 1, first: index, last: index, start, last_start: start, end, text: q(text),
      origin: '$turn.input.span.' + (index + 1), query, layout, owner_value: q(text),
    })),
  );
}
appendAuthoredCases(actionApplicationCases, 'action-application-cases.mjs', fixture =>
  fixture.id.endsWith('/seal-exact-layout') ? countLayoutSeal() : fixture.expected);

appendAuthoredCases(sourceFormCases, 'source-form-cases.mjs', fixture => {
  if (fixture.id.endsWith('/independent-recheck-attests-complete-tape')) {
    return sourceProof(repeatBlueprint).expected.replaceAll('$turn', '$turn.input');
  }
  if (fixture.id.endsWith('/formatted-source-tape-rechecks-both-fragments')) {
    return sourceProof(formattedBlueprint, { first: 'formatted_original', fresh: 'formatted_fresh' })
      .expected.replaceAll('$turn', '$turn.input');
  }
  return fixture.expected;
});

const originalNeutral = [num('13'), op('plus', 'plus_word', ['plus', 'positive'], ' '), num('29', ' ')];
appendAuthoredCases(computationCases, 'computation-cases.mjs', fixture => {
  const plusTree = infix(1, 'plus', a, b);
  if (fixture.stage === 'expression_analysis') {
    const original = fixture.id.endsWith('/isolated-parser-publishes-only-the-original-neutral-tree');
    return formatSop(expressionObservation(original ? originalNeutral : joinTokens, plusTree, 8,
      { includeCall: false }).outputs).replaceAll('$turn', '$turn.input');
  }
  if (fixture.id.endsWith('/seals-exact-ordered-operator-and-operands')) {
    return expressionProof(originalNeutral, plusTree, { witness: 'expr', turnId: 'turn.input' }).expected;
  }
  if (fixture.id.endsWith('/a-declared-symbol-and-identifier-alias-can-be-adjacent')) {
    return expressionProof(symbolJoinTokens, plusTree, { witness: 'expr', turnId: 'turn.input' }).expected;
  }
  return fixture.expected;
});

export { cases };

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command = '--check', ...extra] = process.argv.slice(2);
  if (extra.length || !['--check', '--write'].includes(command)) {
    throw new Error('Usage: node tools/eval-library-cases-low.mjs [--check|--write]');
  }
  const stageCounts = new Map();
  const expectedFiles = new Map();
  const ids = new Set();
  for (const fixture of cases) {
    if (ids.has(fixture.id)) throw new Error('Duplicate fixture ID ' + fixture.id);
    ids.add(fixture.id);
    const stageDirectory = stageCaseDirectory(fixture.stage);
    const directory = fileURLToPath(stageDirectory);
    const filename = stageCaseFilename(fixture.id);
    const path = resolve(directory, filename);
    if (!expectedFiles.has(directory)) expectedFiles.set(directory, new Set());
    expectedFiles.get(directory).add(filename);
    const content = writeStageCase(fixture);
    if (command === '--write') {
      mkdirSync(stageDirectory, { recursive: true });
      writeFileSync(path, content);
    } else if (readFileSync(path, 'utf8') !== content) {
      throw new Error('Fixture differs from the authoring contract: ' + path);
    }
    stageCounts.set(fixture.stage, (stageCounts.get(fixture.stage) ?? 0) + 1);
  }
  if (command === '--check') {
    const migratedSources = new Set(cases.map(({ origin }) => origin.split('#')[0]).filter(origin => origin.startsWith('eval/stages/')));
    for (const [directory, expected] of expectedFiles) {
      for (const filename of readdirSync(directory)) {
        if (!filename.endsWith('.md') || expected.has(filename)) continue;
        const path = resolve(directory, filename);
        const { origin } = readStageCase(readFileSync(path, 'utf8'));
        if (origin.startsWith('independent contract fixture: ') || migratedSources.has(origin.split('#')[0])) {
          throw new Error('Unexpected generated fixture: ' + path);
        }
      }
    }
  }
  console.log(JSON.stringify(Object.fromEntries(stageCounts)));
}
