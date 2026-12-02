/**
 * Year spans in prose (src/knowledge/year-spans.mjs).
 *
 * A gloss or a summary often carries the dates its own words would answer: `Nero Claudius Caesar
 * (37-68)`, `Roman general (c. 287 - c. 212 BC)`, `(1564-1642)`. The catalog holds such text as an
 * attribute value, so a question about a death or birth year can be answered from the sentence the
 * catalog already records instead of abstaining.
 *
 * This module is the generic extractor only: it finds the dates and converts them to a
 * chronological number (BCE negative), which is what an ordering comparison needs. Wording the
 * answer ("died in AD 68") stays with the fact-phrasing table, never here.
 */

const ERA_AFTER_RE = /(\d{1,4})\s*(bc|bce)\b/gi;
const ERA_BEFORE_RE = /\b(ad|ce)\s*(\d{1,4})\b/gi;
const PAREN_RE = /\(([^()]*)\)/g;
const PLAIN_NUMBER_RE = /\d{1,4}/g;
const ERA_MARKER_RE = /\b(bc|bce|ad|ce)\b/i;

/** Normalize the dash variants a text may carry. */
function normalize(text) {
  return String(text ?? '')
    .replaceAll('\u2212', '-')
    .replaceAll('\u2013', '-')
    .replaceAll('\u2014', '-')
    .replaceAll('\u2010', '-');
}

/** A year as a chronological number (BCE negative) plus the label a reply would say. */
function yearOf(digits, rawEra) {
  const n = Number(digits);
  if (!Number.isFinite(n)) return null;
  const era = String(rawEra ?? '').trim().toLowerCase();
  const bce = era === 'bc' || era === 'bce';
  const label = `${n} ${bce ? 'BCE' : 'AD'}`;
  return { chron: bce ? -n : n, label };
}

/**
 * Every year span a text states, in order of appearance: `{ start, end, raw }` where `start` and
 * `end` are `{ chron, label }`. A parenthesized group (`(37-68)`, `(c. 287 - c. 212 BC)`) is the
 * strongest signal — it is where a lifespan lives — so its numbers are paired and inherit the era
 * marker the group carries. Outside parentheses only era-marked years count, which keeps arbitrary
 * numbers (`reigning from AD 54`, `9 June`) out of the way.
 */
export function extractYearSpans(text) {
  const src = normalize(text);
  const spans = [];

  for (const group of src.matchAll(PAREN_RE)) {
    const body = group[1];
    const eraMatch = body.match(ERA_MARKER_RE);
    const era = eraMatch ? eraMatch[1] : null;
    const numbers = [...body.matchAll(PLAIN_NUMBER_RE)].map((m) => m[0]);
    if (!numbers.length || numbers.length > 2) continue;
    const start = yearOf(numbers[0], era);
    const end = numbers.length > 1 ? yearOf(numbers[1], era) : null;
    if (!start) continue;
    spans.push({ start, end, raw: group[0].trim() });
  }

  if (!spans.length) {
    const marked = [];
    for (const m of src.matchAll(ERA_AFTER_RE)) marked.push({ at: m.index, year: yearOf(m[1], m[2]) });
    for (const m of src.matchAll(ERA_BEFORE_RE)) marked.push({ at: m.index, year: yearOf(m[2], m[1]) });
    marked.sort((a, b) => a.at - b.at);
    for (const { year, at } of marked) {
      if (!year) continue;
      const prev = spans.at(-1);
      if (prev && prev.end === null && at - (prev.at ?? 0) < 40) {
        prev.end = year;
        prev.raw = `${prev.start.label} - ${year.label}`;
        prev.at = at;
        continue;
      }
      spans.push({ start: year, end: null, raw: year.label, at });
    }
  }

  return spans.map(({ at, ...span }) => span);
}

/**
 * The earliest and latest year a text states: `{ born, died }`. A two-ended span reads as a
 * lifespan (birth first); a single year is the only date the text carries, so it fills `died`.
 * Returns null when the text states no year at all.
 */
export function lifespanYears(text) {
  const spans = extractYearSpans(text);
  const pair = spans.find((s) => s.end);
  if (pair) {
    return pair.start.chron <= pair.end.chron
      ? { born: pair.start, died: pair.end }
      : { born: pair.end, died: pair.start };
  }
  return spans.length ? { born: null, died: spans[0].start } : null;
}

/** The chronological numbers of every year a text states (for an ordering question). */
export function yearNumbers(text) {
  const out = [];
  for (const span of extractYearSpans(text)) {
    out.push(span.start.chron);
    if (span.end) out.push(span.end.chron);
  }
  return out;
}

/** Plain numbers a turn names ("before the year 100") — the comparison side of an ordering ask. */
export function plainYearNumbers(text) {
  return [...normalize(text).matchAll(/\b(\d{1,4})\b/g)].map((m) => Number(m[1]));
}
