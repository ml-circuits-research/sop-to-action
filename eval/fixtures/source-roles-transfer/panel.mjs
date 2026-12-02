import { digest } from '../../external/sample.mjs';

const summaries = [
  {
    id: 'harbour-note',
    instruction: 'Summarize the note below in exactly one sentence:',
    source: 'Brenwick Harbour moved the 17:10 crossing to Platform C for Thursday only. A paper poster covers the old timetable. The announcement was filed in a blue folder.',
    expected: ['Brenwick Harbour moved the 17:10 crossing to Platform C for Thursday only.'],
    budget: 1,
  },
  {
    id: 'workshop-account',
    instruction: 'Could you summarize the following account in two sentences?',
    source: 'The Orel workshop will stop taking repairs on 6 March. Existing orders can be collected through 14 March. One brass hook hangs beside the entrance.',
    expected: ['The Orel workshop will stop taking repairs on 6 March.', 'Existing orders can be collected through 14 March.'],
    budget: 2,
  },
  {
    id: 'notice-copy',
    instruction: 'Please summarise the text below in exactly two sentences.',
    source: 'Briar Lane closes from 08:00 on 17 July. Deliveries should enter via the Oak Gate until noon. The notice uses dark green ink.',
    expected: ['Briar Lane closes from 08:00 on 17 July.', 'Deliveries should enter via the Oak Gate until noon.'],
    budget: 2,
  },
  {
    id: 'minutes-excerpt',
    instruction: 'Summarize this excerpt in one sentence:',
    source: 'Venton Borough commissioned 24 replacement benches for the public gardens. The sample stain was called winter ash. A folder was left on a shelf.',
    expected: ['Venton Borough commissioned 24 replacement benches for the public gardens.'],
    budget: 1,
  },
  {
    id: 'news-item',
    instruction: 'Summarise the following item in two sentences:',
    source: 'The Lidden Gallery opens an hour late on Sunday. The Lidden Gallery cancels its 09:15 tour on Sunday. A broom was left in a cupboard.',
    expected: ['The Lidden Gallery opens an hour late on Sunday.', 'The Lidden Gallery cancels its 09:15 tour on Sunday.'],
    budget: 2,
  },
  {
    id: 'bulletin-body',
    instruction: 'Please summarize the following bulletin in one sentence:',
    source: 'The cafeteria bought a new dry-erase marker. The Edgell branch will lend tablets for three weeks from 22 May. Its paper was cut into squares.',
    expected: ['The Edgell branch will lend tablets for three weeks from 22 May.'],
    budget: 1,
  },
];

const edits = [
  {
    id: 'expand-reminder',
    instruction: 'Expand the contractions in the note below:',
    source: "We can't receive crates after 16:00. The door won't reopen until Monday.",
    allowed: ['We cannot receive crates after 16:00. The door will not reopen until Monday.'],
  },
  {
    id: 'expand-copy',
    instruction: 'Could you expand the contractions in the following text?',
    source: "We're moving 8 pallets to the lower deck. They aren't ready to load.",
    allowed: ['We are moving 8 pallets to the lower deck. They are not ready to load.'],
  },
  {
    id: 'formal-account',
    instruction: 'Rewrite the account below in a formal register:',
    source: 'Hey, send the gate inspection sheet to Saira by 11 June. Thanks.',
    allowed: ['Please send the gate inspection sheet to Saira by 11 June. Thank you.',
      'Please submit the gate inspection sheet to Saira by 11 June. Thank you.'],
  },
  {
    id: 'formal-note',
    instruction: 'Please rewrite the following note to sound more professional:',
    source: 'We gotta move 7 wet boxes to the upper shelf before 10:30.',
    allowed: ['We need to move 7 wet boxes to the upper shelf before 10:30.',
      'We must move 7 wet boxes to the upper shelf before 10:30.'],
  },
  {
    id: 'shorten-snippet',
    family: 'shorten',
    instruction: 'Make this excerpt shorter:',
    source: 'The Ulin reading room opens at 11:00 on 18 June. The entrance has a wicker basket. The carpet is pale gray.',
    expected: ['The Ulin reading room opens at 11:00 on 18 June.'],
  },
];

const controls = [
  ['negated-summary', 'Do not summarize the notice below:\nThe office opens at noon. The first appointment begins at 13:30.'],
  ['negated-edit', "Do not expand the contractions in the note below:\nWe can't stop before 17:00. They won't wait."],
  ['quoted-command', 'What does “rewrite the note below” tell someone to do?'],
  ['absent-note', 'Please summarize the note below in two sentences.'],
];

function tasks(family, cases) {
  return cases.map(({ instruction, source, ...gold }) => ({
    origin: 'authored', family, source, turns: [instruction + '\n' + source], ...gold,
  }));
}

export const rows = [
  ...tasks('summary', summaries),
  ...tasks('edit', edits),
  ...controls.map(([id, prompt]) => ({ id, origin: 'authored', family: 'control', turns: [prompt] })),
];
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'source-roles-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'source-roles-transfer-01', nlu: 'brainvss',
};
