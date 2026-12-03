import { fixtureCollection, q, ref, sop, rawWire, wire, allRefs, turnText, receipt, alter, remove } from '../../../evaluation/circuit-fixtures.mjs';
import { formatSop } from '../../../kernel/src/sop.mjs';
import { grammar, grammarInventory, operatorRef, num, plus, minus, times, leaf, infix, prefix, a, b, c, arithmetic,
  question, expressionText, expressionObservation } from '../expression_analysis/generate.mjs';
import { delimiter, word, punct, literal, sourceBlueprint, sourceObservation, physicalBlueprints, ownedBlueprint, act,
  nominal, verbSpan, innerSpan } from '../source_analysis/generate.mjs';

const { cases, add } = fixtureCollection();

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

export { cases };
