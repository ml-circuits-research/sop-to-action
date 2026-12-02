import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDebug } from '../demo-chat/debug.mjs';
import { Circuit } from '../src/core/circuit.mjs';

test('compact stage trace follows semantic references and prints shared witnesses once', () => {
  const output = '@goal plan.goal definition=$question';
  const circuit = Circuit.fromSop([
    output, '@question sem.definition_question phrase=$subject verb_span=$verb',
    '@subject sem.nominal_phrase span=$verb policy=$policy',
    '@policy sem.nominal_phrase_policy gap=" " marker="of"',
    '@verb turn.lexical_span text="mean"', '@other turn.lexical_span text="unrelated"',
  ].join('\n'));
  const debug = formatDebug({ text: 'What does it mean?', syntax: '', circuit,
    meta: { reader: 'fixture', nluStatus: 'ok', candidates: 1 },
    stages: [{ name: 'syntax_to_plan', outputCount: 1, output, status: 'quiescent', waves: [] }],
  });
  assert.match(debug, /Semantic evidence referenced by this output/u);
  for (const id of ['question', 'subject', 'verb', 'policy']) {
    assert.equal(debug.split('\n@' + id + ' ').length - 1, 1);
  }
  assert.doesNotMatch(debug, /@other /u);
});
