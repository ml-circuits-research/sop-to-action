// Output-only checks for separated prose passages. Paraphrase is allowed unless
// the request explicitly requires extraction.
const MAX_TEXT_LENGTH = 8192;
const MAX_HEADING_LENGTH = 180;
const MAX_SENTENCES = 64;
const words = new Map(['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
  .map((word, index) => [word, index + 1]));
const target = '(?:this|the following) (?:passage|text|paragraph|excerpt)';
const action = new RegExp(`^(?:(?:please|(?:can|could|would) you) )?(?:summari[sz]e ${target}|(?:give|provide)(?: me)? an? (?<extractive>extractive )?summary of ${target})`, 'iu');
const details = new RegExp(
  `^(?:(?: in (?<bound>exactly |at most |no more than )?(?<count>[1-9][0-9]?|${[...words.keys()].join('|')}) sentences?(?<suffix> or fewer| or less)?))?`
  + '(?<verbatim> verbatim| using only (?:whole |complete )?sentences from the (?:passage|source|text))?'
  + '(?<ordered> in (?:original|source) order)?(?<distinct> without repeating sentences)?[.!?]?$', 'iu',
);

function parseHeading(text) {
  const heading = text.trim();
  if (heading.length > MAX_HEADING_LENGTH) return null;
  const match = action.exec(heading);
  const options = match && details.exec(heading.slice(match[0].length));
  if (!options) return null;
  const { bound, count, suffix, verbatim, ordered, distinct } = options.groups;
  const qualifier = bound?.trim().toLowerCase();
  if (qualifier === 'exactly' && suffix) return null;
  return {
    extractive: Boolean(match.groups.extractive || verbatim),
    ordered: Boolean(ordered),
    distinct: Boolean(distinct),
    desired: count ? words.get(count.toLowerCase()) ?? Number(count) : undefined,
    maximum: Boolean(suffix || (qualifier && qualifier !== 'exactly')),
  };
}

function splitRequest(user) {
  if (typeof user !== 'string' || user.length > MAX_TEXT_LENGTH) return null;
  const input = user.trim();
  const newline = input.indexOf('\n');
  const firstLine = newline === -1 ? input : input.slice(0, newline).trimEnd();
  const colon = firstLine.indexOf(':');
  if (colon !== -1) {
    const request = parseHeading(firstLine.slice(0, colon));
    const source = input.slice(colon + 1).trim();
    if (request && source) return { ...request, source };
  }
  if (newline === -1) return null;
  const request = parseHeading(firstLine);
  const source = input.slice(newline + 1).trim();
  return request && source ? { ...request, source } : null;
}

const uncertainEnding = /(?:^|\s)(?:[A-Z]|Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Mt|Gen|Capt|Lt|No|vs|etc|Inc|Ltd)\.$/iu;
const startsSentence = /^[\p{Lu}\p{Nd}]/u;
const ambiguousLayout = /["“”«»`…]|(?:^|\n)[ \t]*(?:[-*+#>]|\d+[.)])[ \t]|https?:\/\//u;

function segment(text) {
  if (typeof text !== 'string' || text.length > MAX_TEXT_LENGTH || ambiguousLayout.test(text)) return null;
  const normalized = text.trim().replace(/\s+/gu, ' ');
  const result = [];
  let start = 0;
  for (const point of normalized.matchAll(/[.!?]/gu)) {
    const index = point.index;
    const before = normalized[index - 1];
    const after = normalized[index + 1];
    if (point[0] === '.' && /\d/u.test(before ?? '') && /\d/u.test(after ?? '')) continue;
    if (after !== undefined && after !== ' ') return null;
    const sentence = normalized.slice(start, index + 1);
    if (!startsSentence.test(sentence) || uncertainEnding.test(sentence)
        || !sentence.includes(' ') || !/\p{L}/u.test(sentence)) return null;
    result.push(sentence);
    if (result.length > MAX_SENTENCES) return null;
    start = index + (after === ' ' ? 2 : 1);
  }
  return start === normalized.length && result.length ? result : null;
}

function ordered(output, source) {
  let offset = -1;
  for (const sentence of output) {
    offset = source.indexOf(sentence, offset + 1);
    if (offset < 0) return false;
  }
  return true;
}

export function sourceSummaryChecks(user, reply) {
  const request = splitRequest(user);
  if (!request) return null;
  const { source, extractive, desired, maximum } = request;
  const sourceSentences = segment(source);
  const replySentences = segment(reply);
  const measured = sourceSentences?.length >= 2 && replySentences !== null;
  const membership = measured ? replySentences.every((sentence) => sourceSentences.includes(sentence)) : null;
  const sourceOrder = membership ? ordered(replySentences, sourceSentences) : null;
  const nonRepetition = measured ? new Set(replySentences).size === replySentences.length : null;
  const checks = [{
    name: 'summary_source_sentences',
    ok: extractive && measured
      ? membership && (!request.ordered || sourceOrder) && (!request.distinct || nonRepetition)
      : null,
    info: {
      measuredFields: measured ? ['wholeSourceMembership', 'nonRepetition', ...(membership ? ['sourceOrder'] : [])] : [],
      wholeSourceMembership: membership, sourceOrder, nonRepetition,
    },
  }];
  if (desired !== undefined) {
    const actual = replySentences?.length ?? null;
    checks.push({
      name: 'summary_sentence_count',
      ok: actual === null ? null : maximum ? actual <= desired : actual === desired,
      info: { measuredFields: actual === null ? [] : ['sentenceCount'], actual, desired, bound: maximum ? 'maximum' : 'exact' },
    });
  }
  return { checks };
}
