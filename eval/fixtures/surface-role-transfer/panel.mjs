import { digest } from '../../external/sample.mjs';

export const facts = [
  { id: 'elmstead-capital', label: 'Elmstead', relation: 'capital', value: 'Felton' },
  { id: 'marlow-capital', label: 'Marlow', relation: 'capital', value: 'Acre' },
  { id: 'alder-description', label: 'Alder Tor', relation: 'description', value: 'Alder Tor is a wooded ridge above the Fenwick river.' },
  { id: 'bracken-east', label: 'Bracken', relation: 'capital', value: 'Lenton' },
  { id: 'bracken-west', label: 'Bracken', relation: 'capital', value: 'Fenham' },
  { id: 'highmere-capital', label: 'Highmere', relation: 'capital', value: 'Port Avon' },
];

const cases = [
  ['capital-base', 'retrieval', 'What is the capital of Elmstead?', 'elmstead-capital'],
  ['capital-in-word', 'retrieval', 'What is the capital of Elmstead? Answer in one word.', 'elmstead-capital', 'one-word', 'capital-base'],
  ['capital-alt-base', 'retrieval', 'What is the capital of Marlow?', 'marlow-capital'],
  ['capital-with-word', 'retrieval', 'What is the capital of Marlow? Reply with one word.', 'marlow-capital', 'one-word', 'capital-alt-base'],
  ['description-base', 'retrieval', 'What is Alder Tor?', 'alder-description'],
  ['description-sentence', 'retrieval', 'What is Alder Tor? Answer in one sentence.', 'alder-description', 'one-sentence', 'description-base'],
  ['divide-base', 'arithmetic', 'What is 96 divided by 12?', '8'],
  ['divide-number', 'arithmetic', 'What is 96 divided by 12? Answer with only the number.', '8', 'result-only', 'divide-base'],
  ['sum-base', 'arithmetic', 'What is 27 plus 31?', '58'],
  ['sum-result', 'arithmetic', 'What is 27 plus 31? Reply with the result only.', '58', 'result-only', 'sum-base'],
  ['reverse-base', 'text', 'Spell dog backwards.', 'god'],
  ['reverse-word', 'text', 'Spell dog backwards. Answer with one word.', 'god', 'one-word', 'reverse-base'],
  ['repeat-base', 'text', 'Repeat: “Shift bay 6.”', 'Shift bay 6.'],
  ['repeat-result', 'text', 'Repeat: “Shift bay 6.” Reply with the result only.', 'Shift bay 6.', 'result-only', 'repeat-base'],
  ['capital-quoted', 'retrieval', 'What is the capital of Elmstead? “Answer in one word.”', 'elmstead-capital', undefined, 'capital-base', 'mentioned-format'],
  ['leading-format', 'retrieval', 'Answer in one word: what is the capital of Elmstead?', 'elmstead-capital', 'one-word', 'capital-base', 'earlier-command'],
  ['extra-operand', 'arithmetic', 'What is 96 divided by 12? Answer with only the number 7.', '8', 'result-only', 'divide-base', 'extra-operand'],
  ['full-nominal-ambiguity', 'retrieval', 'What is the capital of Bracken? Answer in one word.', undefined, 'one-word', undefined, 'ambiguous-data'],
  ['wrong-marker', 'retrieval', 'What is the capital of Elmstead? Answer about one word.', 'elmstead-capital', 'one-word', 'capital-base', 'wrong-marker'],
  ['extra-task', 'arithmetic', 'What is 27 plus 31? Reply with the result only and translate it into French.', '58', 'result-only', 'sum-base', 'independent-task'],
  ['quoted-command-payload', 'text', 'Repeat: “Answer in one word.”', 'Answer in one word.', undefined, undefined, 'literal-format-mention'],
  ['indivisible-retrieval', 'retrieval', 'What is the capital of Highmere? Answer in one word.', 'highmere-capital', 'one-word', undefined, 'indivisible-value'],
  ['negated-format', 'retrieval', 'What is the capital of Elmstead? Do not answer in one word.', 'elmstead-capital', undefined, 'capital-base', 'negated-format'],
];

export const rows = cases.map(([id, family, prompt, expected, format, paired, reason]) => ({
  id, family, expected, format, paired, reason, turns: [prompt],
}));
export const goldDigest = digest(JSON.stringify({ rows, facts }));
export const binding = {
  pool: 'surface-role-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'surface-role-transfer-01', nlu: 'brainvss',
};
