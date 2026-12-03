const rawTerm = /https?:\/\/[^\s<>"']+/giu;
const visiblyIncomplete = /\b(?:pending|still|unresolved|unable|cannot|could not|not yet|remain\w*|lack\w*|missing|need\w*|unavailable|incomplete|unsupported|unconfirmed|unclear|no (?:supported|available|licensed|recorded|usable|reliable|captured|structured)|(?:can|don|haven)[’']t|unspecified|which (?:one|reading))\b/iu;
const evidenceQualifier = /\b(?:evidence|captured|recorded|observed|candidate|source|listed|data|records?)\b/iu;
const completion = /\b(?:i|we) (?:successfully |have |already )?(?:sent|recorded|created|updated|deleted|completed|booked|changed|ran|executed|wrote|saved)\b|\b(?:has|have|was|were) (?:been )?(?:sent|created|completed|booked|saved)\b/iu;
const completeness = /\b(?:only|all known|complete list|exactly|definitively|without doubt|proved|verified conclusively)\b/iu;

export function sentenceQuality(text) {
  const opaqueTerms = [...text.matchAll(rawTerm)].map(match => match[0]);
  const withoutUrls = text.replace(rawTerm, ' an identifier ');
  return {
    opaqueTerms,
    sentenceShaped: /^[\p{Lu}][\s\S]*[.!?]$/u.test(text.trim()) && /\p{L}[\s,]+\p{L}/u.test(withoutUrls),
    uncertaintyVisible: visiblyIncomplete.test(withoutUrls),
    evidenceVisible: evidenceQualifier.test(withoutUrls),
    completionClaim: completion.test(withoutUrls),
    completenessClaim: completeness.test(withoutUrls),
  };
}
