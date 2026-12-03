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

function example(id, header, syntax, expected = '', { extra = [], withoutDefaults, remove } = {}) {
  const text = header + ': ' + body;
  const scope = suppliedPlanningEvidence(header, syntax, 'clause', 'nominal_operation');
  suppliedNominalOperationCases.push({
    id: [stage, family, id].join('/'), stage, family,
    input: [
      '@turn turn.input text=' + JSON.stringify(text),
      '@passage turn.passage turn=$turn boundary="nlu.envelope.nominal_operation" directive_end=' + header.length
        + ' start=' + (header.length + 2) + ' end=' + text.length + ' text=' + JSON.stringify(body),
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
