import { rows } from './panel.mjs';

const quote = JSON.stringify;
const nominal = (id, head, ...qualifiers) => '@' + id + ' syntax.nominal head=' + quote(head)
  + qualifiers.map(word => ' dependent=' + quote(word)).join('');
const relation = (id, marker, from, to) =>
  '@' + id + ' syntax.relation marker=' + quote(marker) + ' from=$' + from + ' to=$' + to;
const group = (id, ...members) => '@' + id + ' syntax.coordination conjunction="and"'
  + members.map(member => ' conjunct=$' + member).join('');
const owner = (head, ...words) => [relation('owns', 'of', 'words', 'target'), nominal('target', head, ...words)];
const cases = {
  'unqualified-words': { words: ['words', 'the'], action: 'change', negated: true },
  'possessive-wording': { words: ['wording', 'its'], action: 'keep', unchanged: true },
  'explicit-selected-source': { words: ['wording', 'the'], action: 'keep', unchanged: true,
    extra: owner('passage', 'this'), target: 'target', relation: 'owns' },
  'qualified-possessive': { words: ['wording', 'its', 'exact'], action: 'preserve' },
  'explicit-selected-subordinate': { words: ['wording', 'the'], action: 'changing', subordinate: true,
    extra: owner('passage', 'this'), target: 'target', relation: 'owns' },
  'explicit-other-source': { words: ['wording', 'the'], action: 'keep', unchanged: true,
    extra: owner('report', 'the', 'attached'), remaining: ['owns', 'target'], unresolved: true },
  'ambiguous-pronominal-owner': { words: ['wording', 'the'], action: 'keep', unchanged: true,
    extra: owner('that'), sourceHead: 'note', selector: true, remaining: ['owns', 'target'], unresolved: true },
  'multiple-owner-candidates': { words: ['wording', 'the'], action: 'preserve', extra: [
    relation('owns', 'of', 'words', 'targets'),
    nominal('same', 'passage', 'this'),
    nominal('other', 'appendix', 'the'),
    group('targets', 'same', 'other'),
  ], remaining: ['owns', 'targets', 'same', 'other'], unresolved: true },
  'wrong-property': { words: ['spacing', 'the'], action: 'keep', unchanged: true,
    remaining: ['words', 'preserve'], unresolved: true },
  'wrong-qualifier': { words: ['wording', 'only', 'the', 'technical'], action: 'keep', unchanged: true,
    remaining: ['words', 'preserve'], unresolved: true },
  'wrong-property-other-source': { words: ['numbering', 'the'], action: 'keep', unchanged: true,
    extra: owner('report', 'the'), remaining: ['owns', 'target', 'words'], unresolved: true },
};

export const fixtures = rows.filter(row => Object.hasOwn(cases, row.id)).map(row => {
  const { words, action, unchanged, negated, subordinate, sourceHead = 'passage', selector, extra = [], target,
    relation: ownerRelation, remaining, unresolved } = cases[row.id];
  const verb = row.verb[0].toUpperCase() + row.verb.slice(1);
  const layoutMarker = ['reformat', 'format'].includes(row.verb) ? 'as' : 'into';
  const cardinal = row.units.length === 3 ? 'three' : 'two';
  const predicate = '@preserve syntax.clause form=' + (subordinate ? 'nonfinite' : 'imperative')
    + ' verb=' + quote(action) + ' complement=$words' + (unchanged ? ' modifier="unchanged"' : '')
    + (negated ? ' auxiliary="do" negation="not"' : '');
  return {
    ...row,
    expected: { unresolved: Boolean(unresolved), target, ownerRelation, remaining,
      polarity: negated || subordinate ? 'prevent_change' : 'retain' },
    syntax: [
      '@main syntax.clause form=imperative verb=' + quote(verb) + ' complement=$source'
        + (selector ? ' modifier="below"' : ''),
      nominal('source', sourceHead, selector ? 'the' : 'this'),
      relation('formatEdge', layoutMarker, 'main', 'layout'),
      nominal('layout', 'points', cardinal, 'bullet'),
      predicate,
      nominal('words', ...words),
      subordinate ? relation('without', 'without', 'main', 'preserve') : group('coord', 'main', 'preserve'),
      ...extra,
    ].join('\n'),
  };
});
