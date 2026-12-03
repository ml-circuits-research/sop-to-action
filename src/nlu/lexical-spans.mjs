import { validateSyntax, wordsOf } from '../../../soplang-nlu/lib/syntax.mjs';
import { Circuit } from '../core/circuit.mjs';

// Use the formalizer's own occurrence alignment, including when replaying an
// older syntax-only capture. Token positions refer to the unmodified directive.
// Missing or unverifiable alignment supplies no evidence to discourse rules.
export function lexicalSpans(turn, text, sop) {
  if (!sop || text.length > 16000) return [];
  const words = wordsOf(text);
  if (!words.length || words.length > 512) return [];
  const check = validateSyntax(text, sop);
  if (!check.valid) return [];
  const counts = new Map();
  const circuit = new Circuit();
  return check.placements.map(({ wire, key, first, last }, i) => {
    const port = wire + '/' + key;
    const occurrence = (counts.get(port) ?? 0) + 1;
    counts.set(port, occurrence);
    const start = words[first].start;
    const end = words[last].end;
    return circuit.makeWire(turn + '.span.' + (i + 1), 'turn.lexical_span', {
      turn, source: wire, field: key, occurrence, first, last, start, last_start: words[last].start,
      penultimate_end: last > first ? words[last - 1].end : undefined, end, text: text.slice(start, end),
    }, { turn: 'ref', source: 'ref', field: 'atom', text: 'string' });
  });
}
