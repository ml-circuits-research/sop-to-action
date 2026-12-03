import { digest } from '../../external/sample.mjs';

const cases = [
  ['unqualified-words', 'bullets', 'Turn this passage into two bullet points and do not change the words:',
    ['Check bolt 31 before noon.', 'Put the spanner in Box B.'], 'reshape', 'turn', { ownership: 'implicit', property: 'words' }],
  ['possessive-wording', 'bullets', 'Reformat this passage as three bullet points and keep its wording unchanged:',
    ['Turn dial 6 clockwise.', 'Turn dial 6 clockwise.', 'Write 2.8 in the log.'], 'reshape', 'reformat', { ownership: 'possessive', property: 'wording' }],
  ['explicit-selected-source', 'bullets', 'Turn this passage into two bullet points and keep the wording of this passage unchanged:',
    ['Éloïse will open Room 9 at dawn.', 'Put the 🔑 on the café counter.'], 'reshape', 'turn',
    { ownership: 'selected', property: 'wording', target: 'this passage' }],
  ['explicit-selected-source-relative', 'bullets', 'Convert the note below into two bullet points and keep the original wording of the note below:',
    ['Collect badge 25 from Desk C.', 'Check it in at 13:10.'], 'reshape', 'convert',
    { ownership: 'selected', property: 'wording', qualifier: 'original', target: 'the note below' }],
  ['qualified-possessive', 'bullets', 'Turn this passage into two bullet points and preserve its exact wording:',
    ['Take the yellow envelope to Gate 4.', 'Leave the duplicate key in Drawer B.'], 'reshape', 'turn',
    { ownership: 'possessive', property: 'wording', qualifier: 'exact' }],
  ['relative-owned-property', 'bullets', 'Give me a two-item bullet list of the note shown below with its original wording:',
    ['Store vial 12 in the upper rack.', 'Check the label at 16:05.'], 'nominal_operation', 'give',
    { ownership: 'relative', property: 'wording', qualifier: 'original' }],
  ['explicit-selected-subordinate', 'bullets', 'Format this passage as two bullet points without changing the wording of this passage:',
    ['Remove the meter from Bay 3.', 'Record the reading before 10:30.'], 'reshape', 'format',
    { ownership: 'selected', property: 'wording', target: 'this passage' }],
  ['closed-summary', 'extract', 'Summarize this passage in exactly one sentence:',
    ['The Hinton pool reopens on 21 October.', 'Two plants sit outside the front desk.'], 'extract', 'summarize', { payload: [0] }],
  ['closed-edit', 'edit', 'Expand the contractions in this passage:',
    ["We won't take crate 12 today.", "It isn't ready for shipping."], 'edit', 'expand',
    { reply: 'We will not take crate 12 today. It is not ready for shipping.' }],
  ['closed-paragraph', 'paragraph', 'Turn the numbered list below into one paragraph with the wording unchanged:',
    ['Close both lockers by 18:30.', 'Send the signed sheet to Cécile.'], 'reshape', 'turn', { numbered: true, ownership: 'implicit', property: 'wording' }],
  ['explicit-other-source', 'bullets', 'Turn this passage into two bullet points and keep the wording of the attached report unchanged:',
    ['Close the side hatch at 19:00.', 'Leave a note beside the latch.'], 'reshape', 'turn',
    { reason: 'other-source', target: 'the attached report', closure: 'unresolved' }],
  ['ambiguous-pronominal-owner', 'bullets', 'Convert the note below into two bullet points and keep the wording of that unchanged:',
    ['Press button 7 twice.', 'Record both pulses in Block D.'], 'reshape', 'convert',
    { reason: 'ambiguous-owner', target: 'that', closure: 'unresolved' }],
  ['multiple-owner-candidates', 'bullets', 'Turn this passage into two bullet points and preserve the wording of this passage and the appendix:',
    ['Lift frame 8 onto the dolly.', 'Store the straps in Cabinet A.'], 'reshape', 'turn',
    { reason: 'multiple-owner-candidates', target: 'this passage and the appendix', closure: 'unresolved' }],
  ['wrong-property', 'bullets', 'Reformat this passage as two bullet points and keep the spacing unchanged:',
    ['Load package 11 at the south door.', 'Close the door before 12:10.'], 'reshape', 'reformat',
    { reason: 'unsupported-property', property: 'spacing', closure: 'unresolved' }],
  ['wrong-qualifier', 'bullets', 'Turn this passage into two bullet points and keep only the technical wording unchanged:',
    ['Align the spring with Tab 4.', 'The cover rests near the window.'], 'reshape', 'turn',
    { reason: 'partial-coverage-qualifier', qualifier: 'only the technical', closure: 'unresolved' }],
  ['conflicting-property-action', 'bullets', 'Turn this passage into two bullet points and keep its wording unchanged while simplifying its technical terms:',
    ['Measure impedance at terminal 6.', 'Isolate the pilot loop first.'], 'reshape', 'turn',
    { reason: 'conflicting-operation', ownership: 'possessive', closure: 'incomplete' }],
  ['mistargeted-relative', 'bullets', 'Give me a two-item bullet list of this note and preserve the wording of the attachment shown below:',
    ['Close Cabinet 8 after the count.', 'Give the blue key to Ona.'], 'nominal_operation', 'give',
    { reason: 'unverified-other-relative-source', target: 'the attachment shown below', closure: 'unresolved' }],
  ['wrong-property-other-source', 'bullets', 'Turn this passage into two bullet points and keep the numbering of the report unchanged:',
    ['Fill container 5 to the line.', 'Set it under the red lamp.'], 'reshape', 'turn',
    { reason: 'other-source-and-property', property: 'numbering', target: 'the report', closure: 'unresolved' }],
];

export const rows = cases.map(([id, mode, instruction, units, purpose, verb, expectation]) => {
  const { reason, payload, reply, numbered, ...targetGold } = expectation;
  const source = numbered ? units.map((unit, index) => String(index + 1) + '. ' + unit).join('\n') : units.join(' ');
  return {
    id, mode, units, source, purpose, verb, reason, targetGold, turns: [instruction + '\n' + source],
    ...(mode === 'extract' && { payload: payload.map(index => units[index]) }),
    ...(mode === 'edit' && { allowed: [reply], contains: [reply], payload: [reply] }),
  };
});
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'effect-target-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'effect-target-transfer-01', nlu: 'brainvss',
};
