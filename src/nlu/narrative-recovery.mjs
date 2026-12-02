// These are complete follow-ups. Trailing content can be a new task, and
// quotations and explicit text payloads have their own readers.
const UNDERSTANDING_CHECK = /^(?:do|did) you under?stand(?: me| what i (?:asked|meant))?[?!.]*$/iu;
// The spelling bridge can map "talled" to "taller". Treat that reading as
// "told" only in this complete request frame with a prior narrative task.
const REITERATED_REQUEST = /^i(?:['’]ve| have)? already (?:told|talled|taller|asked) you to (?:create|write|make|tell)(?: me)? (?:a|the) (?:longer |long )?story[?!.]*$/iu;

export function readNarrativeRecovery(text, history = []) {
  if (!history.at(-1)?.narrative) return {};
  const input = String(text ?? '').trim().replace(/\s+/gu, ' ');
  if (UNDERSTANDING_CHECK.test(input)) return { narrative_recovery: 'understanding' };
  if (REITERATED_REQUEST.test(input)) return { narrative_recovery: 'reiterate' };
  return {};
}
