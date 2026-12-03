import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { attrFirst as field, attrValues } from '../../../kernel/src/sop.mjs';
import { packetEntry as screenCurrentExcerpt } from '../command-candidates/private-packet.mjs';

const cache = new URL('../../../../.cache/question-goals/', import.meta.url);
const digest = value => createHash('sha256').update(value).digest('hex');

export function reviewEntry({ key, turnNumber, text, candidate, graph }) {
  // Excerpt-only judgments omit contextual evidence whose source might be
  // outside the screened turn.
  if (['reference_option', 'evidence'].some(slot => attrValues(candidate, slot).length)) return null;
  const screened = screenCurrentExcerpt({ key, turnNumber, text, candidate, ports: [], circuit: graph });
  if (!screened) return null;

  const span = (wire, key) => field(graph.get(field(wire, key)), 'text');
  const syntax = {
    form: 'interrogative',
    opening: span(candidate, 'opening_span'),
    verb: span(candidate, 'verb_span'),
    subject: span(candidate, 'subject_span'),
  };
  const target = field(candidate, 'target');
  const intent = field(candidate, 'intent');
  const interpretation = {
    ...syntax,
    askedTarget: target === 'unknown_value' ? 'an unknown value' : 'whether the proposition is true',
    possibleUse: intent === 'question_or_request' ? ['direct question', 'indirect request'] : 'underdetermined',
    relations: attrValues(candidate, 'relation').map(id => {
      const relation = graph.get(id);
      return {
        owner: span(relation, 'owner_span'),
        marker: span(relation, 'marker_span'),
        target: span(relation, 'target_span'),
      };
    }),
  };
  const stratum = intent === 'question_or_request' ? 'secondPersonModal' : target === 'unknown_value' ? 'wh' : 'polar';
  return {
    key, source: screened.source, score: digest('question-goals-review-v1\0' + key + '\0' + turnNumber),
    stratum, syntax, interpretation,
  };
}

export function writePrivatePacket(eligible) {
  const ranked = [...eligible].sort((left, right) => left.score.localeCompare(right.score));
  const quota = { wh: 3, polar: 2, secondPersonModal: 3 };
  const selected = [];
  const unique = entry => selected.every(chosen => chosen.key !== entry.key);
  for (const stratum of Object.keys(quota)) {
    for (let i = 0; i < quota[stratum]; i++) {
      const entry = ranked.find(item => item.stratum === stratum && unique(item));
      if (entry) selected.push(entry);
    }
  }
  for (const entry of ranked) {
    if (selected.length >= 8) break;
    if (unique(entry)) selected.push(entry);
  }
  selected.sort((left, right) => left.score.localeCompare(right.score));
  const key = {};
  const cases = selected.map(({ source, score, syntax, interpretation }, index) => {
    const id = 'Q' + (index + 1);
    const projected = parseInt(digest('order\0' + score).at(-1), 16) % 2 ? 'A' : 'B';
    key[id] = projected;
    return { case: id, source, variants: projected === 'A' ? { A: interpretation, B: syntax } : { A: syntax, B: interpretation } };
  });
  const packet = {
    rubric: [
      'Read the excerpt first and identify the information sought or another plausible communicative intent.',
      'Rate each decoded variant independently as adequate, partial, or inadequate for semantic fidelity, and optionally prefer A, B, or neither.',
      'Check the type and specificity of the asked target, all available relation details, unresolved references, and modal ambiguity.',
      'A generic unknown value is partial when the wording establishes a more specific target and the variant fails to carry it.',
      'Do not reward the variant for content you can recover only by rereading the excerpt. Do not judge tools, execution, or whether you know the answer.',
      'Write private findings with case labels and abstract descriptions. For the public summary, avoid quoting or closely restating source language.',
    ],
    cases,
  };
  const content = JSON.stringify(packet, null, 2) + '\n';
  const answerKey = JSON.stringify(key, null, 2) + '\n';
  mkdirSync(cache, { recursive: true, mode: 0o700 });
  chmodSync(cache, 0o700);
  for (const [name, bytes] of [['blind-packet.json', content], ['blind-key.json', answerKey]]) {
    const url = new URL(name, cache);
    writeFileSync(url, bytes, { mode: 0o600 });
    chmodSync(url, 0o600);
  }
  return {
    eligible: eligible.length, selected: selected.length,
    byStratum: Object.fromEntries(Object.keys(quota).map(stratum => [
      stratum, { eligible: eligible.filter(entry => entry.stratum === stratum).length,
        selected: selected.filter(entry => entry.stratum === stratum).length },
    ])),
    packetDigest: digest(content),
    answerKeyDigest: digest(answerKey),
  };
}
