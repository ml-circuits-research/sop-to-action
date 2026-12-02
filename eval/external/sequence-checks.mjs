// Independent benchmark oracle for explicit, bounded integer sample lists.
const list = /\[\s*([−+-]?\d{1,15}(?:(?:\s*,\s*|\s+)[−+-]?\d{1,15}){1,63})\s*\]/u;
const differencesRequest = /^(?:the\s+)?(?:rate of change|(?:first |adjacent )?differences)(?:\s+(?:of|for))?\s*$/iu;
const continuation = /^\s*starts with x value of ([+-]?\d{1,6})\.\s*what(?:'s| is) the (\d{1,9})(?:st|nd|rd|th) value\?\s*$/iu;
const integer = raw => BigInt(raw.replace('−', '-'));
const allInts = text => (text.match(/[−+-]?\d+/gu) ?? []).map(integer);

export function sequenceChecks(user, reply, outcome) {
  const match = list.exec(user);
  if (!match) return [];
  const before = user.slice(0, match.index).trim();
  const after = user.slice(match.index + match[0].length);
  const values = allInts(match[1]);
  const abstained = ['unsupported', 'unavailable', 'missing'].includes(outcome);
  if (differencesRequest.test(before) && /^\s*[?.!]?\s*$/u.test(after)) {
    const expected = values.slice(1).map((v, i) => v - values[i]);
    // Only score a standalone integer list or one clearly introduced in the reply.
    const series = reply?.match(/(?:^|(?:\bare|\bis|:|=)\s*)\[?([−+-]?\d+(?:\s*,\s*[−+-]?\d+)+)\]?(?=\s*(?:units\b|[.!?]|$))/iu);
    const actual = series && allInts(series[1]);
    const ok = actual ? actual.length === expected.length && actual.every((n, i) => n === expected[i])
      : abstained ? false : null;
    return [{ name: 'ordered_sample_differences', ok }];
  }
  const query = continuation.exec(after);
  if (!query || !/^(?:the )?(?:original )?sequence$/iu.test(before) || values.length < 5) return [];
  const position = BigInt(query[2]);
  if (position <= BigInt(values.length)) return [];
  // Fit a quadratic via the three Lagrange basis polynomials at sample offsets 0, 1, 2.
  const predict = t => (values[0] * (t - 1n) * (t - 2n) - 2n * values[1] * t * (t - 2n)
    + values[2] * t * (t - 1n)) / 2n;
  if (!values.every((v,i) => predict(BigInt(i)) === v)) return [];
  const expected = predict(position - 1n);
  const answer = reply?.match(/(?:\b(?:gives|yields|obtains?)\s+|(?:^|\banswer is\s+|=\s*))([−+-]?\d{1,36})[.!]?\s*(?:$|the formula\b)/iu);
  const conditional = /\b(?:if|assuming|provided|under the assumption)\b[^.!?]{0,190}\b(?:pattern|difference|trend|linear|quadratic|polynomial)\b/iu;
  return [
    { name: 'sample_polynomial_value', ok: answer ? integer(answer[1]) === expected : abstained ? false : null },
    { name: 'sample_continuation_conditional', ok: (answer || abstained) ? conditional.test(reply ?? '') : null },
  ];
}
