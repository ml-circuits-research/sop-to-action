import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';
import { continuity } from './run.mjs';

export const probeInput = () => parseSop(readFileSync(new URL('./probe.sop', import.meta.url), 'utf8'));

// These judgments refer to source occurrences, never to generated graph IDs.
const expected = { 3: ['bound', 1], 4: ['bound', 1], 5: ['ambiguous', 1, 2], 6: ['abstain'] };

export function inspectProbe(input = probeInput()) {
  const graph = continuity(input);
  const byType = type => graph.byType(type);
  const get = id => graph.get(id);
  const find = (type, key, value) => byType(type).find(wire => attrFirst(wire, key) === value);
  const number = occurrence => Number(attrFirst(get(occurrence), 'number'));
  const origins = byType('continuity.origin');
  const observed = {};
  for (const [turn, answer] of Object.entries(expected)) {
    const mention = find('continuity.occurrence', 'number', turn);
    const member = find('continuity.member', 'occurrence', mention.id);
    const chain = [];
    for (let next = member; next; next = get(attrFirst(next, 'parent'))) {
      chain.unshift(number(attrFirst(next, 'occurrence')));
    }
    const distinctSources = new Set(byType('continuity.proposal').filter(wire => attrFirst(wire, 'current') === mention.id)
      .map(wire => number(attrFirst(wire, 'earlier'))));
    const status = find('continuity.ambiguity', 'occurrence', mention.id) ? ['ambiguous', ...[...distinctSources].sort()]
      : member ? ['bound', chain[0]] : ['abstain'];
    // A recency heuristic treats the latest explicit same-spelling anchor as the owner.
    const lastSameSpelling = Math.max(...origins.map(wire => number(attrFirst(wire, 'occurrence'))).filter(n => n < Number(turn)));
    const baseline = ['bound', lastSameSpelling];
    observed[turn] = { expected: answer, baseline, candidate: status, chain };
  }
  const partitions = byType('continuity.entity').map(entity => byType('continuity.member')
    .filter(member => attrFirst(member, 'entity') === entity.id)
    .map(member => number(attrFirst(member, 'occurrence')))
    .sort((a, b) => a - b)).sort();
  return { observed, partitions };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(inspectProbe(), null, 2));
}
