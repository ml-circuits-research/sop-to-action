import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { attrFirst as field, attrValues } from '../../../kernel/src/sop.mjs';
import { reviewEntry as screen } from '../governing-goals/private-packet.mjs';

const cache = new URL('../../../../.cache/governing-arguments/', import.meta.url);
const digest = value => createHash('sha256').update(value).digest('hex');

function decode(result) {
  return {
    goals: result.roots.map((root, index) => {
      const slice = result.goalCircuits[index];
      const candidate = slice.get(field(root, 'candidate'));
      const exact = id => {
        const span = slice.get(id);
        return span ? { text: field(span, 'text'), start: Number(field(span, 'start')), end: Number(field(span, 'end')) } : undefined;
      };
      function grammar(clause) {
        return Object.fromEntries(['subject', 'complement'].map(role => [role, attrValues(clause, role).map(id => {
          const nominal = slice.get(id);
          return { head: field(nominal, 'head'), modifiers: attrValues(nominal, 'dependent') };
        })]));
      }
      const clause = slice.get(field(root, 'clause'));
      return {
        form: field(clause, 'form'),
        opening: exact(field(candidate, 'opening_span')),
        verb: exact(field(candidate, 'verb_span')),
        grammar: grammar(clause),
        dependents: attrValues(candidate, 'dependent').map(id => {
          const dependent = slice.get(id);
          return {
            role: field(dependent, 'role'),
            marker: exact(field(dependent, 'marker_span')),
            verb: exact(field(dependent, 'verb_span')),
            grammar: grammar(slice.get(field(dependent, 'clause'))),
            ownedArguments: attrValues(dependent, 'argument').map(id => {
              const argument = slice.get(id);
              return { role: field(argument, 'role'), head: exact(field(argument, 'head_span')),
                modifiers: attrValues(argument, 'modifier_span').map(exact) };
            }),
          };
        }),
      };
    }),
  };
}

export function argumentReviewEntry({ key, ordinal, source, fallback, enriched }) {
  if (!screen({ key, ordinal, source, canonical: fallback, governing: enriched })) return null;
  return { source, key, score: digest('governing-arguments-v1\0' + key + '\0' + ordinal),
    fallback: decode(fallback), enriched: decode(enriched) };
}

export function writeArgumentPacket(entries) {
  const seen = new Set();
  const selected = entries.sort((left, right) => left.score.localeCompare(right.score)).filter(({ key }) => {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 6);
  const key = {};
  const cases = selected.map(({ source, score, fallback, enriched }, index) => {
    const id = 'A' + (index + 1);
    const label = parseInt(digest('order\0' + score).at(-1), 16) % 2 ? 'A' : 'B';
    key[id] = label;
    return { case: id, source, variants: label === 'A' ? { A: enriched, B: fallback } : { A: fallback, B: enriched } };
  });
  const rubric = [
    'Read each excerpt as evidence. Identify the request, its subordinate material, and the roles of any explicit subordinate arguments.',
    'Rate A and B independently as adequate, partial, or inadequate and optionally prefer A, B, or neither.',
    'Grammar fields preserve subject and complement syntax, including nominal text and modifiers. Owned arguments make a separate claim about that syntax and its exact source occurrence.',
    'Consider whether an owned argument adds clarity beyond the grammar, repeats existing content, or introduces an attribution error.',
    'Check the remaining omissions and unknown relations. Report abstract findings without quoting or closely restating excerpts.',
  ];
  mkdirSync(cache, { recursive: true, mode: 0o700 });
  chmodSync(cache, 0o700);
  const payloads = { 'blind-packet.json': { rubric, cases }, 'blind-key.json': key };
  const digests = {};
  for (const [name, value] of Object.entries(payloads)) {
    const bytes = JSON.stringify(value, null, 2) + '\n';
    const destination = new URL(name, cache);
    writeFileSync(destination, bytes, { mode: 0o600 });
    chmodSync(destination, 0o600);
    digests[name] = digest(bytes);
  }
  return { eligible: entries.length, selected: selected.length, digests };
}
