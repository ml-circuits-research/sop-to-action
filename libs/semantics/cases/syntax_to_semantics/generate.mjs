import { attrFirst, parseSop, formatSop } from '../../../kernel/src/sop.mjs';
import { loadLegacyStageCase } from '../../../evaluation/legacy-fixture.mjs';

const cases = [];

const relation = loadLegacyStageCase('syntax_to_semantics/directive-relation/direct-complement-keeps-written-owner');
const original = parseSop(relation.input);
const directive = formatSop(parseSop(relation.expected).filter(wire => wire.type === 'sem.supplied_directive'));
const span = (owner, field) => wire => wire.type === 'turn.lexical_span'
  && attrFirst(wire, 'source') === owner && attrFirst(wire, 'field') === field;
const byId = id => wire => wire.id === id;
const remove = choose => wires => wires.filter(wire => !choose(wire));
const change = (choose, attrs) => wires => wires.map(wire =>
  choose(wire) ? { ...wire, attrs: { ...wire.attrs, ...attrs } } : wire);
const duplicate = choose => wires => [...wires, ...wires.filter(choose).map(wire => ({ ...wire, id: wire.id + '.second' }))];
const add = sop => wires => [...wires, ...parseSop(sop)];
const marker = span('edge', 'marker');
const target = span('points', 'head');
const owner = span('report', 'head');

const boundaries = [
  ['missing-marker', remove(marker)],
  ['missing-target-head', remove(target)],
  ['missing-owner-head', remove(owner)],
  ['duplicate-marker-witness', duplicate(marker)],
  ['duplicate-target-witness', duplicate(target)],
  ['duplicate-owner-witness', duplicate(owner)],
  ['literal-marker-disagrees', change(marker, { text: ['"into"'] })],
  ['literal-target-disagrees', change(target, { text: ['"rows"'] })],
  ['negated-relation', change(byId('edge'), { negation: ['"not"'] })],
  ['self-directed-relation', change(byId('edge'), { to: ['$report'] })],
  ['wrong-marker-owner', change(marker, { source: ['$report'] })],
  ['target-outside-header', change(target, { start: ['70'], end: ['76'], last_start: ['70'] })],
  ['marker-outside-header', change(marker, { start: ['70'], end: ['74'], last_start: ['70'] })],
  ['policy-conflict', add('@second.policy sem.directive_relation_policy marker="with" conjunction="and"')],
];
for (const [name, mutate] of boundaries) {
  const { absent, ...base } = relation;
  cases.push({ ...base, id: 'syntax_to_semantics/relation-witness-audit/' + name, family: 'relation-witness-audit',
    origin: 'synthetic:relation custody mutation of ' + relation.id, input: formatSop(mutate(original)), expected: directive });
}
const { absent, ...base } = relation;
cases.push({ ...base, id: 'syntax_to_semantics/relation-witness-audit/preference-removed',
  family: 'relation-witness-audit', origin: 'synthetic:declared relation preference removed',
  withoutDefaults: [...relation.withoutDefaults, 'directive.relation.with'], expected: directive });

export { cases };
