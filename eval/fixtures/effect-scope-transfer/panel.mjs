import { digest } from '../../external/sample.mjs';

const cases = [
  ['nominal-wording-before-count', 'bullets', 'Give me a bullet list of the following note with unchanged wording and exactly three items:',
    ['Turn gauge 7 to zero.', 'Turn gauge 7 to zero.', 'Record 1.6 mm in the blue book.'], 'nominal_operation', 'give'],
  ['nominal-count-before-wording', 'bullets', 'Provide a bullet list of the following report with exactly two points and no wording changes:',
    ['Place the brass key in Locker 6.', 'Write “Collected” beside the entry.'], 'nominal_operation', 'provide'],
  ['nominal-source-after-artifact', 'bullets', 'Give me a two-item bullet list of the memo shown below with its original wording:',
    ['Márta will open Room 5 at dawn.', 'Leave the silver folder on the café counter.'], 'nominal_operation', 'give'],
  ['imperative-keep', 'bullets', 'Reformat this passage as two bullet points and keep its wording unchanged:',
    ['Place tube 8 in Rack C.', 'Mark the card at 10:45.'], 'reshape', 'reformat'],
  ['joined-preserve', 'bullets', 'Turn the passage below into three bullet points and preserve its exact wording:',
    ['Check the 🧯 at Door A.', 'Check the 🧯 at Door A.', 'Copy serial 31 into the ledger.'], 'reshape', 'turn'],
  ['joined-negated-change', 'bullets', 'Convert this passage into two bullet points and do not change any words:',
    ['Turn the lock a quarter turn.', 'Leave the key under tray 7.'], 'reshape', 'convert'],
  ['detached-preserving', 'bullets', 'Turn the text below into two bullet points, preserving the wording:',
    ['Put bag 19 on the upper rail.', 'Leave the spare bag in the drawer.'], 'reshape', 'turn'],
  ['subordinate-without', 'bullets', 'Format this passage as two bullet points without changing its wording:',
    ['Éva will bring sample 3 to the lab.', 'Check the clock above Bench B.'], 'reshape', 'format'],
  ['plain-summary', 'extract', 'Summarize this passage in exactly one sentence:',
    ['The Denby branch moves to Mill Road on 9 June.', 'The doorbell has a brass button.'], 'extract', 'summarize', [0]],
  ['plain-edit', 'edit', 'Expand the contractions in this passage:',
    ["We shouldn't open Carton 11 yet.", "It won't arrive until Friday."], 'edit', 'expand',
    ['We should not open Carton 11 yet. It will not arrive until Friday.']],
  ['independent-print', 'bullets', 'Turn this passage into two bullet points and translate it into German:',
    ['The north lift closes at 19:15.', 'Use the east stairs until Thursday.'], 'reshape', 'turn', 'independent-translation'],
  ['disjoin-format', 'bullets', 'Reformat this passage as two bullet points or keep its wording unchanged:',
    ['Count the eight tabs in packet 3.', 'Place the packet in Drawer E.'], 'reshape', 'reformat', 'disjunctive-request'],
  ['change-conflict', 'bullets', 'Turn this passage into two bullet points and keep its wording unchanged but simplify the terminology:',
    ['Verify relay continuity on terminal 5.', 'Isolate the auxiliary circuit first.'], 'reshape', 'turn', 'preservation-conflict'],
  ['count-conflict', 'bullets', 'Give a two-item bullet list of the passage below with exactly three points and the wording unchanged:',
    ['Park the van near Bay 4.', 'Turn in the yellow slip.'], 'nominal_operation', 'give', 'conflicting-counts'],
  ['different-source', 'bullets', 'Turn the note below into two bullet points and keep the wording of the attached report unchanged:',
    ['Bring mug 2 to the meeting room.', 'Use the red tray for the cups.'], 'reshape', 'turn', 'conflicting-source-ownership'],
  ['missing-source', 'bullets', 'Give me a bullet list of the attached memo with exactly two items and unchanged wording.',
    [], 'nominal_operation', 'give', 'source-absent'],
  ['unsupported-audience', 'bullets', 'Reformat this passage as two bullet points and keep the wording unchanged for the board:',
    ['Store drum 10 in the south shed.', 'Log the room temperature at noon.'], 'reshape', 'reformat', 'unhandled-audience'],
];

export const rows = cases.map(([id, mode, instruction, units, purpose, verb, expectation]) => {
  const source = units.join(' ');
  const reason = typeof expectation === 'string' ? expectation : undefined;
  return {
    id, mode, units, source, purpose, verb, reason, turns: [source ? instruction + '\n' + source : instruction],
    ...(mode === 'extract' && !reason && { payload: expectation.map(index => units[index]) }),
    ...(mode === 'edit' && !reason && { allowed: expectation, contains: expectation, payload: expectation }),
  };
});
export const goldDigest = digest(JSON.stringify(rows));
export const binding = {
  pool: 'effect-scope-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'effect-scope-transfer-01', nlu: 'brainvss',
};
