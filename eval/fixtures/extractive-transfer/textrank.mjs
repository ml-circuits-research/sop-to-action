import { readFileSync } from 'node:fs';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';
import { extractSelector } from '../../../src/runtime/extract.mjs';

const [binding] = parseSop(readFileSync(new URL('./textrank.sop', import.meta.url), 'utf8'));
const damping = 0.85;
const rounds = 100;
const precision = 1e9;

function similarity(left, right) {
  let overlap = 0;
  for (const term of left) if (right.has(term)) overlap += 1;
  if (!overlap) return 0;
  return overlap / (Math.log(Math.max(2, left.size)) + Math.log(Math.max(2, right.size)));
}

export function scoreTextRank(candidates) {
  const count = candidates.length;
  if (!count) return;
  const links = candidates.map(() => []);
  const totals = candidates.map(() => 0);
  for (let left = 0; left < count; left += 1) {
    for (let right = left + 1; right < count; right += 1) {
      const weight = similarity(candidates[left].terms, candidates[right].terms);
      if (!weight) continue;
      links[left].push({ target: right, weight });
      links[right].push({ target: left, weight });
      totals[left] += weight;
      totals[right] += weight;
    }
  }
  let scores = candidates.map(() => 1 / count);
  for (let round = 0; round < rounds; round += 1) {
    const dangling = scores.reduce((total, score, index) => total + (totals[index] ? 0 : score), 0);
    const next = candidates.map(() => (1 - damping + damping * dangling) / count);
    for (let source = 0; source < count; source += 1) {
      for (const { target, weight } of links[source]) {
        next[target] += damping * scores[source] * weight / totals[source];
      }
    }
    scores = next;
  }
  candidates.forEach((candidate, index) => {
    candidate.score = Math.round(scores[index] * precision);
  });
}

export function textRankRegistry(registry, validator) {
  const type = attrFirst(binding, 'type');
  if (!validator.validate([binding], { strictUnknownTypes: true }).ok ||
      !registry.has(type) || attrFirst(binding, 'primitive') !== 'textrank') {
    throw new Error('Invalid offline TextRank binding');
  }
  return new Map(registry).set(type, {
    execute: extractSelector(scoreTextRank),
  });
}
