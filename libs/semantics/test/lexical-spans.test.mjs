import assert from 'node:assert/strict';
import test from 'node:test';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';

const question = [
  '@q syntax.clause form=imperative verb="put" complement=$right',
  '@right syntax.nominal dependent="the" head="box"',
  '@rel syntax.relation from=$q to=$left marker="on"',
  '@left syntax.nominal dependent="the" head="box"',
].join('\n');

test('validated source occurrences retain original offsets and do not depend on identifier order', () => {
  const text = 'put the box on the box.';
  const spans = lexicalSpans('turn.input', text, question);
  assert.equal(spans.length, 6);
  const heads = spans.filter(wire => attrFirst(wire, 'field') === 'head');
  assert.deepEqual(heads.map(wire => [attrFirst(wire, 'source'), Number(attrFirst(wire, 'start'))]), [['right', 8], ['left', 19]]);
  for (const wire of spans) assert.equal(attrFirst(wire, 'text'), text.slice(Number(attrFirst(wire, 'start')), Number(attrFirst(wire, 'end'))));
});

test('unmatched words and empty proposals carry no inferred positions', () => {
  assert.deepEqual(lexicalSpans('turn.input', 'put the box beside the box.', question), []);
  assert.deepEqual(lexicalSpans('turn.input', '', ''), []);
});
