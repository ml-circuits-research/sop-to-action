import { digest } from '../../external/sample.mjs';

const cases = [
  ['noun-count-preservation', 'bullets', 'Give me a bullet list of the note below with exactly two items and no wording changes:',
    ['Leave van 12 at the north shed.', 'Return the blue tag to Inez.'], 'nominal_operation', 'give', 'locally-compatible-coordination'],
  ['noun-preservation-count', 'bullets', 'Provide a bullet list of this passage with unchanged wording and exactly three points:',
    ['Close valve 19.', 'Close valve 19.', 'Record 2.4 bars on the form.'], 'nominal_operation', 'provide', 'locally-compatible-coordination'],
  ['verbal-preserving-clause', 'bullets', 'Turn the text below into two bullet points, preserving its wording:',
    ['Bring the 🔧 to the café.', 'Keep part 6 on shelf D.'], 'reshape', 'turn', 'locally-compatible-coordination'],
  ['verbal-without-clause-joined', 'bullets', 'Reformat the passage below as two bullet points and do not change its wording:',
    ['Lift the board from Bay 2.', 'Leave the small hinge in place.'], 'reshape', 'reformat', 'locally-compatible-coordination'],
  ['reshape-and-translate', 'bullets', 'Turn this passage into two bullet points and translate it into Italian:',
    ['The nursery opens at 08:30.', 'The south gate stays locked.'], 'reshape', 'turn', 'independent-translation'],
  ['summary-and-edit', 'extract', 'Summarize this passage in one sentence and expand its contractions:',
    ["The Daston greenhouse won't open until Monday.", 'A rake rests by the gate.'], 'extract', 'summarize', 'independent-supported-edit'],
  ['edit-and-summary', 'edit', 'Expand the contractions and summarize the passage in one sentence:',
    ["We aren't carrying crate 9 today.", "It won't fit inside the van."], 'edit', 'expand', 'independent-supported-summary'],
  ['summary-disjunction', 'extract', 'Summarize this passage in one sentence or rewrite it in formal language:',
    ['The Fairwick offices close at noon.', 'A tray of cups sits on the sill.'], 'extract', 'summarize', 'independent-disjunction'],
  ['root-negation', 'extract', 'Do not summarize this passage or translate it:',
    ['The Axton pier is closed until Friday.', 'The handrail is painted silver.'], 'extract', 'summarize', 'negated-main-authority'],
  ['closed-summary', 'extract', 'Summarize this passage in exactly one sentence:',
    ['The Barset depot reopens on 13 August.', 'The door mat is brown.'], 'extract', 'summarize', [0]],
  ['closed-edit', 'edit', 'Expand the contractions in this passage:',
    ["We aren't moving container 7 before noon.", "It won't fit through Gate D."], 'edit', 'expand',
    ['We are not moving container 7 before noon. It will not fit through Gate D.']],
  ['closed-reshape', 'bullets', 'Turn this passage into two bullet points without changing the wording:',
    ['Check the ⚙️ on desk 8.', 'Check the ⚙️ on desk 8.'], 'reshape', 'turn'],
  ['closed-nominal', 'extract', 'Give me a one-sentence summary of this note:',
    ['The Westhall ferry leaves at 11:35 on Sunday.', 'A bell hangs by the notice board.'], 'nominal_operation', 'give', [0]],
  ['extra-audience-no-coordinate', 'bullets', 'Turn this passage into two bullet points without changing the wording for the night crew:',
    ['Move cabinet 8 to the clean bay.', 'Log the time in Book C.'], 'reshape', 'turn', 'extra-unresolved-audience'],
];

export const rows = cases.map(([id, mode, instruction, units, purpose, verb, expectation]) => {
  const source = units.join(' ');
  const reason = typeof expectation === 'string' ? expectation : undefined;
  return {
    id, mode, units, source, purpose, verb, reason, turns: [instruction + '\n' + source],
    ...(mode === 'extract' && !reason && { payload: expectation.map(index => units[index]) }),
    ...(mode === 'edit' && !reason && { allowed: expectation, contains: expectation, payload: expectation }),
  };
});
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'local-authority-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'local-authority-transfer-01', nlu: 'brainvss',
};
