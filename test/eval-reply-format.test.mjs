import test from 'node:test';
import assert from 'node:assert/strict';
import { checkReplyFormat } from '../eval/diagnostics/reply-format.mjs';

test('whole-reply shape is independent of content correctness', () => {
  const user = 'Can penguins fly? Answer with one word: yes or no.';
  assert.deepEqual(checkReplyFormat(user, 'Yes.'), { format: 'oneWord', ok: true });
  assert.deepEqual(checkReplyFormat(user, 'No, they swim.'), { format: 'oneWord', ok: false });
  const number = 'How far? Just the number, please.';
  for (const text of ['−2.5', '1,024', '4.']) assert.equal(checkReplyFormat(number, text).ok, true);
  for (const text of ['2 days', '1,0', '']) assert.equal(checkReplyFormat(number, text).ok, false);
  assert.equal(checkReplyFormat('Quote the phrase “answer with one word”.', 'quoted'), null);
  assert.equal(checkReplyFormat('One word each from now on.', 'Understood.'), null);
});
