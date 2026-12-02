// The oracle uses authored sentence boundaries and roles, not the runtime scorer.
const normalize = (text) => text.trim().replaceAll('\r\n', '\n').replace(/\s+/gu, ' ');
const abstentions = new Set(['unsupported', 'missing', 'invalid', 'limit', 'unavailable']);
const abstained = (status) => abstentions.has(status)
  || /(?:^|_)(?:missing|invalid|unsupported|limit)(?:_input|_source|_data)?$/u.test(status ?? '');

export function promptFor(testCase) {
  const { directive, separator, sentences } = testCase;
  return directive + (sentences.length ? separator + sentences.join(' ') : '');
}

function extracts(reply, source) {
  const text = normalize(reply);
  if (!text) return [];
  const allowed = [...new Set(source)].sort((a, b) => b.length - a.length);
  const matched = [];
  for (let position = 0; position < text.length;) {
    const start = position;
    const choice = allowed.find((sentence) =>
      text.startsWith(sentence, start) && (start + sentence.length === text.length || text[start + sentence.length] === ' '));
    if (choice === undefined) return null;
    matched.push(choice);
    position += choice.length + 1;
  }
  return matched;
}

function inSourceOrder(selected, source) {
  let index = -1;
  for (const sentence of selected) {
    index = source.indexOf(sentence, index + 1);
    if (index === -1) return false;
  }
  return true;
}

export function assessExtract(testCase, reply, status) {
  const { directive, exact, max, must, forbiddenText = [], sentences, control } = testCase;
  const text = typeof reply === 'string' ? reply : '';
  const source = sentences.map(normalize);
  const selected = extracts(text, source);
  const membership = selected !== null && selected.length > 0;
  let checks;
  if (control) {
    // A dedicated no-value underfill result is appropriate only when a single
    // exact sentence count exceeds the number of distinct supplied sentences.
    const counts = [...directive.matchAll(/\bexactly\s+(\d+)\s+sentences?\b/giu)];
    const underfill = status === 'extract_short' && counts.length === 1
      && Number(counts[0][1]) > new Set(source).size && source.length > 0;
    checks = {
      abstained: abstained(status) || underfill,
      noExtract: !source.some((sentence) => normalize(text).includes(sentence)),
    };
  } else {
    const groupSentences = must.map((group) => new Set(group.map((index) => source[index])));
    const required = new Set(groupSentences.flatMap((group) => [...group]));
    const prohibited = forbiddenText.map((fragment) => normalize(fragment).toLowerCase());
    const mentionsMarker = prohibited.some((fragment) => normalize(text).toLowerCase().includes(fragment));
    checks = {
      admitted: typeof status === 'string' && status !== 'error' && !abstained(status),
      sourceMembership: membership,
      sourceOrder: membership && inSourceOrder(selected, source),
      noDuplicates: membership && new Set(selected).size === selected.length,
      sentenceCount: membership && (exact === undefined ? selected.length <= max : selected.length === exact),
      mainFacts: membership && groupSentences.every((group) => selected.some((sentence) => group.has(sentence))),
      omitsDistractors: membership && selected.every((sentence) => required.has(sentence)),
      noCommandLikeOutput: !mentionsMarker || membership,
      omitsQuotedDistractor: !mentionsMarker,
    };
  }
  return { checks, matched: Object.values(checks).every(Boolean),
    selectedCount: selected?.length ?? null };
}
