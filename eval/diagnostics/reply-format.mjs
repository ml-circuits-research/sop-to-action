const wordRequest = /(?:^|[.!?]\s+)answer (?:with|in) (?:one|a single) word(?=\s*(?:[.!?]?$|:))/iu;
const numberRequest = /(?:^|[.!?]\s+)(?:answer with (?:only|just) the number|just the number)(?:, please)?[.!]?\s*$/iu;
const oneWord = /^[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*[.!?]?$/u;
const oneNumber = /^[+−-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?[.]?$/u;

/** Check only a concrete format explicitly requested in the user's current turn. */
export function checkReplyFormat(user, reply) {
  const format = wordRequest.test(user) ? 'oneWord' : numberRequest.test(user) ? 'oneNumber' : null;
  if (!format) return null;
  const text = typeof reply === 'string' ? reply.trim() : '';
  return { format, ok: (format === 'oneWord' ? oneWord : oneNumber).test(text) };
}
