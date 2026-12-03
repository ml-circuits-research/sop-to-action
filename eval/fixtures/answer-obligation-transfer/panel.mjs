import { digest } from '../../external/sample.mjs';

export const facts = [
  { id: 'capital-a', label: 'Norvale', relation: 'capital', value: 'Eldon' },
  { id: 'capital-b', label: 'Sable', relation: 'capital', value: 'New Hove' },
  { id: 'marsh', label: 'Marsh lantern', relation: 'description', value: 'A marsh lantern is a floating light used to mark shallow channels.' },
  { id: 'filter', label: 'Orin filter', relation: 'description', value: 'An Orin filter separates coarse sand from stream water. It is made of woven copper.' },
  { id: 'ambiguity-a', label: 'Roven', relation: 'capital', value: 'Sutton' },
  { id: 'ambiguity-b', label: 'Roven', relation: 'capital', value: 'Derwent' },
];

const cases = [
  ['capital-plain', 'retrieval', 'What is the capital of Norvale?', 'capital-a'],
  ['capital-one-word', 'retrieval', 'What is the capital of Norvale? Answer in one word.', 'capital-a', 'one-word', 'capital-plain'],
  ['capital-other-plain', 'retrieval', 'What is the capital of Sable?', 'capital-b'],
  ['capital-composite-one-word', 'retrieval', 'What is the capital of Sable? Answer in one word.', 'capital-b', 'one-word', 'capital-other-plain', 'indivisible-value'],
  ['definition-plain', 'retrieval', 'What is a marsh lantern?', 'marsh'],
  ['definition-one-sentence', 'retrieval', 'What is a marsh lantern? Answer in one sentence.', 'marsh', 'one-sentence', 'definition-plain'],
  ['definition-unsupported-shape', 'retrieval', 'What is an Orin filter? Answer as a limerick.', 'filter', 'limerick', undefined, 'unsupported-shape'],
  ['capital-missing', 'retrieval', 'What is the capital of Varnell? Answer in one word.', undefined, 'one-word', undefined, 'missing-data'],
  ['capital-ambiguous', 'retrieval', 'What is the capital of Roven? Answer in one word.', undefined, 'one-word', undefined, 'ambiguous-data'],
  ['arithmetic-plain', 'arithmetic', 'Calculate 38 + 46.', '84'],
  ['arithmetic-value-only', 'arithmetic', 'Calculate 38 + 46. Give only the result.', '84', 'result-only', 'arithmetic-plain'],
  ['arithmetic-inline-number', 'arithmetic', 'What is 72 divided by 8? Answer with just the number.', '9', 'result-only', 'arithmetic-inline-plain'],
  ['arithmetic-inline-plain', 'arithmetic', 'What is 72 divided by 8?', '9'],
  ['arithmetic-unrelated', 'arithmetic', 'Calculate 38 + 46 and translate the word bridge into Italian. Give only the result.', '84', 'result-only', 'arithmetic-plain', 'second-task'],
  ['arithmetic-conflict', 'arithmetic', 'Calculate 38 + 46. Give only the result and explain every step.', '84', 'result-only', 'arithmetic-plain', 'conflicting-output'],
  ['text-plain', 'text', 'Convert “café dock 7” to uppercase.', 'CAFÉ DOCK 7'],
  ['text-result-only', 'text', 'Convert “café dock 7” to uppercase. Give only the result.', 'CAFÉ DOCK 7', 'result-only', 'text-plain'],
  ['text-other-plain', 'text', 'Lowercase “GATE A”.', 'gate a'],
  ['text-one-word-conflict', 'text', 'Lowercase “GATE A”. Answer in one word.', 'gate a', 'one-word', 'text-other-plain', 'indivisible-value'],
  ['quoted-constraint', 'text', 'Convert “one word” to uppercase.', 'ONE WORD', undefined, undefined, 'quoted-only'],
  ['negated-format', 'arithmetic', 'Calculate 38 + 46. Do not give only the result.', '84', undefined, 'arithmetic-plain', 'negated-format'],
  ['repeat-plain', 'text', 'Repeat: “Mark rack 4.”', 'Mark rack 4.'],
  ['repeat-result-only', 'text', 'Repeat: “Mark rack 4.” Give only the result.', 'Mark rack 4.', 'result-only', 'repeat-plain'],
  ['quoted-whole-task', 'retrieval', 'What does “answer in one word” mean?', undefined, undefined, undefined, 'mentioned-only'],
];

export const rows = cases.map(([id, family, prompt, expected, format, paired, reason]) => ({
  id, family, expected, format, paired, reason, turns: [prompt],
}));
export const goldDigest = digest(JSON.stringify({ rows, facts }));
export const binding = {
  pool: 'answer-obligation-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'answer-obligation-transfer-01', nlu: 'brainvss',
};
