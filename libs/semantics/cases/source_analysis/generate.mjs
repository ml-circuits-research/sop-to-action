import { fixtureCollection, q, ref, sop, rawWire, wire, allRefs, turnText, passage, span } from '../../../evaluation/circuit-fixtures.mjs';
import { formatSop } from '../../../kernel/src/sop.mjs';

const { cases, add } = fixtureCollection();

const spaces = { whitespace: 'ecmascript', max_depth: 8 };
const delimiter = 'source.delimiters.default';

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

export { cases, delimiter, word, punct, literal, sourceBlueprint, sourceObservation, physicalBlueprints, ownedBlueprint, act, nominal, verbSpan, innerSpan };
