import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { SchemaValidator } from '../core/schema-validator.mjs';

const schema = fileURLToPath(new URL('../../knowledge/schema/syntax/source-envelope.sop', import.meta.url));
const world = new URL('../../knowledge/stages/admission/source-envelope.sop', import.meta.url);
const lexicalWord = /^[\p{L}]+$/u;
const opener = /^[ \t\r\n"“”«»„'‘’\x60]*(?<first>\p{L}+)(?=$|[ \t\r\n,:.!?;"“”«»„'‘’\x60])(?:,?[ \t\r\n]+(?<second>\p{L}+)(?=$|[ \t\r\n,:.!?;"“”«»„'‘’\x60]))?/u;
const uncertainHeader = /[.!?;:"“”«»„'‘’\x60\r\n]/u;
const separatorSpace = /^(?:\r\n|[ \t\n])/u;
let boundaries;

function loadBoundaries() {
  const wires = parseSop(readFileSync(world, 'utf8'));
  const { ok, violations } = new SchemaValidator([schema]).validate(wires, { strictUnknownTypes: true });
  if (!ok) throw new Error('Invalid source envelope declaration: ' + JSON.stringify(violations[0]));
  return wires.map((wire) => {
    if (wire.type !== 'nlu.source_envelope') throw new Error('Invalid source envelope type: ' + wire.type);
    const verbs = attrValues(wire, 'verb');
    const prefixes = attrValues(wire, 'prefix');
    const separator = attrFirst(wire, 'separator');
    if (!verbs.length || ![...verbs, ...prefixes].every((word) => lexicalWord.test(word) && word === word.toLowerCase())
      || !separator || /[\p{L}\p{N}\s]/u.test(separator)) {
      throw new Error('Invalid source envelope boundary: ' + wire.id);
    }
    return { id: wire.id, verbs: new Set(verbs), prefixes: new Set(prefixes), separator,
      maxHeader: Number(attrFirst(wire, 'max_header')) };
  });
}

/**
 * Project an opt-in delimiter without authorizing any request. The parser reads
 * only the directive for a valid envelope. A malformed opt-in stays opaque.
 * Offsets are UTF-16 indices into the untouched original. The delimiter
 * consumes exactly one space, tab, LF, or CRLF after its punctuation.
 */
export function sourceEnvelopeProjection(value) {
  const text = String(value ?? '');
  boundaries ??= loadBoundaries();
  const opening = opener.exec(text)?.groups;
  if (!opening) return { status: 'ordinary' };
  const first = opening.first.toLowerCase();
  const second = opening.second?.toLowerCase();
  const matching = boundaries.filter(({ verbs, prefixes }) => verbs.has(first) || (prefixes.has(first) && verbs.has(second)));
  if (!matching.length) return { status: 'ordinary' };
  if (matching.length !== 1) return { status: 'quarantined' };

  const [rule] = matching;
  const directiveEnd = text.indexOf(rule.separator);
  const directive = text.slice(0, directiveEnd);
  if (directiveEnd < 1 || directiveEnd > rule.maxHeader || uncertainHeader.test(directive)) {
    return { status: 'quarantined' };
  }
  const afterSeparator = directiveEnd + rule.separator.length;
  const whitespace = separatorSpace.exec(text.slice(afterSeparator))?.[0];
  if (!whitespace) return { status: 'quarantined' };
  const passageStart = afterSeparator + whitespace.length;
  if (!/\S/u.test(text.slice(passageStart))) return { status: 'quarantined' };
  const admission = { type: 'source_envelope', boundary: rule.id, directiveEnd, passageStart, passageEnd: text.length };
  return { status: 'bounded', admission };
}

export function sourceEnvelope(text) {
  return sourceEnvelopeProjection(text).admission ?? null;
}
