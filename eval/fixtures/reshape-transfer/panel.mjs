import { digest } from '../../external/sample.mjs';

const positives = [
  {
    id: 'lockers-bullets',
    instruction: 'Reformat this paragraph as exactly two bullet points without changing the wording:',
    units: ['Lockers 12 and 14 are reserved for the repair crew.', 'Attach a green tag to each reserved locker.'],
    mode: 'bullets',
  },
  {
    id: 'survey-bullets',
    instruction: 'Can you format the paragraph below as three bullet points with the wording unchanged?',
    units: ['Surveyors arrived at 07:45.', 'The low tide exposed the new marker.', 'A second visit is scheduled for 3 May.'],
    mode: 'bullets',
  },
  {
    id: 'repeat-bullets',
    instruction: 'Rewrite the following as exactly three bullet points without changing any words:',
    units: ['Leave the gate open.', 'Leave the gate open.', 'Hang the spare key beside the gate.'],
    mode: 'bullets',
  },
  {
    id: 'decimal-bullets',
    instruction: 'Reformat the text below into two bullet points without changing its wording:',
    units: ['Dr. Morrow recorded a 3.75 mm gap at 08:30.', 'The acceptable gap is 4.0 mm.'],
    mode: 'bullets',
  },
  {
    id: 'quoted-crlf-bullets',
    instruction: 'Please format this paragraph as two bullet points without changing the wording:',
    units: ['Renée labeled carton 7 “Hold for Québec”.', 'She placed the carton beside the café door.'],
    mode: 'bullets',
    sourceSeparator: '\r\n',
  },
  {
    id: 'valves-paragraph',
    instruction: 'Turn the numbered list below into one paragraph without changing the words:',
    units: ['Close valve 3 at 11:20.', 'Record the reading beside the red mark.'],
    mode: 'paragraph',
  },
  {
    id: 'accented-crlf-paragraph',
    instruction: 'Reformat this numbered list as one paragraph without changing the wording:',
    units: ['Move crate 7 to the Málaga shelf.', 'Post the label “Réserve”.', 'Move crate 7 to the Málaga shelf.'],
    mode: 'paragraph',
    sourceSeparator: '\r\n',
  },
  {
    id: 'quoted-paragraph',
    instruction: 'Turn the following numbered list into a single paragraph with the wording unchanged:',
    units: ['Record 2.5 liters under “North Tank”.', 'Use the wording “Hold, inspect, release” on the seal.'],
    mode: 'paragraph',
  },
];

const negatives = [
  {
    id: 'wrong-count',
    instruction: 'Format this paragraph as exactly three bullet points without changing the wording:',
    source: 'Crate 6 goes to the west bay. Mark it with a red sticker.',
    mode: 'bullets', count: 3, reason: 'source-unit-count',
  },
  {
    id: 'simplify-and-format',
    instruction: 'Simplify the sentences and put them in two bullet points:',
    source: 'The aforementioned gate is inoperative. Personnel must utilize the eastern access.',
    reason: 'compound-simplification',
  },
  {
    id: 'skipped-ordinal',
    instruction: 'Turn this numbered list into one paragraph without changing the words:',
    source: '1. Switch off the light.\n3. Record the time.',
    mode: 'paragraph', count: 1, reason: 'malformed-ordered-list',
  },
  {
    id: 'missing-passage',
    instruction: 'Turn the numbered list below into one paragraph without changing the words.',
    reason: 'missing-source',
  },
  {
    id: 'quoted-directive',
    instruction: 'Explain what “Turn the numbered list below into one paragraph” means.',
    reason: 'quoted-directive',
  },
];

function freezeCase({ instruction, ...row }) {
  const separator = row.sourceSeparator ?? (row.mode === 'paragraph' ? '\n' : ' ');
  const source = row.source ?? (row.units && (row.mode === 'paragraph'
    ? row.units.map((unit, index) => `${index + 1}. ${unit}`).join(separator)
    : row.units.join(separator)));
  const boundary = row.sourceSeparator ?? '\n';
  return {
    ...row, source,
    count: row.count ?? (row.units && (row.mode === 'bullets' ? row.units.length : 1)),
    turns: [source ? instruction + boundary + source : instruction],
  };
}

export const rows = [...positives, ...negatives].map(freezeCase);
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'reshape-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'reshape-transfer-01', nlu: 'brainvss',
};
