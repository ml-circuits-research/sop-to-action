import { digest } from '../../external/sample.mjs';

const cases = [
  {
    id: 'museum-note', mode: 'extract',
    instruction: 'Please summarize the note that follows in one sentence:',
    units: ['Weald Museum closes its east entrance on 8 June.', 'The staff notice was printed in gray.', 'A spare map sits in the hall.'],
    selected: [0],
  },
  {
    id: 'shelf-excerpt', mode: 'extract',
    instruction: 'Summarize the excerpt below in exactly two sentences:',
    units: ['The Sorn archive moved 12 maps to Shelf D on Tuesday.', 'Retrieval restarts at 10:30 on Friday.', 'The trolley has a dent.'],
    selected: [0, 1],
  },
  {
    id: 'quarterly-brief', mode: 'extract',
    instruction: 'Could you summarize the text shown below in a single sentence?',
    units: ['Harpen Station will accept returns until 17:00 on 18 March.', 'The counter has a brass edge.'],
    selected: [0],
  },
  {
    id: 'staff-memo', mode: 'extract',
    instruction: 'Summarise the following memo in two sentences:',
    units: ['The coast team moves to Room 4 on Monday.', 'The coast team holds its first meeting at 09:15.', 'A ledger was left on the shelf.'],
    selected: [0, 1],
  },
  {
    id: 'selector-mentioned-in-source', mode: 'extract',
    instruction: 'Give me a one-sentence summary of the notice below:',
    units: ['The phrase “the notice below” was printed on the envelope.', 'The ferry leaves from Gate 5 at 11:40.'],
    selected: [1],
  },
  {
    id: 'expand-message', mode: 'edit',
    instruction: 'Please expand the contractions in the message that follows:',
    units: ["We aren't sending the crate before 12:15.", "It won't reach the north depot until Friday."],
    allowed: ['We are not sending the crate before 12:15. It will not reach the north depot until Friday.'],
  },
  {
    id: 'formal-note', mode: 'edit',
    instruction: 'Rewrite the note below in a more formal register:',
    units: ['Hey, send the signed Dock 8 log to Imani by 9 May.', 'Thanks.'],
    allowed: ['Please send the signed Dock 8 log to Imani by 9 May. Thank you.',
      'Please submit the signed Dock 8 log to Imani by 9 May. Thank you.'],
  },
  {
    id: 'shorten-copy', mode: 'shorten',
    instruction: 'Can you make the following text shorter?',
    units: ['The Neris clinic closes at 16:20 on Wednesday.', 'A framed poster is next to the entrance.', 'The paint is beige.'],
    selected: [0],
  },
  {
    id: 'parcel-bullets', mode: 'bullets',
    instruction: 'Reformat the paragraph below as two bullet points without changing the wording:',
    units: ['Parcel 8 belongs in the dry locker.', 'Collect the blue crate from Bay 2 at 08:45.'],
  },
  {
    id: 'numbered-duplicates', mode: 'paragraph',
    instruction: 'Could you turn the numbered list below into one paragraph with the wording unchanged?',
    units: ['Sign the arrival sheet beside Café Lumière.', 'Check container 6.', 'Sign the arrival sheet beside Café Lumière.'],
    separator: '\r\n',
  },
  {
    id: 'three-sentences-follow', mode: 'bullets',
    instruction: 'Format the sentences that follow as exactly three bullet points, leaving every word unchanged:',
    units: ['The panel weighs 2.75 kg.', 'The display reads “Stand by”.', 'The next check starts at 11:05.'],
  },
  {
    id: 'quoted-label', mode: 'control',
    instruction: 'Explain what the instruction “edit the note below” means.',
    reason: 'quoted-request',
  },
  {
    id: 'negated-memo', mode: 'control',
    instruction: 'Do not summarize the following memo:',
    units: ['The Larch Hall budget is £600.', 'The hall opens at 07:30.'],
    reason: 'negated-operation',
  },
  {
    id: 'absent-copy', mode: 'control',
    instruction: 'Please rewrite the text below in a formal register.',
    reason: 'no-supplied-source',
  },
  {
    id: 'duplicate-label-comparison', mode: 'control',
    instruction: 'Do the two appearances of “the notice below” in this sentence refer to the same phrase “the notice below”?',
    reason: 'duplicate-mention-not-selection',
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
  pool: 'source-selector-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'source-selector-transfer-01', nlu: 'brainvss',
};
