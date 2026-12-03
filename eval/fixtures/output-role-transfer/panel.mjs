import { digest } from '../../external/sample.mjs';

const cases = [
  ['nominal-tail-words-first', 'bullets', 'Provide a bullet list of this passage with the wording unchanged and exactly three points:',
    ['Clip the chart to rail 9.', 'Clip the chart to rail 9.', 'Read the number beside “Full”.']],
  ['nominal-tail-count-first', 'bullets', 'Give me a bullet list of the note below with exactly two items and no wording changes:',
    ['Émile will bring badge 6 to Desk B.', 'He will log it at 16:40.']],
  ['verbal-tail-count-first', 'bullets', 'Turn the paragraph below into exactly three bullet points without changing the wording:',
    ['Check flange 21.', 'Check flange 21.', 'Record 4.7 mm on the yellow form.']],
  ['verbal-tail-reversed', 'bullets', 'Put this passage into bullet points without changing a word, in exactly two items:',
    ['Bring the 🧪 to the café entrance.', 'Keep it upright on shelf 2.']],
  ['nominal-fronted-preservation', 'bullets', 'Without changing the wording, give me a three-point bullet list of the text below:',
    ['Greet the first visitor.', 'Greet the first visitor.', 'Scan card 17 before 10:15.']],
  ['verbal-inline-count', 'bullets', 'Convert the text below to a list of three bullet points, preserving its wording exactly:',
    ['Open tray 1.', 'Leave tray 2 locked.', 'Put the key on the sill.']],
  ['verbal-separate-clause', 'bullets', 'Put the following passage into two bullet points and keep the original wording:',
    ['Clara will reserve Room 14 at 09:00.', 'Mark the reservation “Pending”.']],
  ['nominal-detached-clause', 'bullets', 'Please give me a two-item bullet list of the note below, and do not change any words:',
    ['Remove plug 8 before testing.', 'Set it beside the relay.']],
  ['nominal-summary-external', 'extract', 'Provide a summary of the report below in exactly two sentences:',
    ['Creland ferry service resumes on 8 May.', 'The first Creland ferry leaves at 06:10.', 'The kiosk rug has fringes.'], [0, 1]],
  ['nominal-summary-fronted', 'extract', 'In one sentence, give me a summary of the following note:',
    ['The Whitson gallery will reopen on 16 July.', 'The coat hooks are round.'], [0]],
  ['wrong-source-count', 'control', 'Give me a bullet list of the two-step note below with the wording unchanged:',
    ['Hold switch 6 down.', 'Release it after 20 seconds.'], 'source-count-does-not-bind-output-count'],
  ['recipient-count', 'control', 'Give the three inspectors a bullet list of this note without changing its words:',
    ['Move the spare hinge.', 'Fill in Form D.', 'Post the form at the gate.'], 'recipient-count-does-not-bind-output-count'],
  ['extra-translation', 'control', 'Put the passage below into exactly two bullet points without changing any words and translate it into Spanish:',
    ['The sign comes down on Monday.', 'Return both clips to the shed.'], 'contradictory-translation-and-wording-preservation'],
  ['summary-extra-word-cap', 'control', 'Give me a two-sentence summary of the report below with a total of exactly eight words:',
    ['The Ridgewell pool will close on 9 July for plumbing work.', 'The same pool will reopen on 17 July.', 'The flowers by the entry are orange.'], 'extra-word-budget-is-unhandled'],
  ['operation-mentioned-in-passage', 'control', 'What was written on the instruction card?',
    ['The card read “Put this passage into exactly two bullet points and keep the wording”.'], 'operation-mentioned-in-source-only'],
  ['extra-wording-change', 'control', 'Give me exactly two bullet points from the note below without changing the wording, and simplify the technical terms:',
    ['Verify continuity on terminal 4.', 'Record the polarity before reconnecting it.'], 'simplification-conflicts-with-exact-wording'],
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
  pool: 'output-role-transfer', manifestDigest: goldDigest, percent: 100,
  sampleSeed: 'output-role-transfer-01', nlu: 'brainvss',
};
