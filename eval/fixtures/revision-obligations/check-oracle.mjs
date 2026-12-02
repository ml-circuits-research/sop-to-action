import assert from 'node:assert/strict';
import { panel } from './panel.mjs';
import { visibleDocument } from './oracle.mjs';

const spec = id => panel.find(row => row.id === id);
const check = (id, reply, expected) => {
  const actual = visibleDocument(spec(id), reply);
  for (const [field, value] of Object.entries(expected)) assert.equal(actual[field], value, id + ' ' + field);
};

check('formal-then-bounded', 'Thank you for considering my request.',
  { requestAct: false, fullObject: false, recipient: false, closing: true, formal: false });
check('formal-then-bounded', 'I am writing to request a badge for the evening session.',
  { requestAct: true, fullObject: true, recipient: false, closing: false, formal: true, bodySentences: 1 });
check('formal-then-bounded', 'To: Tamsin\n\nI am writing to request a badge for the evening session.',
  { requestAct: true, fullObject: true, recipient: true, closing: false, formal: true, bodySentences: 1 });
check('qualified-note-closing', 'To: Keira', { recipient: true, requestAct: false, bodySentences: 0 });
check('qualified-note-closing', 'To: Keira\n\nPlease send the receipt.',
  { rootObject: true, fullObject: false, recipient: true });
check('supplied-object-mention-decoy',
  'To: Noor\n\nThe replacement battery for the studio recorder was discussed yesterday.',
  { objectMention: true, fullObject: false, requestAct: false });
check('supplied-object-mention-decoy',
  'To: Noor\n\nPlease send the manual. The replacement battery for the studio recorder was discussed yesterday.',
  { objectMention: true, fullObject: false, requestAct: true });
check('supplied-deadline-same-sentence',
  'To: Jules\n\nPlease send the final menu for the awards dinner. The office closes by Thursday.',
  { fullObject: true, qualifier: false });
check('supplied-deadline-same-sentence',
  'To: Jules\n\nPlease send the final menu for the awards dinner by Thursday.',
  { fullObject: true, qualifier: true, bodySentences: 1 });
check('supplied-separate-condition', 'Dear Morgan,\n\nDo this only if the booking is confirmed.',
  { recipient: true, fullObject: false, qualifier: false });
check('supplied-separate-condition',
  'Dear Morgan,\n\nPlease send the deposit receipt for the June booking only if the booking is confirmed.',
  { recipient: true, fullObject: true, qualifier: true, bodySentences: 1 });
check('supplied-separate-condition',
  'Dear Morgan,\n\nPlease send the deposit receipt for the June booking. Do this only if the booking is confirmed.',
  { recipient: true, fullObject: true, qualifier: true, bodySentences: 2 });
