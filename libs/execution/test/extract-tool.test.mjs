import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { executeWaves } from '../../kernel/src/wave-executor.mjs';
import { sourceEnvelope } from '../../../src/nlu/source-envelope.mjs';
import { createSynthesizer } from '../../../src/runtime/program.mjs';
import { joinExtract, segmentExtract, selectExtract } from '../src/extract.mjs';

const [installedMethod] = parseSop(readFileSync(new URL('../../../knowledge/preferences/defaults/extract.sop', import.meta.url), 'utf8'));
const registry = new Map([
  ['tool.segment_extract', { execute: segmentExtract }],
  ['tool.select_extract', { execute: selectExtract }],
  ['tool.join_extract', { execute: joinExtract }],
]);
const signature = { writes: new Set([
  'tool.source_sentence', 'tool.select_extract', 'tool.extract_score', 'tool.extract_selection',
  'tool.join_extract', 'tool.extract_result',
  'tool.extract_required_unit',
]), consumes: new Set() };

function run(text, { mode = 'max', limit = 2, method = installedMethod,
  required, requiredCount = required?.length, strictReduction } = {}) {
  const circuit = new Circuit();
  const passage = circuit.makeWire('passage', required ? 'session.artifact' : 'turn.passage',
    { text, required_count: requiredCount }, { text: 'string' });
  const units = (required ?? []).map((span, index) => circuit.makeWire('required.' + index, 'session.required_unit',
    { artifact: passage.id, ...span }, { artifact: 'ref', text: 'string' }));
  const ids = units.map(({ id }) => id);
  const step = circuit.makeWire('step', 'plan.extract_step',
    { mode, limit, passage: passage.id, strict_reduction: strictReduction, required_unit: ids },
    { passage: 'ref', required_unit: 'ref' });
  const segment = circuit.makeWire('segment', 'tool.segment_extract', {
    input: [step.id, passage.id, method.id, ...ids],
  }, { input: 'ref' });
  const outcome = executeWaves([step, passage, method, ...units, segment], registry, {
    maxWaves: 6, maxFirings: 12, scope: 'extraction-fixture', signature,
  });
  assert.equal(outcome.status, 'quiescent');
  assert.deepEqual(outcome.waves.map(({ firings }) => firings.map(({ type }) => type)),
    [['tool.segment_extract'], ['tool.select_extract'], ['tool.join_extract']]);
  return new Circuit(outcome.wires);
}

const keyOne = 'River monitoring tracked nitrate levels each winter.';
const keyTwo = 'River nitrate levels fell.';
const passage = ['📦 Spare staplers fill a cupboard.', keyOne,
  'A courier delivered lamps.', keyTwo, 'A lobby was painted blue.'].join(' ');

test('reserves multiple exact source ranges and projects their UTF-16 offsets onto a shorter excerpt', () => {
  const protectedText = 'request the draft.\n\nPlease share 📎 attachments';
  const moreText = 'Please share 📎 attachments';
  const content = '📦 Spare staplers are stocked. We ' + protectedText + '. Other notes are filed.';
  const required = [protectedText, moreText].map((text) => ({
    text, start: content.indexOf(text), end: content.indexOf(text) + text.length, budget: 'sentence',
  }));
  const circuit = run(content, { mode: 'exact', limit: 2, strictReduction: 'true', required });
  const [result] = circuit.byType('tool.extract_result');
  const value = attrFirst(result, 'value');
  assert.equal(attrFirst(result, 'status'), 'extract_found');
  assert.equal(value, 'We ' + protectedText + '.');
  const preserved = circuit.byType('tool.extract_required_unit');
  assert.equal(preserved.length, required.length);
  assert.equal(attrFirst(result, 'required_count'), String(required.length));
  for (const [index, span] of preserved.entries()) {
    const text = attrFirst(span, 'text');
    const start = Number(attrFirst(span, 'start'));
    const end = Number(attrFirst(span, 'end'));
    assert.equal(attrFirst(span, 'result'), result.id);
    assert.equal(attrFirst(span, 'requirement'), 'required.' + index);
    assert.equal(value.slice(start, end), required[index].text);
    assert.equal(text, required[index].text);
    assert.equal(start, value.indexOf(text));
  }

  const activation = circuit.byType('tool.join_extract')[0];
  const joinInputs = attrValues(activation, 'input').map((id) => circuit.get(id));
  const noBudget = structuredClone(circuit.get('required.0'));
  delete noBudget.attrs.budget;
  for (const inputs of [
    joinInputs.filter(({ id }) => id !== 'required.0'),
    joinInputs.map(wire => wire.id === noBudget.id ? noBudget : wire),
  ]) {
    const [invalid] = joinExtract(inputs, activation).add;
    assert.equal(attrFirst(invalid, 'status'), 'extract_required');
    assert.equal(attrFirst(invalid, 'value'), undefined);
  }
});

test('refuses lost, forged or over-budget required ranges without publishing partial text', () => {
  const required = [keyOne, keyTwo].map((text) => ({
    text, start: passage.indexOf(text), end: passage.indexOf(text) + text.length, budget: 'sentence',
  }));
  for (const options of [
    { limit: 1, required },
    { requiredCount: 2, required: required.slice(0, 1) },
    { requiredCount: 1, required: [] },
    { required: [{ ...required[0], start: required[0].start + 1 }] },
    { required: [{ ...required[0], artifact: 'foreign' }] },
    { required: [{ ...required[0], budget: undefined }] },
    { required: [{ ...required[0], budget: 'unrecognized' }] },
    { required: [{ ...required[0], budget: ['sentence', 'structural'] }] },
  ]) {
    const circuit = run(passage, options);
    const [result] = circuit.byType('tool.extract_result');
    assert.equal(attrFirst(result, 'status'), 'extract_required');
    assert.equal(attrFirst(result, 'value'), undefined);
    assert.deepEqual(circuit.byType('tool.extract_required_unit'), []);
  }
});

test('protects the bound occurrence when identical sentences have different source offsets', () => {
  const repeated = 'The attachment is required.';
  const source = repeated + ' An aside. ' + repeated;
  const start = source.lastIndexOf(repeated);
  const circuit = run(source, { limit: 1, strictReduction: 'true',
    required: [{ text: repeated, start, end: start + repeated.length, budget: 'sentence' }] });
  const [result] = circuit.byType('tool.extract_result');
  assert.equal(attrFirst(result, 'value'), repeated);
  const selection = circuit.get(attrFirst(result, 'selection'));
  const span = circuit.get(attrFirst(selection, 'span'));
  assert.equal(attrFirst(span, 'start'), String(start));
});

test('a required range cannot waive strict reduction when it covers the entire source', () => {
  const text = 'Please share the attachment.';
  const required = [{ text, start: 0, end: text.length, budget: 'sentence' }];
  const circuit = run(text, { limit: 1, strictReduction: 'true', required });
  const [result] = circuit.byType('tool.extract_result');
  assert.equal(attrFirst(result, 'status'), 'extract_not_shorter');
  assert.equal(attrFirst(result, 'value'), undefined);
  assert.deepEqual(circuit.byType('tool.extract_required_unit'), []);
});

test('preserves required structure outside the exact sentence budget even when omitting adjacent prose', () => {
  const header = 'To: Zoë 📬\r\n\r\n';
  const action = 'Please send the attachment.';
  const text = header + 'Here is the background.\n\n' + action + ' Thanks again.';
  const start = text.indexOf(action);
  const required = [
    { budget: 'structural', text: header, start: 0, end: header.length },
    { budget: 'sentence', text: action, start, end: start + action.length },
  ];
  const circuit = run(text, { mode: 'exact', limit: 1, strictReduction: 'true', required });
  const [result] = circuit.byType('tool.extract_result');
  assert.equal(attrFirst(result, 'status'), 'extract_found');
  assert.equal(attrFirst(result, 'value'), header + action);
  const [structure, sentence] = circuit.byType('tool.extract_required_unit');
  assert.equal(attrFirst(structure, 'start'), '0');
  assert.equal(attrFirst(structure, 'end'), String(header.length));
  assert.equal(attrFirst(sentence, 'start'), String(header.length));

  const bounded = run(text, { mode: 'max', limit: 3, strictReduction: 'true', required });
  const [boundedResult] = bounded.byType('tool.extract_result');
  assert.equal(attrFirst(boundedResult, 'status'), 'extract_found');
  assert.equal(attrFirst(boundedResult, 'value'), header + 'Here is the background. ' + action);
});

test('required structural spans cannot alone satisfy an extract step or its final join', () => {
  const header = 'Dear Zoë,\r\n\r\n';
  const required = [{ budget: 'structural', text: header, start: 0, end: header.length }];
  const structureOnly = run(header, { limit: 1, required });
  assert.equal(attrFirst(structureOnly.byType('tool.extract_result')[0], 'status'), 'extract_empty');
  const single = run(header + 'The attachment is enclosed.', { limit: 1, strictReduction: 'true', required });
  const [refusal] = single.byType('tool.extract_result');
  assert.equal(attrFirst(refusal, 'status'), 'extract_not_shorter');
  assert.equal(attrFirst(refusal, 'value'), undefined);
  const bounded = run(header + 'The attachment is enclosed. Thanks for your help.', {
    mode: 'exact', limit: 1, strictReduction: 'true', required,
  });
  const [originalSelection] = bounded.byType('tool.extract_selection');
  const [join] = bounded.byType('tool.join_extract');
  const structuralOnly = structuredClone(originalSelection);
  const [headerId] = attrValues(originalSelection, 'span');
  structuralOnly.attrs.span = ['$' + headerId];
  const inputs = [structuralOnly, bounded.get('passage'), bounded.get('step'), installedMethod,
    bounded.get('required.0'), bounded.get(headerId)];
  const [invalid] = joinExtract(inputs, join).add;
  assert.equal(attrFirst(invalid, 'status'), 'extract_invalid');
  assert.equal(attrFirst(invalid, 'value'), undefined);
});

test('ranks recurring terms over unrelated sentences and assembles exact nonadjacent spans in source order', () => {
  const result = run(passage);
  const [answer] = result.byType('tool.extract_result');
  const selection = result.get(attrFirst(answer, 'selection'));
  const selected = attrValues(selection, 'span').map((id) => result.get(id));
  const scores = attrValues(selection, 'score').map((id) => result.get(id));
  assert.equal(attrFirst(answer, 'status'), 'extract_found');
  assert.equal(attrFirst(answer, 'value'), keyOne + ' ' + keyTwo);
  assert.deepEqual(selected.map((sentence) => attrFirst(sentence, 'text')), [keyOne, keyTwo]);
  assert.equal(scores.length, 5);
  const scoreOf = (sentence) => Number(attrFirst(scores.find((score) =>
    attrFirst(score, 'sentence') === sentence.id), 'score'));
  assert.ok(scoreOf(selected[1]) > scoreOf(selected[0]));
  for (const sentence of result.byType('tool.source_sentence')) {
    const start = Number(attrFirst(sentence, 'start'));
    const end = Number(attrFirst(sentence, 'end'));
    assert.equal(passage.slice(start, end), attrFirst(sentence, 'text'));
    assert.equal(attrFirst(sentence, 'passage'), 'passage');
  }
});

test('duplicate occurrences retain distinct offsets and never spend an additional sentence slot', () => {
  const repeat = 'Dr. Vela measured 2.5 mm.';
  const text = '  ' + repeat + '\n\n' + repeat;
  const result = run(text, { mode: 'exact', limit: 2 });
  const [answer] = result.byType('tool.extract_result');
  assert.equal(attrFirst(answer, 'status'), 'extract_short');
  assert.equal(attrFirst(answer, 'value'), undefined);
  assert.deepEqual(attrValues(result.get(attrFirst(answer, 'selection')), 'span'), []);
  assert.equal(attrFirst(run(text, { mode: 'max', limit: 2 }).byType('tool.extract_result')[0], 'value'), repeat);
  const [first, second] = result.byType('tool.source_sentence');
  assert.equal(attrFirst(first, 'start'), '2');
  assert.equal(attrFirst(second, 'start'), String(text.lastIndexOf(repeat)));
  const [duplicate] = result.byType('tool.extract_score').filter((score) => attrFirst(score, 'duplicate_of'));
  assert.equal(attrFirst(duplicate, 'sentence'), second.id);
  assert.equal(attrFirst(duplicate, 'duplicate_of'), first.id);
});

test('enforces max and exact budgets, configured limits, source bounds, and empty passages', () => {
  for (const mode of ['max', 'exact']) {
    const summary = run(passage, { mode, limit: 1 }).byType('tool.extract_result')[0];
    assert.equal(attrFirst(summary, 'status'), 'extract_found');
    assert.equal(attrFirst(summary, 'value'), keyTwo);
  }
  const bounded = structuredClone(installedMethod);
  bounded.attrs.max_chars = ['80'];
  const invalid = structuredClone(installedMethod);
  invalid.attrs.separator = ['" fabricated separator "'];
  for (const [text, options, status] of [
    [' \n  ', {}, 'extract_empty'],
    [passage, { mode: 'exact', limit: 9 }, 'extract_limit'],
    [passage, { method: bounded }, 'extract_limit'],
    [passage, { method: invalid }, 'extract_invalid'],
  ]) {
    const [answer] = run(text, options).byType('tool.extract_result');
    assert.equal(attrFirst(answer, 'status'), status);
    assert.equal(attrFirst(answer, 'value'), undefined);
  }
});

test('assembly refuses a sentence that disagrees with the source or selected order', () => {
  const result = run(passage);
  const activation = result.byType('tool.join_extract')[0];
  const inputs = attrValues(activation, 'input').map((id) => result.get(id));
  const corrupt = structuredClone(inputs);
  corrupt[3].attrs.text = ['"Fabricated passage."'];
  const disordered = [...inputs.slice(0, 3), inputs[4], inputs[3]];
  const wrongPassage = structuredClone(inputs);
  wrongPassage[0].attrs.passage = ['$another.passage'];
  const lostSentence = structuredClone(inputs);
  lostSentence[0].attrs.mode = ['exact'];
  lostSentence[0].attrs.limit = ['3'];
  for (const unsafe of [corrupt, disordered, wrongPassage, lostSentence]) {
    const [answer] = joinExtract(unsafe, activation).add;
    assert.equal(attrFirst(answer, 'status'), 'extract_invalid');
    assert.equal(attrFirst(answer, 'value'), undefined);
  }
});

test('extraction binds the named source regardless of the order of competing inputs', () => {
  const [supplied, delivered, step, activation] = parseSop(`
@supplied turn.passage text="An unrelated passage."
@delivered session.artifact text="The previous answer."
@step plan.extract_step passage=$delivered mode=max limit=1
@segment tool.segment_extract
`);
  const [span, select] = segmentExtract([supplied, step, installedMethod, delivered], activation).add;
  assert.equal(attrFirst(span, 'passage'), delivered.id);
  assert.equal(attrFirst(span, 'text'), 'The previous answer.');
  const [, selection, join] = selectExtract([supplied, step, installedMethod, delivered, span], select).add;
  assert.equal(attrFirst(selection, 'passage'), delivered.id);
  assert.equal(attrFirst(selection, 'status'), 'extract_found');
  const [result] = joinExtract([supplied, selection, installedMethod, delivered, span], join).add;
  assert.equal(attrFirst(result, 'value'), 'The previous answer.');

  const badSegmentation = segmentExtract([supplied, step, installedMethod], activation).add;
  assert.equal(badSegmentation.length, 1);
  const [badSelect] = badSegmentation;
  assert.equal(badSelect.type, 'tool.select_extract');
  assert.equal(attrFirst(badSelect, 'status'), 'extract_invalid');
  const [badSelection, badJoin] = selectExtract([supplied, step, installedMethod], select).add;
  assert.equal(attrFirst(badSelection, 'passage'), delivered.id);
  assert.equal(attrFirst(badSelection, 'status'), 'extract_invalid');
  for (const [selected, invocation] of [[selection, join], [badSelection, badJoin]]) {
    const [invalid] = joinExtract([supplied, selected, installedMethod], invocation).add;
    assert.equal(attrFirst(invalid, 'status'), 'extract_invalid');
    assert.equal(attrFirst(invalid, 'value'), undefined);
  }
});

test('quotation closers, paragraphs, and physical list lines retain exact original offsets', () => {
  const expected = [
    '“Did it sprout?” asked the botanist.',
    'The team wrote, “The seed sprouted.”',
    'The lab checked its leaves.',
    '- Root inspection',
    '- Water measurement',
  ];
  const text = '  ' + expected[0] + ' ' + expected[1] + ' ' + expected[2]
    + '\n\n' + expected.slice(3).join('\n');
  const circuit = run(text, { mode: 'exact', limit: expected.length });
  assert.equal(attrFirst(circuit.byType('tool.extract_result')[0], 'value'), expected.join(' '));
  assert.deepEqual(circuit.byType('tool.source_sentence').map((sentence) => {
    const start = Number(attrFirst(sentence, 'start'));
    const end = Number(attrFirst(sentence, 'end'));
    assert.equal(start, text.indexOf(attrFirst(sentence, 'text')));
    return text.slice(start, end);
  }), expected);
});

test('installed stages realize selected excerpts and refuse unavailable exact budgets without partial output', async () => {
  for (const [count, body, status] of [[2, passage, 'extract_found'],
    [2, 'One sentence.', 'extract_short'], [9, passage, 'extract_limit']]) {
    const reader = {
      name: 'directive-fixture',
      async parse(text) {
        return {
          sop: '@clause syntax.clause form=imperative verb="Summarize" complement=$object\n'
            + '@object syntax.nominal head="passage" dependent="this"\n'
            + '@count syntax.nominal head="sentences" dependent="' + count + '"\n'
            + '@constraint syntax.relation from=$clause to=$count marker="in"',
          admission: sourceEnvelope(text), status: 'ok', candidateCount: 1,
        };
      },
    };
    const synth = await createSynthesizer({ storage: 'memory', nluReader: reader });
    try {
      const input = 'Summarize this passage in ' + count + ' sentences:\n\n' + body;
      const result = await synth.createSession().turn(input, { captureStages: true });
      assert.equal(result.meta.status, status);
      const { circuit } = result;
      const [reply] = circuit.byType('chat.reply');
      const extraction = circuit.get(attrFirst(reply, 'source'));
      assert.equal(extraction.type, 'tool.extract_result');
      const selection = circuit.get(attrFirst(extraction, 'selection'));
      assert.equal(attrFirst(selection, 'limit'), String(count));
      if (status === 'extract_found') {
        assert.equal(result.reply, keyOne + ' ' + keyTwo);
        const [artifact] = circuit.byType('session.artifact');
        assert.deepEqual(['kind', 'text', 'turn', 'reply_id', 'evidence_id'].map(key => attrFirst(artifact, key)),
          ['summary', result.reply, '1', reply.id, extraction.id]);
      } else {
        assert.equal(attrFirst(extraction, 'value'), undefined);
        assert.deepEqual(attrValues(selection, 'span'), []);
        assert.equal(result.reply.includes(body), false);
        assert.deepEqual(circuit.byType('session.artifact'), []);
      }
    } finally {
      await synth.close();
    }
  }
});
