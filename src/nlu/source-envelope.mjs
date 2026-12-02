import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { SchemaValidator } from '../core/schema-validator.mjs';

const schema = fileURLToPath(new URL('../../knowledge/schema/syntax/source-envelope.sop', import.meta.url));
const world = new URL('../../knowledge/stages/admission/source-envelope.sop', import.meta.url);
const lexicalWord = /^[\p{L}]+$/u;
const prefixPhrase = /^\p{L}+(?: \p{L}+){0,3}$/u;
const opener = /^[ \t\r\n"“”«»„'‘’\x60]*(\p{L}+)(?=$|[ \t\r\n,:.!?;"“”«»„'‘’\x60])/u;
const nextOpenerWord = /,?[ \t\r\n]+(\p{L}+)(?=$|[ \t\r\n,:.!?;"“”«»„'‘’\x60])/uy;
const uncertainHeader = /[.!?;:"“”«»„'‘’\x60\r\n]/u;
const separatorSpace = /^(?:\r\n|[ \t\n])/u;
const lineBreak = /\r?\n/u;
const questionEnd = /\?[ \t]*$/u;
let boundaryConfig;

function loadBoundaries() {
  const wires = parseSop(readFileSync(world, 'utf8'));
  const { ok, violations } = new SchemaValidator([schema]).validate(wires, { strictUnknownTypes: true });
  if (!ok) throw new Error('Invalid source envelope declaration: ' + JSON.stringify(violations[0]));
  const rules = wires.map((wire) => {
    if (wire.type !== 'nlu.source_envelope') throw new Error('Invalid source envelope type: ' + wire.type);
    const verbs = attrValues(wire, 'verb');
    const prefixes = attrValues(wire, 'prefix');
    const separator = attrFirst(wire, 'separator');
    const markers = attrValues(wire, 'source_marker');
    if (!verbs.length || !verbs.every((word) => lexicalWord.test(word) && word === word.toLowerCase())
      || !prefixes.every((phrase) => prefixPhrase.test(phrase) && phrase === phrase.toLowerCase())
      || !markers.every((phrase) => prefixPhrase.test(phrase) && phrase === phrase.toLowerCase())
      || !separator || /[\p{L}\p{N}\s]/u.test(separator)) {
      throw new Error('Invalid source envelope boundary: ' + wire.id);
    }
    // Marker words have already been restricted to letters; match only a complete final phrase.
    const marker = markers.length ? new RegExp('[ \\t]+(' + markers.map(phrase => phrase.split(' ').join('[ \\t]+')).join('|') + ')[ \\t]*$', 'iu') : null;
    return { id: wire.id, marker, verbs: new Set(verbs), prefixes: prefixes.map((phrase) => phrase.split(' ')),
      separator, layouts: new Set(attrValues(wire, 'layout')), activation: attrFirst(wire, 'activation'), maxHeader: Number(attrFirst(wire, 'max_header')) };
  });
  return { rules, prefixLimit: Math.max(0, ...rules.flatMap(({ prefixes }) => prefixes.map((prefix) => prefix.length))) };
}

function projectBoundary(text, { separator, layouts }) {
  const punctuationAt = text.indexOf(separator);
  const firstLine = layouts.size ? lineBreak.exec(text) : null;
  if (firstLine && (punctuationAt < 0 || firstLine.index < punctuationAt)) {
    const question = questionEnd.exec(text.slice(0, firstLine.index));
    const layout = question ? 'question_line' : 'line';
    return {
      directiveEnd: question?.index ?? firstLine.index,
      passageStart: layouts.has(layout) ? firstLine.index + firstLine[0].length : null,
    };
  }
  if (punctuationAt < 0) return null;
  const afterSeparator = punctuationAt + separator.length;
  const whitespace = separatorSpace.exec(text.slice(afterSeparator))?.[0];
  return { directiveEnd: punctuationAt, passageStart: whitespace ? afterSeparator + whitespace.length : null };
}

/**
 * Project an opt-in delimiter without authorizing any request. The parser reads
 * only the directive for a valid envelope. A malformed opt-in stays opaque.
 * Offsets are UTF-16 indices into the untouched original. The delimiter
 * consumes one whitespace token after punctuation, or one configured line break.
 */
export function sourceEnvelopeProjection(value) {
  const text = String(value ?? '');
  boundaryConfig ??= loadBoundaries();
  const { rules, prefixLimit } = boundaryConfig;
  const opening = opener.exec(text);
  if (!opening) return { status: 'ordinary' };
  const words = [opening[1].toLowerCase()];
  nextOpenerWord.lastIndex = opening[0].length;
  for (let remaining = prefixLimit; remaining > 0; remaining--) {
    const word = nextOpenerWord.exec(text);
    if (!word) break;
    words.push(word[1].toLowerCase());
  }
  const matching = rules.flatMap((rule) => {
    const { verbs, prefixes, activation } = rule;
    if (!verbs.has(words[0]) && !prefixes.some((prefix) => verbs.has(words[prefix.length])
      && prefix.every((word, index) => word === words[index]))) return [];
    const boundary = projectBoundary(text, rule);
    if (activation === 'separator' && !boundary) return [];
    const marker = boundary && rule.marker?.exec(text.slice(0, boundary.directiveEnd));
    if (rule.marker && !marker) return [];
    return [{ rule, boundary, marker }];
  });
  if (!matching.length) return { status: 'ordinary' };
  if (matching.length !== 1) return { status: 'quarantined' };

  const [{ rule, boundary, marker }] = matching;
  if (!boundary) return { status: 'quarantined' };
  const { directiveEnd, passageStart } = boundary;
  if (directiveEnd < 1 || directiveEnd > rule.maxHeader || uncertainHeader.test(text.slice(0, directiveEnd))
    || passageStart === null || !/\S/u.test(text.slice(passageStart))) {
    return { status: 'quarantined' };
  }
  const admission = { type: 'source_envelope', boundary: rule.id, directiveEnd: marker?.index ?? directiveEnd,
    passageStart, passageEnd: text.length };
  if (marker) {
    admission.markerStart = marker.index + marker[0].indexOf(marker[1]);
    admission.markerEnd = admission.markerStart + marker[1].length;
  }
  return { status: 'bounded', admission };
}

export function sourceEnvelope(text) {
  return sourceEnvelopeProjection(text).admission ?? null;
}
