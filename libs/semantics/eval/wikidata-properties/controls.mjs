import { parseSop } from '../../../kernel/src/sop.mjs';

export const controlledReads = [
  { property: 'occupation', owner: 'Jane Austen', pid: 'P106', observed: 2 },
  { property: 'country', owner: 'Eiffel Tower', pid: 'P17', observed: 1 },
  { property: 'genre', owner: 'Pride and Prejudice', pid: 'P136', observed: 3 },
];
export const controlledProbes = [
  { property: 'place of birth', owner: 'Jane Austen', pid: 'P19', direction: 'outgoing', observed: 1 },
  { property: 'place of birth', owner: 'Steventon', pid: 'P19', direction: 'incoming', observed: 1 },
];

export function reading(property, owner, { marker = 'of', omit = false, reversed = false, extra = '' } = {}) {
  return parseSop(`
@current dialogue.current speaker=user position=1
@clause syntax.clause form=interrogative verb="is" subject=$property complement=$wh
@wh syntax.nominal head="What"
@property syntax.nominal head=${JSON.stringify(property)}
@owner syntax.nominal head=${JSON.stringify(owner)}
${omit ? '' : '@owner_relation syntax.relation marker=' + JSON.stringify(marker)
  + (reversed ? ' from=$owner to=$property' : ' from=$property to=$owner')}
${extra}
`);
}
