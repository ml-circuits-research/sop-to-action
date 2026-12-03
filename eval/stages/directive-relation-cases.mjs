import { attrFirst, formatSop, parseSop } from '../../src/core/sop.mjs';
import { lexicalSpans } from '../../src/nlu/lexical-spans.mjs';

export const directiveRelationCases = [];

const boundary = 'nlu.envelope.reshape';
const body = 'The labels and wording remain visible with the original text.';
const directive = '@request syntax.clause form=imperative verb="Reformat" complement=$report';
const subject = '@report syntax.nominal dependent="this" head="report"';
const suppression = ['sem.forms.2', 'sem.forms.6', 'nominal.phrase.policy'];

function addCase(name, header, grammar, {
  pending = false, expectedPorts = [], policy = [], withoutDefaults = [], mutate = wires => wires, absent,
} = {}) {
  const text = header + ': ' + body;
  const spans = lexicalSpans('turn', header, grammar.join('\n'));
  const lexical = (source, field) => {
    const witness = spans.find(wire => attrFirst(wire, 'source') === source && attrFirst(wire, 'field') === field);
    if (!witness) throw new Error('Missing aligned fixture ' + field + ' for ' + source);
    return '$' + witness.id;
  };
  const expected = [
    '@local sem.supplied_directive turn=$turn passage=$passage envelope=$' + boundary
      + ' clause=$request form=imperative verb="reformat" verb_span=' + lexical('request', 'verb')
      + (pending ? ' pending_coordination=$group' : ''),
    ...expectedPorts.map(({ owner, target, members, policy: declaredPolicy }, index) =>
      '@port' + index + ' sem.directive_relation turn=$turn directive=$local passage=$passage edge=$edge'
      + ' from=$' + owner + ' to=$' + target + ' policy=$' + declaredPolicy
      + ' marker_span=' + lexical('edge', 'marker') + ' target_span=' + lexical(target, 'head')
      + (members ? ' group=$group conjunction_span=' + lexical('group', 'conjunction')
        + members.map(member => ' member=$' + member).join('') : '')),
  ].join('\n');
  const input = formatSop(mutate([
    ...parseSop([
      '@turn turn.input text=' + JSON.stringify(text),
      '@passage turn.passage turn=$turn boundary=' + JSON.stringify(boundary) + ' directive_end=' + header.length
        + ' start=' + (header.length + 2) + ' end=' + text.length + ' text=' + JSON.stringify(body),
      ...grammar, ...policy,
    ].join('\n')),
    ...spans,
  ]));
  directiveRelationCases.push({
    id: 'syntax_to_semantics/directive-relation/' + name,
    stage: 'syntax_to_semantics', family: 'directive-relation',
    input, expected, withoutDefaults: [...suppression, ...withoutDefaults], ...(absent && { absent }),
  });
}

function grouping(members, { marker = 'with', conjunction = 'and' } = {}) {
  const phrase = members.slice(0, -1).join(', ') + ' ' + conjunction + ' ' + members.at(-1);
  return [
    'Reformat this report ' + marker + ' ' + phrase,
    [
      directive, subject,
      '@edge syntax.relation from=$request to=$group marker=' + JSON.stringify(marker),
      ...members.map(member => '@' + member + ' syntax.nominal head=' + JSON.stringify(member)),
      '@group syntax.coordination conjunction=' + JSON.stringify(conjunction)
        + members.map(member => ' conjunct=$' + member).join(''),
    ],
  ];
}

const exactPorts = (members, policy = 'directive.relation.with') =>
  members.map(target => ({ owner: 'request', target, members, policy }));

const pair = ['items', 'wording'];
const triple = ['counts', 'items', 'wording'];
const eight = ['alder', 'birch', 'cedar', 'elm', 'fir', 'holly', 'maple', 'oak'];
for (const [name, members] of [['two', pair], ['three', triple], ['eight', eight]]) {
  addCase('exact-' + name + '-ordered-members', ...grouping(members), {
    pending: true, expectedPorts: exactPorts(members),
  });
}

addCase('direct-complement-keeps-written-owner', 'Reformat this report with two points', [
  directive, subject, '@edge syntax.relation from=$report to=$points marker="with"',
  '@points syntax.nominal dependent="two" head="points"',
], { expectedPorts: [{ owner: 'report', target: 'points', policy: 'directive.relation.with' }],
  absent: { port0: ['group', 'member', 'conjunction_span'] } });

addCase('nine-members-keep-coordination-pending', ...grouping([...eight, 'pine']), { pending: true });
addCase('disjunction-remains-pending', ...grouping(pair, { conjunction: 'or' }), { pending: true });
addCase('declared-marker-policy-removed', ...grouping(pair), {
  pending: true, withoutDefaults: ['directive.relation.with'],
});
addCase('unseen-marker-needs-a-policy', ...grouping(pair, { marker: 'via' }), { pending: true });
addCase('unseen-marker-uses-declared-policy', ...grouping(pair, { marker: 'via' }), {
  pending: true, expectedPorts: exactPorts(pair, 'fixture.relation.via'),
  policy: ['@fixture.relation.via sem.directive_relation_policy marker="via" conjunction="and"'],
});

const change = (wires, choose, slot, tokens) => wires.map(wire => choose(wire)
  ? { ...wire, attrs: { ...wire.attrs, [slot]: tokens } }
  : wire);
const on = id => wire => wire.id === id;
for (const [name, members, update] of [
  ['ambiguous-parent-is-unresolved', pair, wires => change(wires, on('edge'), 'attachment', ['ambiguous'])],
  ['singleton-group-is-malformed', pair, wires => change(wires, on('group'), 'conjunct', ['$items'])],
  ['duplicate-member-is-unresolved', pair, wires => change(wires, on('group'), 'conjunct', ['$items', '$items', '$wording'])],
  ['wrong-nonfinal-member-order', triple, wires => change(wires, on('group'), 'conjunct', ['$items', '$counts', '$wording'])],
  ['crossed-marker-owner-is-unresolved', pair, wires => change(wires,
    wire => wire.type === 'turn.lexical_span' && attrFirst(wire, 'source') === 'edge', 'source', ['$report'])],
]) addCase(name, ...grouping(members), { pending: true, mutate: update });
