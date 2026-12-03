import { digest } from '../../external/sample.mjs';

const cases = [
  {
    id: 'give-summary-dock', mode: 'extract',
    instruction: 'Give me a one-sentence summary of the note below:',
    units: ['The Vardon dock reopens to cargo vans at 06:30 on 19 May.', 'A chair stands beside the gate.'],
    selected: [0],
  },
  {
    id: 'provide-summary-archive', mode: 'extract',
    instruction: 'Please provide a summary of the following report in exactly two sentences:',
    units: ['The Bolton archive moves 26 reels to Room C on 2 April.', 'The Bolton archive resumes access at 10:00 the following day.', 'The old desk has an oak top.'],
    selected: [0, 1],
  },
  {
    id: 'modal-summary-water', mode: 'extract',
    instruction: 'Could you give a summary of this passage in one sentence?',
    units: ['Water service on Ash Lane resumes at 14:20 on Thursday.', 'The flier is printed on yellow paper.'],
    selected: [0],
  },
  {
    id: 'provide-me-summary-map', mode: 'extract',
    instruction: 'Can you provide me a two-sentence summary of the text below?',
    units: ['The Westmere map room closes on 11 July.', 'The Westmere map room moves its public desk to Level 3.', 'An aloe plant stands near reception.'],
    selected: [0, 1],
  },
  {
    id: 'summary-report-shown', mode: 'extract',
    instruction: 'Give a summary of the report shown below in exactly one sentence:',
    units: ['The east gate needs a new coat of paint.', 'Sixty trays will be delivered to the east gate at 11:05 on 14 June.'],
    selected: [1],
  },
  {
    id: 'synopsis-summary-variant', mode: 'extract',
    instruction: 'Provide a one-sentence synopsis of the memo below:',
    units: ['The Rennet clinic will give flu vaccines in Room 8 from Monday.', 'The map by the entrance uses two colors.'],
    selected: [0],
  },
  {
    id: 'give-bullet-steps', mode: 'bullets',
    instruction: 'Give me a two-item bullet list from the paragraph below without changing any words:',
    units: ['Collect seal 24 from the south locker.', 'Fit it to the silver hatch before 09:30.'],
  },
  {
    id: 'provide-bullet-duplicate', mode: 'bullets',
    instruction: 'Provide a bullet list of exactly three points from the text below with the wording unchanged:',
    units: ['Check Gauge 7.', 'Check Gauge 7.', 'Write the reading beside “Hold”.'],
  },
  {
    id: 'modal-provide-bullet', mode: 'bullets',
    instruction: 'Could you provide a two-point bullet list of the following passage without changing its wording?',
    units: ['Renée will move crate 8 to the café entrance.', 'She will leave the card in the locker.'],
  },
  {
    id: 'recipient-source-crossover', mode: 'control',
    instruction: 'Give the report below a one-sentence summary of Maya:',
    units: ['The inspection desk only accepts copies before 12:20.'],
    reason: 'supplied-report-is-recipient-not-summary-source',
  },
  {
    id: 'summary-no-source', mode: 'control',
    instruction: 'Please provide a summary of the attached memo in one sentence.',
    reason: 'no-supplied-source',
  },
  {
    id: 'summary-noun-quoted', mode: 'control',
    instruction: 'Explain what “give me a summary” means.',
    reason: 'quoted-operation-not-requested',
  },
  {
    id: 'summary-noun-inside-body', mode: 'control',
    instruction: 'What did the technician write on the label?',
    units: ['The technician wrote “Provide a summary in one sentence” on the label.'],
    reason: 'operation-mentioned-in-body',
  },
  {
    id: 'summary-plus-translation', mode: 'control',
    instruction: 'Give me a summary of this note in one sentence and translate it into Italian:',
    units: ['The north library closes for inventory on 28 April.', 'The sign hangs beside the glass door.'],
    reason: 'compound-summary-and-translation',
  },
  {
    id: 'summary-word-budget', mode: 'control',
    instruction: 'Provide a summary of the report below in one sentence and no more than 15 words:',
    units: ['An electrician replaced both feeder switches in the west maintenance building on Wednesday.', 'The log cover is royal blue.'],
    reason: 'additional-word-budget-outside-span-selector',
  },
];

function freezeCase({ instruction, units, ...row }) {
  const source = units?.join(' ');
  const payload = row.selected?.map(index => units[index]);
  return { ...row, units, source, payload, turns: [source ? instruction + '\n' + source : instruction] };
}

export const rows = cases.map(freezeCase);
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'nominal-request-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'nominal-request-transfer-01', nlu: 'brainvss',
};
