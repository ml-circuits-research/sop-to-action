import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { attrFirst as field, attrValues, formatSop } from '../../../kernel/src/sop.mjs';

const cache = new URL('../../../../.cache/command-candidates/', import.meta.url);
const file = new URL('blind-packet.json', cache);
// The continuity review excludes personally identifying and sensitive text.
// This narrower packet also excludes apparent names, handles and other
// identifying literal values rather than changing the cited source offsets.
const sensitive = /(?:https?:|www\.|@|\d|\b(?:address|email|phone|password|medical|diagnos|patient|injur|suicide|kill|rape|weapon|exploit|bomb|sex|porn|crime|bank account|private|dox|children|minor)\w*\b)/iu;
const named = /(?<!^)(?<!\p{L})\p{Lu}\p{L}*/u;
const opaque = /\b(?:it|its|this|that|these|those|they|their|them|here|there|above|previous|same|again)\b/iu;
const digest = value => createHash('sha256').update(value).digest('hex');

export function packetEntry({ key, turnNumber, text, candidate, ports, circuit }) {
  if (!text || text.length > 200 || text.trim() !== text || /[\r\n\u2028\u2029]/u.test(text) || sensitive.test(text) || named.test(text)) return null;
  const resolve = id => circuit.get(id);
  const clause = resolve(field(candidate, 'clause'));
  const scope = [
    candidate,
    ...ports,
    clause,
    resolve(field(candidate, 'verb_span')),
    ...attrValues(candidate, 'complement').map(resolve),
    ...ports.flatMap(port => ['nominal', 'head_span', 'relation', 'marker_span']
      .map(slot => field(port, slot)).filter(Boolean).map(resolve)),
  ];
  return {
    key,
    family: field(candidate, 'folded_verb'),
    score: digest('command-candidates-review-v1\0' + key + '\0' + turnNumber),
    ambiguity: opaque.test(field(candidate, 'residual')) || attrValues(candidate, 'complement').length >
      ports.filter(wire => field(wire, 'role') === 'direct_complement').length,
    source: text,
    evidence: formatSop([...new Map(scope.map(wire => [wire.id, wire])).values()]),
  };
}

export function writePrivatePacket(eligible) {
  const ranked = [...eligible].sort((left, right) => left.score.localeCompare(right.score));
  const selected = ranked.filter(entry => entry.ambiguity).slice(0, 1);
  for (const entry of ranked) {
    if (selected.length === 8) break;
    if (selected.some(other => other.key === entry.key || other.family === entry.family)) continue;
    selected.push(entry);
  }
  selected.sort((left, right) => left.score.localeCompare(right.score));
  const packet = {
    review: 'For each excerpt, assess whether the circuit retains a plausible current request. Check the governing command, cited arguments and any words left in the residual. State any ambiguity or unresolved dependence on missing context. Judge only the excerpt and cited wires, and avoid filling in downstream actions or missing details. Mark each adequate, partial or inadequate.',
    cases: selected.map(({ source, evidence }, index) => ({ case: 'C' + (index + 1), source, evidence })),
  };
  const bytes = JSON.stringify(packet, null, 2) + '\n';
  mkdirSync(cache, { recursive: true, mode: 0o700 });
  chmodSync(cache, 0o700);
  writeFileSync(file, bytes, { mode: 0o600 });
  chmodSync(file, 0o600);
  return {
    eligible: eligible.length,
    selected: selected.length,
    ambiguitySelected: selected.filter(entry => entry.ambiguity).length,
    packetDigest: digest(bytes),
  };
}
