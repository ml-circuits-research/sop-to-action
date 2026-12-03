import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { SchemaValidator } from '../core/schema-validator.mjs';

const schema = fileURLToPath(new URL('../../knowledge/schema/syntax/source-envelope.sop', import.meta.url));
const world = new URL('../../knowledge/stages/admission/source-envelope.sop', import.meta.url);
const lexicalWord = /^\p{L}+$/u;
const slotToken = /^(?:\p{L}+|[0-9]{1,2})(?:-\p{L}+)*$/u;
const compoundSuffix = /^-\p{L}+$/u;
const prefixPhrase = /^\p{L}+(?: \p{L}+){0,3}$/u;
const opener = /^[ \t\r\n"“”«»„'‘’\x60]*(\p{L}+)(?=$|[ \t\r\n,:.!?;"“”«»„'‘’\x60])/u;
const nextOpenerWord = /,?[ \t\r\n]+(\p{L}+)(?=$|[ \t\r\n,:.!?;"“”«»„'‘’\x60])/uy;
const uncertainHeader = /[.!?;:"“”«»„'‘’\x60\r\n]/u;
const separatorSpace = /^(?:\r\n|[ \t\n])/u;
const lineBreak = /\r?\n/u;
const questionEnd = /\?[ \t]*$/u;
let boundaryConfig;

const horizontal = '[ \\t]+';

function slotPattern(ids, slotsById, owner) {
  const sequence = ids.map((id) => slotsById.get(id));
  if (!sequence.length) return null;
  if (!sequence.every(Boolean) || sequence.every(({ optional }) => optional)) {
    throw new Error('Invalid source marker slots: ' + owner);
  }
  return sequence.map(({ patterns, optional }) => {
    const slot = horizontal + '(?:' + patterns.join('|') + ')';
    return optional ? '(?:' + slot + ')?' : slot;
  }).join('');
}

function loadQuotes(wire) {
  const pairs = attrValues(wire, 'quote_pair').map((pair) => Array.from(pair));
  if (pairs.some((pair) => pair.length !== 2 || pair.some((symbol) => /[\p{L}\p{N}\s]/u.test(symbol)))) {
    throw new Error('Invalid source quotation policy: ' + wire.id);
  }
  const opens = new Map(pairs);
  const closes = new Set(pairs.map(([, close]) => close));
  if (opens.size !== pairs.length || closes.size !== pairs.length
    || pairs.some(([open, close]) => open !== close && (closes.has(open) || opens.has(close)))) {
    throw new Error('Ambiguous source quotation policy: ' + wire.id);
  }
  return { opens, closes };
}

function loadBoundaries() {
  const wires = parseSop(readFileSync(world, 'utf8'));
  const { ok, violations } = new SchemaValidator([schema]).validate(wires, { strictUnknownTypes: true });
  if (!ok) throw new Error('Invalid source envelope declaration: ' + JSON.stringify(violations[0]));
  const slotsById = new Map(wires.filter(({ type }) => type === 'nlu.marker_slot').map((wire) => {
    const tokens = attrValues(wire, 'token');
    const numericSuffix = attrFirst(wire, 'numeric_suffix');
    if (!tokens.every((word) => slotToken.test(word) && word === word.toLowerCase()) ||
        (numericSuffix !== undefined && (!compoundSuffix.test(numericSuffix) || numericSuffix !== numericSuffix.toLowerCase()))) {
      throw new Error('Invalid source marker token class: ' + wire.id);
    }
    const patterns = numericSuffix === undefined ? tokens : [...tokens, '[1-9][0-9]?' + numericSuffix];
    return [wire.id, { patterns, optional: attrFirst(wire, 'optional') === 'true' }];
  }));
  const framesById = new Map(wires.filter(({ type }) => type === 'nlu.opener_frame').map((wire) => [
    wire.id, new RegExp('^' + slotPattern(attrValues(wire, 'slot'), slotsById, wire.id) + '(?=$|[ \\t,])', 'iu'),
  ]));
  const layoutsById = new Map(wires.filter(({ type }) => type === 'nlu.source_layout').map(wire => [wire.id, wire]));
  const rules = wires.filter(({ type }) => type === 'nlu.source_envelope').map((wire) => {
    const layoutId = attrFirst(wire, 'layout_policy');
    const layoutPolicy = layoutsById.get(layoutId);
    const inlineSeparator = attrFirst(wire, 'separator');
    const inlineLayouts = attrValues(wire, 'layout');
    if (layoutId && (!layoutPolicy || inlineSeparator || inlineLayouts.length)) {
      throw new Error('Conflicting source envelope layout: ' + wire.id);
    }
    const verbs = attrValues(wire, 'verb');
    const prefixes = attrValues(wire, 'prefix');
    const separator = layoutPolicy ? attrFirst(layoutPolicy, 'separator') : inlineSeparator;
    const layouts = layoutPolicy ? attrValues(layoutPolicy, 'form') : inlineLayouts;
    const addresses = layoutPolicy ? attrValues(layoutPolicy, 'address') : [];
    const legacyMarkers = attrValues(wire, 'legacy_marker');
    if (!verbs.length || !verbs.every((word) => lexicalWord.test(word) && word === word.toLowerCase())
      || ![...prefixes, ...addresses, ...legacyMarkers].every((phrase) => prefixPhrase.test(phrase) && phrase === phrase.toLowerCase())
      || !separator || /[\p{L}\p{N}\s]/u.test(separator)) {
      throw new Error('Invalid source envelope boundary: ' + wire.id);
    }
    const legacyMarker = legacyMarkers.length
      ? new RegExp('^(?:' + legacyMarkers.map((phrase) => phrase.split(' ').join(horizontal)).join('|') + ')$', 'iu')
      : null;
    const suffix = slotPattern(attrValues(wire, 'marker_slot'), slotsById, wire.id);
    const marker = suffix && new RegExp('(' + suffix + ')[ \\t]*$', 'iu');
    const frames = attrValues(wire, 'opener_frame').map(id => framesById.get(id));
    if (!frames.every(Boolean)) throw new Error('Invalid source opener frame: ' + wire.id);
    return { id: wire.id, marker, frames, quotes: loadQuotes(wire), legacyMarker,
      verbs: new Set(verbs), prefixes: prefixes.map((phrase) => phrase.split(' ')),
      addresses: addresses.map(phrase => phrase.split(' ')), separator, layouts: new Set(layouts),
      activation: attrFirst(wire, 'activation'), maxHeader: Number(attrFirst(wire, 'max_header')) };
  });
  return { rules, prefixLimit: Math.max(0, ...rules.flatMap(({ prefixes, addresses }) =>
    [...prefixes, ...addresses].map(prefix => prefix.length))) };
}

function projectBoundary(text, { separator, layouts, quotes }) {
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
  const immediateQuote = afterSeparator < text.length
    && quotes.opens.has(String.fromCodePoint(text.codePointAt(afterSeparator)));
  const passageStart = immediateQuote ? afterSeparator : whitespace ? afterSeparator + whitespace.length : null;
  return { directiveEnd: punctuationAt, passageStart, historicalSeparator: Boolean(whitespace) };
}

const wordEnd = /[\p{L}\p{N}\p{M}]$/u;
const wordStart = /^[\p{L}\p{N}\p{M}]/u;

// Recognize one complete outer pair. Other declared pairs may nest inside
// it. A close followed by non-whitespace leaves ownership of the tail unclear.
function quotedBody(text, start, { opens, closes }) {
  const leading = text.slice(start).search(/\S/u);
  const first = start + leading;
  const opening = String.fromCodePoint(text.codePointAt(first));
  if (!opens.has(opening)) return closes.has(opening) ? null : { passageStart: start, passageEnd: text.length };
  const passageStart = first + opening.length;
  const expected = [opens.get(opening)];
  let offset = passageStart;
  let previous = opening;
  for (const symbol of text.slice(passageStart)) {
    const next = offset + symbol.length;
    const apostrophe = symbol === "'" || symbol === '’';
    const beforeWord = apostrophe && wordEnd.test(previous);
    const insideWord = beforeWord && wordStart.test(text.slice(next, next + 2));
    const trailingApostrophe = beforeWord && symbol !== expected.at(-1);
    if (!insideWord && !trailingApostrophe) {
      if (symbol === expected.at(-1)) {
        expected.pop();
        if (!expected.length) {
          return /\S/u.test(text.slice(next)) || !/\S/u.test(text.slice(passageStart, offset))
            ? null : { passageStart, passageEnd: offset };
        }
      } else if (opens.has(symbol)) {
        expected.push(opens.get(symbol));
      } else if (closes.has(symbol)) {
        return null;
      }
    }
    previous = symbol;
    offset = next;
  }
  return null;
}

function sameAdmission(expected, recorded) {
  return recorded && Object.entries(expected).every(([key, value]) => value === recorded[key]);
}

/**
 * Project an opt-in delimiter without authorizing any request. The parser reads
 * only the directive for a valid envelope. A malformed opt-in stays opaque.
 * Offsets are UTF-16 indices into the untouched original. The delimiter
 * consumes one whitespace token after punctuation, or one configured line break.
 * A declared opening quote can also begin immediately after punctuation.
 */
function projectEnvelope(value, recorded) {
  const text = String(value ?? '');
  boundaryConfig ??= loadBoundaries();
  const { rules, prefixLimit } = boundaryConfig;
  const opening = opener.exec(text);
  if (!opening) return { status: 'ordinary' };
  const words = [opening[1].toLowerCase()];
  const wordEnds = [opening[0].length];
  nextOpenerWord.lastIndex = opening[0].length;
  for (let remaining = prefixLimit; remaining > 0; remaining--) {
    const word = nextOpenerWord.exec(text);
    if (!word) break;
    words.push(word[1].toLowerCase());
    wordEnds.push(nextOpenerWord.lastIndex);
  }
  const matching = rules.flatMap((rule) => {
    const { verbs, prefixes, addresses, activation } = rule;
    const matchesPrefix = prefix => verbs.has(words[prefix.length]) && prefix.every((word, index) => word === words[index]);
    const immediate = verbs.has(words[0]);
    const prefixed = prefixes.find(matchesPrefix);
    const direct = immediate || Boolean(prefixed);
    const addressed = direct ? undefined : addresses.find(matchesPrefix);
    if (!direct && !addressed) return [];
    const boundary = projectBoundary(text, rule);
    if ((!direct || activation === 'separator') && !boundary) return [];
    if (rule.frames.length) {
      const verbIndex = immediate ? 0 : (prefixed ?? addressed).length;
      if (!boundary || boundary.directiveEnd > rule.maxHeader ||
          !rule.frames.some(frame => frame.test(text.slice(wordEnds[verbIndex], boundary.directiveEnd)))) return [];
    }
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
  const markerText = marker?.[1].trimStart();
  if (markerText) {
    admission.markerEnd = marker.index + marker[1].length;
    admission.markerStart = admission.markerEnd - markerText.length;
  }
  const body = quotedBody(text, passageStart, rule.quotes);
  if (!body) return { status: 'quarantined' };
  const current = { ...admission, ...body };
  if (recorded === undefined || sameAdmission(current, recorded)) return { status: 'bounded', admission: current };

  // A historical frame kept the outer quote as literal data. Revalidate
  // the complete old offsets on the same unambiguous source marker.
  const legacy = marker && (boundary.historicalSeparator ?? true)
    && rule.legacyMarker?.test(markerText);
  if (legacy && sameAdmission(admission, recorded)) return { status: 'bounded', admission };
  return { status: 'quarantined' };
}

export function sourceEnvelopeProjection(text) {
  return projectEnvelope(text);
}

export function sourceEnvelope(text) {
  return sourceEnvelopeProjection(text).admission ?? null;
}

export function verifySourceEnvelope(text, recorded) {
  return projectEnvelope(text, recorded).admission ?? null;
}
