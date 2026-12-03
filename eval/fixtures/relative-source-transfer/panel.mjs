import { digest } from '../../external/sample.mjs';

const cases = [
  {
    id: 'dispatch-note', mode: 'extract',
    instruction: 'Summarize the note that follows in exactly one sentence:',
    units: ['The Donnel depot will accept deliveries through Gate 7 until 14:25 on Friday.', 'A whiteboard stands inside the waiting area.', 'The bulletin paper is plain.'],
    selected: [0],
  },
  {
    id: 'inspection-report', mode: 'extract',
    instruction: 'Please summarize the report shown below in two sentences:',
    units: ['The Rivet Museum returns the six large prints on 4 December.', 'The Rivet Museum keeps the three small prints until 9 December.', 'A red cord hangs on the back of the door.'],
    selected: [0, 1],
  },
  {
    id: 'operations-passage', mode: 'extract',
    instruction: 'Could you summarize the passage provided below in one sentence?',
    units: ['The new Aven ferry departs from Pier 6 at 09:05 on Saturday.', 'Benches at the pier were painted last year.'],
    selected: [0],
  },
  {
    id: 'comparable-bare-selector', mode: 'extract',
    instruction: 'Summarize the text below in exactly two sentences:',
    units: ['The library adds 8 reading desks this week.', 'The library opens an hour later on 3 May.', 'The old sign uses narrow lettering.'],
    selected: [0, 1],
  },
  {
    id: 'expand-following', mode: 'edit',
    instruction: 'Expand the contractions in the note that follows:',
    units: ["We're expecting 12 crates after 17:15.", "The forklift won't be available until Monday."],
    allowed: ['We are expecting 12 crates after 17:15. The forklift will not be available until Monday.'],
  },
  {
    id: 'formal-shown', mode: 'edit',
    instruction: 'Rewrite the message shown below in a formal register:',
    units: ['Hey, send the crane inspection form to Lidia by 2 October.', 'Thanks.'],
    allowed: ['Please send the crane inspection form to Lidia by 2 October. Thank you.',
      'Please submit the crane inspection form to Lidia by 2 October. Thank you.'],
  },
  {
    id: 'shorten-relative', mode: 'shorten',
    instruction: 'Could you make the text that follows shorter?',
    units: ['The Rovan branch stops taking new repairs at 13:20 on Thursday.', 'The pavement is dry.', 'The old map has a paper cover.'],
    selected: [0],
  },
  {
    id: 'bullets-following', mode: 'bullets',
    instruction: 'Reformat the paragraph that follows as exactly two bullet points without changing the wording:',
    units: ['Seal the 8 containers with blue tape.', 'Put the containers on Rack 7 before 10:05.'],
  },
  {
    id: 'bullets-shown', mode: 'bullets',
    instruction: 'Format the text shown below as two bullet points without changing the wording:',
    units: ['Renée labels the spare cabinet “Returns”.', 'Renée puts the key beside the clock.'],
  },
  {
    id: 'numbered-shown', mode: 'paragraph',
    instruction: 'Could you turn the numbered list shown below into one paragraph with the wording unchanged?',
    units: ['Measure 3.75 meters from the south wall.', 'Leave the flag beside the café.', 'Leave the flag beside the café.'],
    separator: '\r\n',
  },
  {
    id: 'unrelated-relative-predicate', mode: 'control',
    instruction: 'Summarize the note that contradicts the safety manual in one sentence:',
    units: ['The green door leads to the courtyard.', 'The old manual lists a different route.'],
    reason: 'relative-predicate-not-a-source-selector',
  },
  {
    id: 'relative-with-subject-and-object', mode: 'control',
    instruction: 'Expand the contractions in the message that Mia sends to the dispatch team tomorrow:',
    units: ["We won't shut the depot on 5 July.", "It'll open at 07:40."],
    reason: 'separate-action-with-actor-and-recipient',
  },
  {
    id: 'selector-in-source-only', mode: 'control',
    instruction: 'What phrase is quoted in the following sentence?',
    units: ['The clerk copied “summarize the note that follows” onto the board.'],
    reason: 'source-mentions-edit-directive',
  },
  {
    id: 'missing-relative-source', mode: 'control',
    instruction: 'Please rewrite the text that follows in a more formal register.',
    reason: 'no-supplied-content',
  },
];

function freezeCase({ instruction, separator, units, ...row }) {
  const numbered = row.mode === 'paragraph';
  const source = units && (numbered ? units.map((unit, index) => (index + 1) + '. ' + unit) : units)
    .join(separator ?? (numbered ? '\n' : ' '));
  const payload = row.selected?.map(index => units[index]);
  return {
    ...row, units, source, payload,
    turns: [source ? instruction + (separator ?? '\n') + source : instruction],
  };
}

export const rows = cases.map(freezeCase);
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'relative-source-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'relative-source-transfer-01', nlu: 'brainvss',
};
