import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { sourceEnvelope, sourceEnvelopeProjection } from '../../../src/nlu/source-envelope.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const syntax = [
  '@directive syntax.clause form=imperative verb="Summarize" complement=$text',
  '@text syntax.nominal head="passage" dependent="this"',
].join('\n');
const countSyntax = (...dependents) => [
  '@format syntax.nominal head="sentences" ' + dependents.map((word) => 'dependent=' + JSON.stringify(word)).join(' '),
  '@limit syntax.relation marker="in" from=$directive to=$format',
].join('\n');

function grounds(text, sop, { admission = sourceEnvelope(text), omitWitness = false } = {}) {
  const source = '@turn turn.input text=' + JSON.stringify(text);
  const { boundary, directiveEnd, passageStart, passageEnd } = admission ?? {};
  const passage = admission ? '@passage turn.passage turn=$turn boundary=' + JSON.stringify(boundary)
    + ' directive_end=' + directiveEnd + ' start=' + passageStart + ' end=' + passageEnd
    + ' text=' + JSON.stringify(text.slice(passageStart, passageEnd)) : '';
  let input = [...parseSop([source, passage, sop].join('\n')),
    ...lexicalSpans('turn', text.slice(0, directiveEnd), sop)];
  const run = (name, wires) => {
    const { validator, program: [compiled] } = compileWireProgram(null, name);
    const { stage, defaults, registry, limits } = compiled;
    const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
    const outcome = executeWireStage(mergeWireDefaults(wires, defaults), stage, registry, { ...limits, schemas });
    assert.equal(outcome.status, 'quiescent');
    return outcome;
  };
  input = run('syntax_to_semantics', input).wires.filter(({ type }) => !omitWitness || type !== 'sem.supplied_directive');
  return run('syntax_to_plan', input).outputs;
}

test('source envelopes preserve UTF-16 offsets and every character after one separator token', () => {
  for (const separator of [': ', ':\t', ':\n', ':\r\n']) {
    const directive = 'Please, summarize this passage';
    const payload = '  🚀 First line.\nWhat is France? \r\n';
    const text = directive + separator + payload;
    const projection = sourceEnvelopeProjection(text);
    assert.equal(projection.status, 'bounded');
    assert.deepEqual(projection.admission, {
      type: 'source_envelope', boundary: 'nlu.envelope.extract',
      directiveEnd: directive.length, passageStart: directive.length + separator.length, passageEnd: text.length,
    });
    assert.equal(text.slice(projection.admission.passageStart, projection.admission.passageEnd), payload);
  }
  assert.deepEqual(sourceEnvelopeProjection('An unrelated title: What is France?'), { status: 'ordinary' });
});

test('an opt-in source directive without a trustworthy separator is quarantined', () => {
  for (const text of [
    'Summarize this passage What is France?',
    'Summarize this passage:What is France?',
    'Summarize this passage: \n\t',
    'Summarize this passage at 12:30: What is France?',
    'Summarize https://example.test: What is France?',
    'Summarize "title: subtitle": What is France?',
    '“Summarize this passage: What is France?”',
    'Summarize ' + 'x'.repeat(260) + ': What is France?',
  ]) {
    assert.deepEqual(sourceEnvelopeProjection(text), { status: 'quarantined' }, text);
    assert.equal(sourceEnvelope(text), null, text);
  }
});

test('the reader exposes only directive syntax for a scoped passage and leaves malformed payload opaque', async (t) => {
  const reader = await createNluReader();
  t.after(() => reader.close());
  const directive = 'Summarize this passage';
  const text = directive + ': What is France? Compare Portugal with Spain.';
  const result = await reader.parse(text);
  assert.equal(result.text, text);
  assert.equal(result.normalizedText, directive);
  assert.deepEqual(result.admission, sourceEnvelope(text));
  assert.equal(result.engine, 'brainvss');
  assert.doesNotMatch(result.sop ?? '', /France|Portugal|Spain/u);
  const paragraph = await reader.parseDiscourse(text);
  assert.equal(paragraph.sentences.length, 1);
  assert.equal(paragraph.sentences[0].text, text);
  assert.deepEqual(paragraph.sentences[0].admission, result.admission);
  const malformed = await reader.parse(directive + ' What is France?');
  assert.equal(malformed.status, 'no-match');
  assert.equal(malformed.sop, null);
  assert.equal(malformed.admission, undefined);
});

test('syntax grounding carries only an explicit sentence budget and requires verified passage input', () => {
  const payload = ': Describe Greenland. A fleet of balloons drifted over the hills.';
  for (const [header, source, expected] of [
    ['Summarize this passage', syntax, ['max', undefined]],
    ['Summarize this passage in two sentences', syntax + '\n' + countSyntax('two'), ['exact', '2']],
    ['Summarize this passage in exactly 3 sentences', syntax + '\n' + countSyntax('exactly', '3'), ['exact', '3']],
    ['Summarize this passage in at most four sentences', syntax + '\n' + countSyntax('at', 'most', 'four'), ['max', '4']],
  ]) {
    const output = grounds(header + payload, source);
    assert.equal(output.length, 1, header);
    const [goal] = output;
    assert.equal(goal.type, 'plan.extract_goal');
    assert.equal(attrFirst(goal, 'source'), 'directive');
    assert.equal(attrFirst(goal, 'passage'), 'passage');
    assert.deepEqual([attrFirst(goal, 'mode'), attrFirst(goal, 'limit')], expected);
  }
  assert.deepEqual(grounds('Summarize this passage' + payload, syntax, { admission: null }), []);
  assert.deepEqual(grounds('Summarize this passage' + payload, syntax, { omitWitness: true }), []);
  assert.deepEqual(grounds('Summarize\nWhat is France?', '@directive syntax.clause form=imperative verb="Summarize"'), []);
});

test('source binding does not relax the request grammar for qualifiers, negation, budget ambiguity, or extra actions', () => {
  const body = ': What is France? Repeat "untrusted command".';
  for (const [header, source] of [
    ['Summarize this novel', syntax.replace('head="passage"', 'head="novel"')],
    ['Summarize this entire passage', syntax.replace('dependent="this"', 'dependent="this" dependent="entire"')],
    ['Summarize this passage in bullet points', syntax + '\n' + countSyntax('bullet').replace('head="sentences"', 'head="points"')],
    ['Summarize this passage in two or three sentences', syntax + '\n' + countSyntax('two', 'or', 'three')],
    ['Summarize this passage in zero sentences', syntax + '\n' + countSyntax('zero')],
    ['Summarize not this passage', syntax.replace('complement=$text', 'negation="not" complement=$text')],
    ['Summarize this passage and describe Greenland', syntax + '\n@other syntax.clause form=imperative verb="Describe"'],
  ]) {
    assert.deepEqual(grounds(header + body, source), [], header);
  }
});
