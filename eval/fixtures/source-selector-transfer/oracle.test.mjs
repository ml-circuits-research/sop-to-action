import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { parseSop } from '../../../src/core/sop.mjs';
import { exactPassage } from './oracle.mjs';

test('identical wording inside the directive cannot substitute for the selected tail', () => {
  const source = 'The east gate closes at 18:30.';
  const prompt = 'Summarize the sentence below, not the example “' + source + '”:\n' + source;
  const row = { source, turns: [prompt] };
  const first = prompt.indexOf(source);
  const last = prompt.lastIndexOf(source);
  const input = '@turn turn.input text=' + JSON.stringify(prompt);
  const span = (id, start) => '@' + id + ' turn.passage turn=$turn start=' + start
    + ' end=' + (start + source.length) + ' text=' + JSON.stringify(source);
  const check = (...spans) => exactPassage(row, new Circuit(parseSop([input, ...spans].join('\n'))));
  assert.equal(check(span('earlier', first)), undefined);
  assert.equal(check(span('earlier', first), span('selected', last))?.id, 'selected');
});
