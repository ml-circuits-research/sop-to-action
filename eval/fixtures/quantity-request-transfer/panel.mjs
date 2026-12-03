import { digest } from '../../external/sample.mjs';

const cases = [
  ['embedded-point-give', 'bullets', 'Give me a three-point bullet list from the note below, keeping the exact wording:',
    ['Bring the orange level.', 'Bring the orange level.', 'Record 7.2 mm in Box C.']],
  ['external-point-provide', 'bullets', 'Provide a bullet list of the following passage with exactly three points and no wording changes:',
    ['Núria will open Bay 5 at dawn.', 'Place the meter beside the red latch.', 'Seal crate 10 before noon.']],
  ['embedded-item-modal', 'bullets', 'Could you provide a two-item bullet list of this paragraph without changing its words?',
    ['Take the 🧰 to the café entrance.', 'Hang tag 6 on the hook.']],
  ['external-bullet-lines', 'bullets', 'Give the passage below as a bullet list in exactly two lines with the wording unchanged:',
    ['Rinse the beaker for 15 seconds.', 'Leave it on tray B.']],
  ['bare-exact-output', 'bullets', 'Please provide a bullet list of the note below in exactly three items, using the exact wording.',
    ['Move the white marker.', 'Move the white marker.', 'Leave 2 markers in the drawer.']],
  ['embedded-numeric-item', 'bullets', 'Give me a 2-item bullet list of the following passage verbatim:',
    ['Dr. Imani logged 4.5 kg.', 'Dr. Imani logged 4.5 kg.']],
  ['embedded-summary', 'extract', 'Provide me a one-sentence summary of the memo below:',
    ['The Harwick nursery reopens on 3 March.', 'The entrance chair is green.'], [0]],
  ['external-summary', 'extract', 'Could you give a summary of the following report in exactly two sentences?',
    ['The Norhelm clinic moves to Ward C on Saturday.', 'The Norhelm clinic opens there at 08:10 on Monday.', 'The floor mat is blue.'], [0, 1]],
  ['numeric-summary', 'extract', 'Give a 1-sentence summary of this passage:',
    ['Bridge 17 closes for repairs on 26 June.', 'A paper cup sits on the gatepost.'], [0]],
  ['dative-summary', 'extract', 'Can you give me a summary of the note below in two sentences?',
    ['The Vensby store closes at 16:30 for a stock count.', 'The Vensby store reopens at 09:00 on Monday.', 'The sign is made of pine.'], [0, 1]],
  ['source-count-ownership', 'control', 'Provide a bullet list of the two-item note below without changing its wording:',
    ['Return key 8.', 'Lock the east door.'], 'quantity-modifies-source-not-result'],
  ['count-recipient-ownership', 'control', 'Give the two interns a bullet list of the note below without changing its wording:',
    ['Open panel D.', 'Press the reset switch.'], 'quantity-modifies-recipient-not-result'],
  ['unknown-format-plus-translation', 'control', 'Provide a two-item pictogram list of the following text and translate it into French:',
    ['The ramp closes on Friday.', 'Use the lift on Level 4.'], 'unsupported-format-and-translation'],
  ['third-party-source-absent', 'control', 'Give me a two-sentence summary of Ada’s report using this note as context:',
    ['An envelope was handed to the office at 11:35.'], 'main-referent-absent'],
  ['operation-in-source', 'control', 'What instruction appeared on the first card?',
    ['The first card read “Give me a 2-item bullet list of the passage below”.'], 'operation-only-mentioned-in-source'],
  ['dual-constraint', 'control', 'Give a one-sentence summary of the report below in under six words:',
    ['The Corlen swim hall will shut for repairs at noon on 21 September.', 'A clock sits near the shed.'], 'unsupported-extra-word-cap'],
];

export const rows = cases.map(([id, mode, instruction, units, expected]) => {
  const source = units.join(' ');
  return {
    id, mode, units, source, turns: [instruction + '\n' + source],
    ...(mode === 'extract' && { payload: expected.map(index => units[index]) }),
    ...(mode === 'control' && { reason: expected }),
  };
});
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'quantity-request-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'quantity-request-transfer-01', nlu: 'brainvss',
};
