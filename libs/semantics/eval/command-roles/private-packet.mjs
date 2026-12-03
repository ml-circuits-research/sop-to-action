import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { attrFirst as field, formatSop } from '../../../kernel/src/sop.mjs';
import { packetEntry as screenCandidate } from '../command-candidates/private-packet.mjs';

const cache = new URL('../../../../.cache/command-roles/', import.meta.url);
const file = new URL('blind-packet.json', cache);
const answerKeyFile = new URL('blind-key.json', cache);
const hash = value => createHash('sha256').update(value).digest('hex');

export function packetEntry({ key, turnNumber, text, candidate, ports, output, evidence, frames, open, context }) {
  // The earlier packet's source screen applies to the unchanged current excerpt.
  // Context witnesses can carry additional natural text, so leave such circuits
  // out of the excerpt-only judgment and measure their structural exposure.
  if (context.length) return null;
  const screened = screenCandidate({ key, turnNumber, text, candidate, ports, circuit: output });
  if (!screened) return null;
  const lookup = (wires, slot) => wires.map(wire => field(wire, slot)).filter(Boolean).map(id => output.get(id));
  const requirements = lookup(evidence, 'requirement');
  const declarations = [...lookup(frames, 'frame'), ...requirements, ...lookup(requirements, 'head_class')];
  const pertinent = [...new Map([...evidence, ...declarations].map(wire => [wire.id, wire])).values()];
  return {
    key, family: field(candidate, 'folded_verb'), frames: frames.map(wire => field(wire, 'frame')),
    ambiguity: screened.ambiguity || open.length > 0,
    stratum: frames.length ? 'framed' : field(candidate, 'form') === 'opaque_tail' ? 'opaque' : 'frameless',
    score: hash('command-roles-review-v1\0' + key + '\0' + turnNumber),
    source: screened.source,
    evidence: {
      candidate: screened.evidence,
      goal: screened.evidence + '\n' + formatSop(pertinent),
    },
  };
}

export function writePrivatePacket(eligible) {
  const ranked = [...eligible].sort((left, right) => left.score.localeCompare(right.score));
  const selected = [];
  const different = entry => !selected.some(other => other.key === entry.key || other.family === entry.family);
  for (const stratum of ['frameless', 'opaque']) {
    const example = ranked.find(entry => entry.stratum === stratum && different(entry));
    if (example) selected.push(example);
  }
  const framed = ranked.filter(entry => entry.stratum === 'framed');
  const ambiguity = framed.find(entry => entry.ambiguity && different(entry));
  if (ambiguity) selected.push(ambiguity);
  const seenFrames = new Set(selected.flatMap(entry => entry.frames));
  for (const entry of framed) {
    if (selected.length === 8) break;
    if (!different(entry) || entry.frames.every(frame => seenFrames.has(frame))) continue;
    selected.push(entry);
    for (const frame of entry.frames) seenFrames.add(frame);
  }
  for (const entry of framed) {
    if (selected.length === 8) break;
    if (different(entry)) selected.push(entry);
  }
  // If the natural slice has few different verbs, still require distinct
  // conversations and count the actual verb diversity in the receipt.
  for (const entry of [...framed, ...ranked.filter(entry => entry.stratum !== 'framed')]) {
    if (selected.length === 8) break;
    if (!selected.some(other => other.key === entry.key)) selected.push(entry);
  }
  selected.sort((left, right) => left.score.localeCompare(right.score));
  const answerKey = {};
  const cases = selected.map(({ source, evidence, score }, index) => {
    const caseId = 'R' + (index + 1);
    const citation = parseInt(hash('order\0' + score).at(-1), 16) % 2 ? 'A' : 'B';
    answerKey[caseId] = citation;
    const variants = Object.fromEntries(['A', 'B'].map(label =>
      [label, label === citation ? evidence.goal : evidence.candidate]));
    return { case: caseId, source, variants };
  });
  const packet = {
    rubric: 'Read each source excerpt first. Identify its goal and essential arguments or constraints. Then rate each variant independently for semantic fidelity: adequate, partial or inadequate. Check source evidence, roles, qualifiers, open readings and unresolved context. Distinguish a raw source tail from structured evidence, and do not infer unsupported roles or assess any capability or tool. For the public summary, explain decisions in abstract terms only, without restating or quoting the source.',
    cases,
  };
  const bytes = JSON.stringify(packet, null, 2) + '\n';
  const keyBytes = JSON.stringify(answerKey, null, 2) + '\n';
  mkdirSync(cache, { recursive: true, mode: 0o700 });
  chmodSync(cache, 0o700);
  writeFileSync(file, bytes, { mode: 0o600 });
  chmodSync(file, 0o600);
  writeFileSync(answerKeyFile, keyBytes, { mode: 0o600 });
  chmodSync(answerKeyFile, 0o600);
  return {
    eligible: eligible.length, selected: selected.length,
    byStratum: Object.fromEntries(['framed', 'frameless', 'opaque'].map(stratum => [
      stratum, { eligible: eligible.filter(entry => entry.stratum === stratum).length,
        selected: selected.filter(entry => entry.stratum === stratum).length },
    ])),
    distinctFrameFamilies: seenFrames.size,
    distinctVerbSpellings: new Set(selected.map(entry => entry.family)).size,
    ambiguitySelected: selected.filter(entry => entry.ambiguity).length, packetDigest: hash(bytes),
    answerKeyDigest: hash(keyBytes),
  };
}
