import { attrFirst, parseSop } from "../../src/core/sop.mjs";
import { suppliedPlanningEvidence } from './supplied-directive-cases.mjs';

export const suppliedNominalOperationCases = [];
const body = 'The gates opened after the rain. Three visitors entered.';
const stage = 'syntax_to_plan';
const family = 'supplied-nominal-operation';
const directive = '@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact';
const recipient = '@recipient syntax.nominal head="me"';
const summary = '@artifact syntax.nominal head="summary" dependent="a"';
const report = '@object syntax.nominal head="report" dependent="this"';
const of = '@of syntax.relation marker="of" from=$artifact to=$object';
const base = [directive, recipient, summary, report, of];
const exact = (count) => '@goal plan.extract_goal source=$clause passage=$passage mode='
  + (count ? 'exact limit=' + count : 'max');
const bullets = '@goal plan.reshape_goal source=$passage clause=$clause input_unit=sentence output_layout=bullet_lines count=2';
const count = '@count syntax.nominal head="sentences" dependent="two"';
const inOuter = '@in syntax.relation marker="in" from=$clause to=$count';
const scopedForm = (head, ...dependents) =>
  '@artifact syntax.nominal head=' + JSON.stringify(head) + dependents.map(word => ' dependent=' + JSON.stringify(word)).join('');
const replace = (syntax, wire, value) => syntax.map(row => row === wire ? value : row);

function example(id, header, syntax, expected = '', { extra = [], withoutDefaults, remove, body: fixtureBody = body } = {}) {
  const text = header + ': ' + fixtureBody;
  const scope = suppliedPlanningEvidence(header, syntax, 'clause', 'nominal_operation');
  suppliedNominalOperationCases.push({
    id: [stage, family, id].join('/'), stage, family,
    input: [
      '@turn turn.input text=' + JSON.stringify(text),
      '@passage turn.passage turn=$turn boundary="nlu.envelope.nominal_operation" directive_end=' + header.length
        + ' start=' + (header.length + 2) + ' end=' + text.length + ' text=' + JSON.stringify(fixtureBody),
      ...syntax, ...(remove ? scope.map(remove) : scope), ...extra,
    ].join('\n'), expected, ...(withoutDefaults && { withoutDefaults }),
  });
}

example('direct-recipient-and-default-budget', 'Give me a summary of this report', base, exact());
example('count-is-owned-by-summary-not-source', 'Give me a one-sentence summary of this report',
  replace(base, summary, scopedForm('summary', 'a', 'one', 'sentence')), exact(1));
example('counted-nominal-conflicts-with-external-budget', 'Give me a one-sentence summary of this report in two sentences', [
  ...replace(base, summary, scopedForm('summary', 'a', 'one', 'sentence')), count, inOuter,
]);
example('external-count-stays-on-summary', 'Give me a summary of this report in two sentences', [...base, count, inOuter], exact(2));
example('other-recipient-is-unresolved', 'Give Lea a summary of this report', replace(base, recipient,
  '@recipient syntax.nominal head="Lea"'));
example('additional-recipient-relation-is-unresolved', 'Give me a summary of this report for Lea', [
  ...base, '@lea syntax.nominal head="Lea"', '@for syntax.relation marker="for" from=$clause to=$lea',
]);
example('relative-budget-remains-grounded', 'Give me a summary of this report that follows in two sentences', [
  ...base, '@relative syntax.clause form=declarative verb="follows"',
  '@that syntax.relation marker="that" from=$object to=$relative',
  count, inOuter.replace('from=$clause', 'from=$relative'),
], exact(2));
example('postposed-source-selector-is-owned', 'Give me a summary of the report below',
  replace(replace(base, directive, directive + ' modifier="below"'), report, report.replace('"this"', '"the"')), exact());
example('source-topic-may-not-be-dropped', 'Give me a summary of this report about ports', [
  ...base, '@topic syntax.nominal head="ports"', '@about syntax.relation marker="about" from=$object to=$topic',
]);
example('unverified-recipient-span-cannot-authorize', 'Give me a summary of this report', base, '', {
  remove: block => block.split('\n').filter(line => !line.includes('source=$recipient field=head')).join('\n'),
});
example('unverified-nominal-count-cannot-authorize', 'Give me a one-sentence summary of this report',
  replace(base, summary, scopedForm('summary', 'a', 'one', 'sentence')), '', {
    remove: block => block.split('\n').filter(line =>
      !line.includes('source=$artifact field=dependent occurrence=2')).join('\n'),
  });
example('counted-bullet-list-uses-reshape', 'Give me a two-bullet list of this report',
  replace(base, summary, scopedForm('list', 'a', 'two', 'bullet')), bullets);
example('plain-list-invents-no-layout', 'Give me a list of this report', replace(base, summary, scopedForm('list', 'a')));
example('counted-list-with-wording-preserved', 'Give me a two-bullet list of this report without changing the wording', [
  ...replace(base, summary, scopedForm('list', 'a', 'two', 'bullet')),
  '@without syntax.relation marker="without" from=$clause to=$action',
  '@action syntax.clause form=nonfinite verb="changing" complement=$words',
  '@words syntax.nominal head="wording" dependent="the"',
], bullets);
example('new-result-noun-licensed-by-policy', 'Give me a summary of this report', base, '', {
  withoutDefaults: ['supplied.operation.summary'],
  extra: ['@supplied.operation.recap ground.supplied_operation_policy artifact="recap" operation=summary unit="sentence" default_budget=true'],
});
example('substituted-result-noun-retains-same-operation', 'Give me a recap of this report',
  replace(base, summary, scopedForm('recap', 'a')), exact(), {
    withoutDefaults: ['supplied.operation.summary'],
    extra: ['@supplied.operation.recap ground.supplied_operation_policy artifact="recap" operation=summary unit="sentence" default_budget=true'],
  });

function alterSpan(block, key, alter) {
  return block.split('\n').flatMap(line => line.includes(key) ? alter(line) : [line]).join('\n');
}
const recipientHead = 'source=$recipient field=head';
const artifactCardinal = 'source=$artifact field=dependent occurrence=2';
const countedSummary = replace(base, summary, scopedForm('summary', 'a', 'one', 'sentence'));
const duplicate = line => [line, line.replace(/^@[^ ]+/u, '@duplicate_span')];
example('crossed-recipient-surface-is-rejected', 'Give me a summary of this report', base, '', {
  remove: block => alterSpan(block, recipientHead, line => [line.replace('text="me"', 'text="them"')]),
});
example('duplicate-recipient-witness-is-rejected', 'Give me a summary of this report', base, '', {
  remove: block => alterSpan(block, recipientHead, duplicate),
});
example('duplicate-count-witness-is-rejected', 'Give me a one-sentence summary of this report', countedSummary, '', {
  remove: block => alterSpan(block, artifactCardinal, duplicate),
});

const describedList = (unit, number = 'two', descriptor = 'bullet') => scopedForm('list', 'a', number, unit, descriptor);
const separateList = scopedForm('list', 'a', 'bullet');
const from = '@from syntax.relation marker="from" from=$artifact to=$object';
const quantities = [
  '@amount syntax.nominal head="points" dependent="exactly" dependent="two"',
  '@amount_link syntax.relation marker="of" from=$artifact to=$amount',
  from.replace('from=$artifact', 'from=$amount'),
];
const explicitQuantity = [...base.slice(0, 4), ...quantities];
example('counted-descriptor-with-from', 'Give me a two-item bullet list from this report', [
  ...replace(base.slice(0, 4), summary, describedList('item')), from,
], bullets);
example('counted-descriptor-with-of', 'Give me a two-point bullet list of this report',
  replace(base, summary, describedList('point')), bullets);
example('separate-counted-format-and-source', 'Give me a bullet list of exactly two points from this report',
  replace(explicitQuantity, summary, separateList), bullets);
example('numeric-count-uses-the-same-quantity-proof', 'Give me a bullet list of 2 points from this report',
  replace(replace(explicitQuantity, summary, separateList), quantities[0],
    '@amount syntax.nominal head="points" dependent="2"'), bullets);
example('separately-owned-source-suffix-is-retained', 'Give me a bullet list of exactly two points from the report below',
  replace(replace(explicitQuantity, summary, separateList), report,
    '@object syntax.nominal head="report" dependent="the" dependent="below"'), bullets);
example('count-relation-must-belong-to-output', 'Give me a bullet list from this report of exactly two points',
  replace(replace(replace(explicitQuantity, summary, separateList), quantities[1],
    quantities[1].replace('from=$artifact', 'from=$object')), quantities[2], from));
example('ordinal-does-not-specify-quantity', 'Give me a bullet list of the second points from this report',
  replace(replace(explicitQuantity, summary, separateList), quantities[0],
    '@amount syntax.nominal head="points" dependent="the" dependent="second"'));
example('competing-embedded-and-separate-counts', 'Give me a two-item bullet list of exactly two points from this report',
  replace(explicitQuantity, summary, describedList('item')));
example('unrecognized-format-descriptor', 'Give me a two-point nested list of this report',
  replace(base, summary, describedList('point', 'two', 'nested')));
example('unknown-unit-remains-unlicensed', 'Give me a two-entry bullet list of this report',
  replace(base, summary, describedList('entry')));
example('substitute-unit-policy-in-same-descriptor-frame', 'Give me a two-entry bullet list of this report',
  replace(base, summary, describedList('entry')), bullets, {
    withoutDefaults: ['supplied.operation.described_bullet_list'],
    extra: ['@supplied.operation.entries ground.supplied_operation_policy artifact="list" operation=bullet_list unit="entry" descriptor="bullet" separate=true'],
  });
example('extra-descriptor-is-not-consumed', 'Give me a two-point nested bullet list of this report',
  replace(base, summary, scopedForm('list', 'a', 'two', 'point', 'nested', 'bullet')));
example('quantity-proof-requires-unique-unit-span', 'Give me a two-point bullet list of this report',
  replace(base, summary, describedList('point')), '', {
    remove: block => alterSpan(block, 'source=$artifact field=dependent occurrence=3', duplicate),
  });

const separateHeader = 'Give me a bullet list of exactly two points from this report';
const separateGrammar = replace(explicitQuantity, summary, separateList);
const repeatedSource = 'Two is not the same as two points. The lights dimmed.';
const toRepeatedSource = (line, word) => {
  const start = separateHeader.length + 2 + repeatedSource.indexOf(word);
  return [line.replace(/start=\d+ end=\d+/u, 'start=' + start + ' end=' + (start + word.length))];
};
example('count-span-cannot-point-into-passage', separateHeader, separateGrammar, '', {
  body: repeatedSource,
  remove: block => alterSpan(block, 'source=$amount field=dependent occurrence=2', line => toRepeatedSource(line, 'two')),
});
example('unit-span-cannot-point-into-passage', separateHeader, separateGrammar, '', {
  body: repeatedSource,
  remove: block => alterSpan(block, 'source=$amount field=head', line => toRepeatedSource(line, 'points')),
});
example('unit-must-abut-format-descriptor', 'Give me a two-point bullet list of this report',
  replace(base, summary, describedList('point')), '', {
    remove: block => alterSpan(
      alterSpan(block, 'source=$artifact field=dependent occurrence=2', line => [line.replace(/first=\d+ last=\d+/u, 'first=1 last=1')]),
      'source=$artifact field=dependent occurrence=3', line => [line.replace(/first=\d+ last=\d+/u, 'first=2 last=2')],
    ),
  });

const preservationHeader = separateHeader + ' with the wording unchanged';
const compactPreservation = [
  separateGrammar[0] + ' modifier="unchanged"', ...separateGrammar.slice(1),
  '@with syntax.relation marker="with" from=$clause to=$wording attachment=ambiguous',
  '@wording syntax.nominal head="wording" dependent="the"',
];
example('closed-preservation-tail-after-quantity', preservationHeader, compactPreservation, bullets);
example('ambiguous-tail-requires-interpretation-policy', preservationHeader, compactPreservation, '', {
  withoutDefaults: ['reshape.tail_preservation_markers'],
});
example('extra-preservation-word-remains-unconsumed', separateHeader + ' with only the wording unchanged', [
  ...compactPreservation.slice(0, -1),
  compactPreservation.at(-1).replace('dependent="the"', 'dependent="only" dependent="the"'),
]);

const externalHeader = 'Give me a bullet list from this report in exactly two points';
const externalAmount = '@amount syntax.nominal head="points" dependent="exactly" dependent="two"';
const externalLink = '@amount_link syntax.relation from=$clause to=$amount marker="in" attachment=ambiguous';
const external = [...replace(base.slice(0, 4), summary, separateList), from, externalAmount, externalLink];
example('after-source-count-with-owned-ambiguous-marker', externalHeader, external, bullets);
example('after-source-count-without-marker-policy', externalHeader, external, '', {
  withoutDefaults: ['supplied.operation.external_quantity_markers'],
});
const preservationFromAmount = [
  '@with syntax.relation from=$amount to=$preservation marker="with"',
  '@preservation syntax.clause form=fragment modifier="unchanged" complement=$wording',
  '@wording syntax.nominal head="wording" dependent="the"',
];
example('coverage-composes-count-and-preservation', externalHeader + ' with the wording unchanged',
  [...external, ...preservationFromAmount], bullets);
example('coverage-retains-unlicensed-audience', externalHeader + ' for apprentices', [
  ...external, '@audience syntax.nominal head="apprentices"',
  '@for syntax.relation from=$clause to=$audience marker="for"',
]);
example('count-cannot-be-owned-by-the-source-object', externalHeader,
  replace(external, externalLink, externalLink.replace('from=$clause', 'from=$object')));
example('conflicting-embedded-and-after-source-counts-leave-residual', 'Give me a three-point bullet list from this report in exactly two points',
  replace(external, separateList, describedList('point', 'three')));
example('coverage-does-not-cover-unknown-words-in-count', 'Give me a bullet list from this report in exactly two short points',
  replace(external, externalAmount, externalAmount + ' dependent="short"'));
example('source-first-ordinal-remains-open', 'Give me a bullet list from this report in the second points',
  replace(external, externalAmount, '@amount syntax.nominal head="points" dependent="the" dependent="second"'));

// An unmarked coordination over otherwise consumed endpoints is still an
// independent syntax obligation. Its nominal targets alone cannot close it.
const coveredEndpoints = '@endpoints syntax.coordination conjunct=$recipient conjunct=$artifact';
example('coordination-over-owned-nodes-blocks-nominal-reshape', 'Give me a two-bullet list of this report', [
  ...replace(base, summary, scopedForm('list', 'a', 'two', 'bullet')), coveredEndpoints,
]);
example('coordinated-nominal-summary-keeps-closed-authority', 'Give me a summary of this report', [
  ...base, coveredEndpoints,
]);
example('second-operation-remains-outside-reshape', 'Give me a two-bullet list of this report and translate it', [
  ...replace(base, summary, scopedForm('list', 'a', 'two', 'bullet')),
  '@translate syntax.clause form=imperative verb="translate" complement=$it',
  '@it syntax.nominal head="it"',
  '@and syntax.coordination conjunction="and" conjunct=$clause conjunct=$translate',
]);

const projectedPrefix = 'Give me a bullet list from this report with ';
const projectedBase = [...replace(base.slice(0, 4), summary, separateList), from];
const zeroWording = ['change', 'no wording changes', '@change syntax.nominal head="changes" dependent="no" dependent="wording"'];
const zeroAlterations = ['alteration', 'no wording alterations', '@alteration syntax.nominal head="alterations" dependent="no" dependent="wording"'];
const twoPoints = ['amount', 'exactly two points', '@amount syntax.nominal head="points" dependent="exactly" dependent="two"'];
const unknownAudience = ['audience', 'family audiences', '@audience syntax.nominal head="audiences" dependent="family"'];
const threeItems = ['second_amount', 'three items', '@second_amount syntax.nominal head="items" dependent="three"'];

function composed(id, members, { connective = 'and', expected = bullets, mutate = nominations => nominations } = {}) {
  const ids = members.map(([member]) => member);
  const surface = members.map(([, words]) => words);
  const header = projectedPrefix + (surface.length === 2
    ? surface.join(' ' + connective + ' ')
    : surface.slice(0, -1).join(', ') + ', ' + connective + ' ' + surface.at(-1));
  const syntax = [
    ...projectedBase, ...members.map(member => member[2]),
    '@composed_edge syntax.relation from=$artifact to=$group marker="with"',
    '@group syntax.coordination conjunction=' + JSON.stringify(connective) + ids.map(id => ' conjunct=$' + id).join(''),
  ];
  const wires = parseSop(suppliedPlanningEvidence(header, syntax, 'clause', 'nominal_operation').join('\n'));
  const span = (source, field) => wires.find(wire => wire.type === 'turn.lexical_span'
    && attrFirst(wire, 'source') === source && attrFirst(wire, 'field') === field).id;
  const nominations = ids.map(target => '@projection_' + target + ' sem.directive_relation turn=$turn directive=$witness passage=$passage'
    + ' edge=$composed_edge from=$artifact to=$' + target + ' policy=$directive.relation.with'
    + ' marker_span=$' + span('composed_edge', 'marker') + ' target_span=$' + span(target, 'head')
    + ' group=$group conjunction_span=$' + span('group', 'conjunction') + ids.map(id => ' member=$' + id).join(''));
  example(id, header, syntax, expected, {
    extra: mutate(nominations),
  });
}

composed('coordinated-quantity-and-invariance', [twoPoints, zeroWording]);
composed('coordinated-invariance-before-quantity', [zeroWording, twoPoints]);
composed('three-coordinated-members-cover-exact-roles', [twoPoints, zeroWording, zeroAlterations]);
composed('unlicensed-third-member-remains-residual', [twoPoints, zeroWording, unknownAudience], { expected: '' });
composed('disjunction-is-not-a-joint-obligation', [twoPoints, zeroWording], { connective: 'or', expected: '' });
composed('conflicting-coordinated-counts-remain-unresolved', [twoPoints, threeItems, zeroWording], { expected: '' });
composed('projected-member-must-retain-original-edge', [twoPoints, zeroWording], {
  expected: '', mutate: ([quantity, preservation]) => [quantity.replace('edge=$composed_edge', 'edge=$from'), preservation],
});
composed('duplicate-projection-cannot-discharge-count', [twoPoints, zeroWording], {
  expected: '', mutate: ([quantity, preservation]) => [quantity, preservation, quantity.replace('@projection_amount', '@duplicate_projection')],
});
composed('forged-projected-order-cannot-discharge-count', [twoPoints, zeroWording], {
  expected: '', mutate: ([quantity, preservation]) => [
    quantity.replace('member=$amount member=$change', 'member=$change member=$amount'), preservation,
  ],
});
