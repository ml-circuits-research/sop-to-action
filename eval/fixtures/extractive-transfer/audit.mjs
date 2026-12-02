import { readPool, sampleCases } from '../../external/sample.mjs';

// Only report aggregate structural signals from the nonreserved development pool.
const { cases, manifestDigest } = readPool('wildchat-1m');
const seeds = ['general-transfer-01', 'conversation-transfer-02'];
const reserved = new Set(seeds.flatMap((seed) => sampleCases(cases, 1, seed).map(({ id }) => id)));
const development = cases.filter(({ id }) => !reserved.has(id));

const lead = /^(?:please\s+|(?:can|could|would) you\s+)?(?:summari[sz]e\b|(?:give|write|provide)(?: me)? (?:a |the )?(?:brief |short |concise )?summary\b|(?:tl;dr|tldr)\b|summary\s*:)/iu;
const textPointer = /\b(?:this|following|below|supplied|provided|given)\b|\b(?:passage|excerpt|article|paragraph|text)\b/iu;
const sourceKinds = '(?:texts?|articles?|paragraphs?|passages?|excerpts?)';
const pointer = `(?:it|this(?: ${sourceKinds})?|(?:the )?(?:(?:following|provided|supplied|given) )?${sourceKinds}|the following)`;
const numbers = '(?:[0-9]{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)';
const units = '(?:sentences?|paragraphs?|points?|bullet points?|bullets?|words?)';
const explicitCount = new RegExp(`\\b${numbers}\\s+${units}\\b`, 'iu');
const requestFront = new RegExp(
  '^(?:please\\s+|(?:can|could|would) you\\s+)?'
  + `(?:summari[sz]e(?: ${pointer})?|(?:give|write|provide)(?: me)? (?:a |the )?(?:brief |short |concise )?summary(?: of ${pointer})?|tl;dr|tldr|summary)`
  + `(?: (?:in|into|using|with) (?:exactly )?${numbers} ${units})?[.!?:]?$`, 'iu',
);
const sentenceEnd = /[.!?](?=[”"'\])]*(?:\s|$))/gu;

function classify(text) {
  const input = text.trim().replaceAll('\r\n', '\n');
  if (!lead.test(input)) return null;
  const firstBreak = input.indexOf('\n');
  const firstLine = firstBreak < 0 ? input : input.slice(0, firstBreak).trim();
  const divider = firstLine.indexOf(':');
  const source = divider >= 0 && requestFront.test(firstLine.slice(0, divider).trim())
    ? input.slice(divider + 1).trim()
    : '';
  const block = firstBreak >= 0 && requestFront.test(firstLine) ? input.slice(firstBreak + 1).trim() : '';
  const supplied = block || source;
  const checkedSource = supplied.length >= 48 && (supplied.match(sentenceEnd)?.length ?? 0) >= 2;
  const heading = block ? firstLine : divider >= 0 ? firstLine.slice(0, divider) : firstLine;
  return {
    mentionsText: textPointer.test(heading),
    separateLine: Boolean(block && checkedSource),
    separateBlankLine: Boolean(block && checkedSource && /^[^\S\n]*\n/u.test(input.slice(firstBreak + 1))),
    inlineColon: Boolean(!block && source && checkedSource),
    counted: explicitCount.test(heading),
  };
}

const summary = {
  manifestDigest, excludedSeeds: seeds, excludedConversations: reserved.size, conversations: development.length,
  turns: development.reduce((count, { turns }) => count + turns.length, 0),
  candidates: { conversations: 0, turns: 0, textualHeadings: 0, separateLine: 0, separateBlankLine: 0,
    inlineColon: 0, counted: 0, suppliedAndCounted: 0 },
};
const categories = new Map();
for (const conversation of development) {
  let candidate = false;
  for (const text of conversation.turns) {
    const result = classify(text);
    if (!result) continue;
    candidate = true;
    const sums = summary.candidates;
    sums.turns++;
    sums.textualHeadings += Number(result.mentionsText);
    sums.separateLine += Number(result.separateLine);
    sums.separateBlankLine += Number(result.separateBlankLine);
    sums.inlineColon += Number(result.inlineColon);
    sums.counted += Number(result.counted);
    sums.suppliedAndCounted += Number(result.counted && (result.separateLine || result.inlineColon));
    categories.set(conversation.category, (categories.get(conversation.category) ?? 0) + 1);
  }
  summary.candidates.conversations += Number(candidate);
}
console.log(JSON.stringify({ ...summary, candidateTurnsByStratum: Object.fromEntries([...categories.entries()].sort()) }, null, 2));
