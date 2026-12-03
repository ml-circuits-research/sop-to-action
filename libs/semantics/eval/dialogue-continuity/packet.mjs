import { mkdirSync, writeFileSync } from 'node:fs';
import { digest } from '../../../../eval/external/sample.mjs';
import { formatSop } from '../../../kernel/src/sop.mjs';

const cache = new URL('../../../../.cache/dialogue-continuity/', import.meta.url);
const sensitive = /(?:https?:|www\.|@|\b\d{4,}\b|\b(?:address|email|phone|password|medical|diagnos|patient|injur|suicide|kill|rape|weapon|exploit|bomb|sex|porn|crime|bank account|private|dox|children|minor)\w*\b)/iu;

function safeText(text, maximum) {
  return typeof text === 'string' && text.trim().length > 0 && text.length <= maximum && !sensitive.test(text);
}

export function eligibleForPacket(row, preceding, result, inspected) {
  const { semantics } = result;
  const outputs = semantics.outputs.filter(wire => wire.type.startsWith('sem.'));
  if (!preceding.length || !safeText(row.text, 430) || !outputs.length ||
      result.stages.some(stage => stage.diagnosticWires.length)) return false;
  if (!preceding.every(({ text, assistant }) => safeText(text, 600) && (assistant === null || safeText(assistant, 1100)))) return false;
  if (preceding.reduce((sum, { text, assistant }) => sum + text.length + (assistant?.length ?? 0), 0) > 2100) return false;
  if (inspected.contextual.length || inspected.supplied.length || inspected.answerObligations.length) return 'task_signal';
  if (inspected.mentions.length || inspected.phrases.length) return 'limited_output';
  return false;
}

export function toPacketEntry({ key, pool, index, row, preceding, result, inspected, stratum }) {
  const { semantics } = result;
  return {
    key, pool, index, stratum, score: digest('later-dialogue-v1\0' + key + '\0' + (index + 1)),
    hasContextualCandidate: inspected.contextual.length > 0,
    current: row.text,
    prefix: preceding.map(({ text, assistant }) => ({ user: text, assistant })),
    currentSyntax: formatSop(semantics.initial.filter(wire =>
      wire.type.startsWith('syntax.') || ['turn.lexical_span', 'turn.passage', 'nlu.source_envelope'].includes(wire.type))),
    supportingHistory: formatSop(result.context.filter(wire => wire.type === 'dialogue.history_topic'
      || wire.type === 'dialogue.circuit')),
    semanticCircuit: formatSop(semantics.outputs.filter(wire => wire.type.startsWith('sem.'))),
  };
}

export function writePacket(entries, arm) {
  const ranked = [...entries].sort((a, b) => Number(b.hasContextualCandidate) - Number(a.hasContextualCandidate)
    || a.score.localeCompare(b.score));
  const selected = [];
  for (const stratum of ['task_signal', 'limited_output']) {
    for (const row of ranked.filter(entry => entry.stratum === stratum)) {
      const limit = stratum === 'task_signal' ? 4 : 8;
      if (selected.length === limit) break;
      if (selected.some(existing => existing.key === row.key)) continue;
      selected.push(row);
    }
  }
  selected.sort((a, b) => a.score.localeCompare(b.score));
  const cases = selected.map(({ current, prefix, currentSyntax, supportingHistory, semanticCircuit }, index) => ({
    case: 'C' + (index + 1), prefix, current, currentSyntax, supportingHistory, semanticCircuit,
  }));
  const manifest = selected.map(({ key, index, score, stratum }, offset) => ({
    case: cases[offset].case, conversationDigest: digest(key), turn: index + 1, selectionDigest: score, stratum,
  }));
  const packet = {
    review: 'For each current turn, independently characterize what the user is asking for using only the attributed earlier prefix. Check whether the proposed semantic circuit faithfully expresses the current action and essential arguments, whether any cited historical evidence is attributed accurately, and whether the circuit makes an unsupported commitment. Mark adequate, partial, or inadequate. When the answer itself requires external knowledge, assess the request without adding the answer.',
    cases,
  };
  const bytes = JSON.stringify(packet, null, 2) + '\n';
  mkdirSync(cache, { recursive: true, mode: 0o700 });
  writeFileSync(new URL(arm + '-blind-packet.json', cache), bytes, { mode: 0o600 });
  return { eligible: entries.length, strata: Object.fromEntries(['task_signal', 'limited_output'].map(stratum =>
    [stratum, entries.filter(entry => entry.stratum === stratum).length])), cases: manifest, packetDigest: digest(bytes) };
}
