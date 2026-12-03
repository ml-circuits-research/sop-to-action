import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { formatSop, readVal } from '../../kernel/src/sop.mjs';

const spanKey = ({ attrs }) => JSON.stringify([attrs.source?.[0], attrs.field?.[0], attrs.occurrence?.[0]]);

function matchesFields(expected, observed) {
  const entries = Object.entries(expected);
  if (entries.length !== Object.keys(observed).length) return false;
  return entries.every(([key, [canonical]]) => {
    const tokens = observed[key];
    if (!Array.isArray(tokens) || tokens.length !== 1) return false;
    try {
      const value = readVal(tokens[0]);
      const reference = readVal(canonical);
      return value.kind === reference.kind && value.v === reference.v;
    } catch {
      return false;
    }
  });
}

// Recompute reader geometry and match observations by their lexical occurrence.
// The returned wires retain the original evidence addresses.
export function verifyReaderSpans(turn, syntax, spans) {
  if (turn?.type !== 'turn.input' || !spans.length || spans.length > 512) return null;
  const textTokens = turn.attrs.text;
  if (textTokens?.length !== 1) return null;
  const { kind, v: text } = readVal(textTokens[0]);
  if (kind !== 'string') return null;
  const expected = lexicalSpans(turn.id, text, formatSop(syntax));
  if (expected.length !== spans.length) return null;

  const observations = new Map(spans.map(span => [spanKey(span), span]));
  if (observations.size !== spans.length) return null;
  const verified = [];
  for (const canonical of expected) {
    const observed = observations.get(spanKey(canonical));
    if (!observed || observed.type !== canonical.type || !matchesFields(canonical.attrs, observed.attrs)) return null;
    verified.push(observed);
  }
  return verified;
}
