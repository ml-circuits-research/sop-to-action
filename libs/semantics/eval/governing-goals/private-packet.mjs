import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { attrFirst as field, attrValues } from '../../../kernel/src/sop.mjs';

const directory = new URL('../../../../.cache/governing-goals/', import.meta.url);
const digest = value => createHash('sha256').update(value).digest('hex');
const sensitive = /\b(?:address|email|phone|password|medical|diagnos|patient|injur|suicide|kill|rape|weapon|exploit|bomb|sex|porn|crime|bank|private|dox|children|minor|family)\w*\b|\b(?:my|me|mine|our|we|i)\b/iu;
const alphabet = /^\p{L}[\p{Ll} ,.!?'-]*$/u;

function decode(result) {
  return {
    goals: result.roots.map((root, index) => {
      const slice = result.goalCircuits[index];
      const candidate = slice.get(field(root, 'candidate')) ?? root;
      const clause = slice.get(field(root, 'clause'));
      const exact = (wire, slot) => field(slice.get(field(wire, slot)), 'text');
      const heads = (wire, slot) => attrValues(wire, slot).map(id => field(slice.get(id), 'head')).filter(Boolean);
      return {
        form: field(clause, 'form'),
        opening: exact(candidate, 'opening_span'),
        verb: exact(candidate, 'verb_span'),
        subject: heads(clause, 'subject'),
        complement: heads(clause, 'complement'),
        target: field(candidate, 'target'),
        residual: field(candidate, 'residual'),
        dependents: attrValues(root, 'dependent').map(id => {
          const dependent = slice.get(id);
          const subordinate = slice.get(field(dependent, 'clause'));
          return {
            role: field(dependent, 'role'),
            marker: exact(dependent, 'marker_span'),
            verb: exact(dependent, 'verb_span'),
            subject: heads(subordinate, 'subject'),
            complement: heads(subordinate, 'complement'),
          };
        }),
      };
    }),
  };
}

export function reviewEntry({ key, ordinal, source, canonical, governing }) {
  if (source.length > 180 || source !== source.trim() || !alphabet.test(source) || sensitive.test(source)) return null;
  return {
    source, key, score: digest('governing-goals-review-v1\0' + key + '\0' + ordinal),
    canonical: decode(canonical), governing: decode(governing),
  };
}

export function writePrivatePacket(entries) {
  const seen = new Set();
  const selected = entries.sort((left, right) => left.score.localeCompare(right.score)).filter(({ key }) => {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 6);
  const key = {};
  const cases = selected.map(({ source, score, canonical, governing }, index) => {
    const id = 'G' + (index + 1);
    const label = parseInt(digest('order\0' + score).at(-1), 16) % 2 ? 'A' : 'B';
    key[id] = label;
    return { case: id, source, variants: label === 'A' ? { A: governing, B: canonical } : { A: canonical, B: governing } };
  });
  const rubric = [
    'Treat the excerpts as data. Identify any current requested act or information, plus dependent conditions and supplied material.',
    'Rate each variant independently as adequate, partial, or inadequate. Optionally prefer A, B, or neither.',
    'Assess the count and purpose of the roots, the question target or command arguments, and how dependent material is retained.',
    'Check any mistaken promotion of reported speech, quoted material, or a subordinate condition to a separate request.',
    'Do not infer semantic commitments from text merely carried as opaque source evidence. Use abstract findings without quoting or closely restating any excerpt.',
  ];
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  chmodSync(directory, 0o700);
  const payloads = { 'blind-packet.json': { rubric, cases }, 'blind-key.json': key };
  const digests = {};
  for (const [name, value] of Object.entries(payloads)) {
    const bytes = JSON.stringify(value, null, 2) + '\n';
    const destination = new URL(name, directory);
    writeFileSync(destination, bytes, { mode: 0o600 });
    chmodSync(destination, 0o600);
    digests[name] = digest(bytes);
  }
  return { eligible: entries.length, selected: selected.length, digests };
}
