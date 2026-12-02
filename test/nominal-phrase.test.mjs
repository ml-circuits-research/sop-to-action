import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { executeWireStage } from '../src/core/wire-stages.mjs';
import { lexicalSpans } from '../src/nlu/lexical-spans.mjs';
import { compileWireProgram } from '../src/runtime/program.mjs';

const { validator, program: [{ stage, registry, defaults, limits }] } =
  compileWireProgram(null, 'syntax_to_semantics');

function phrases(text, syntax, mutateSpans = (spans) => spans) {
  const turn = new Circuit().makeWire('turn.input', 'turn.input', { text }, { text: 'string' });
  const spans = mutateSpans(lexicalSpans(turn.id, text, syntax));
  const result = executeWireStage([...parseSop(syntax), turn, ...spans, ...defaults], stage, registry, {
    ...limits, schemas: new Map([['syntax', validator], ['semantics', validator]]),
  });
  return new Map(result.outputs.filter(({ type }) => type === 'sem.nominal_phrase')
    .map(wire => [attrFirst(wire, 'root'), wire]));
}

const root = '@clause syntax.clause form=imperative verb="Describe" complement=$z';
const nominal = '@z syntax.nominal dependent="a" dependent="𐐀lder-Blue" head="copy"';
const of = '@z_of syntax.relation from=$z to=$b marker="of"';
const detail = '@b syntax.nominal dependent="the" head="receipt"';
const forMonth = '@a_for syntax.relation from=$b to=$a marker="for"';
const month = '@a syntax.nominal head="January"';
const text = 'Describe a 𐐀lder-Blue  copy of the receipt for\t January.';
const syntax = [root, month, forMonth, detail, of, nominal].join('\n');

test('nominal phrase retains exact UTF16 surface text and source-ordered nested evidence', () => {
  const evidence = phrases(text, syntax);
  const outer = evidence.get('z');
  assert.equal(attrFirst(outer, 'text'), 'a 𐐀lder-Blue  copy of the receipt for\t January');
  assert.equal(Number(attrFirst(outer, 'start')), text.indexOf('a 𐐀'));
  assert.equal(Number(attrFirst(outer, 'end')), text.indexOf('.'));
  assert.deepEqual(attrValues(outer, 'nominal'), ['z', 'b', 'a']);
  assert.deepEqual(attrValues(outer, 'relation'), ['z_of', 'a_for']);
  const inventory = new Map(lexicalSpans('turn.input', text, syntax).map(wire => [wire.id, wire]));
  assert.deepEqual(attrValues(outer, 'span').map(span => attrFirst(inventory.get(span), 'text')),
    ['a', '𐐀lder-Blue', 'copy', 'of', 'the', 'receipt', 'for', 'January']);
  assert.equal(attrFirst(evidence.get('b'), 'text'), 'the receipt for\t January');
});

test('predicate attachments remain outside nominal phrases and ambiguous owners supply no constituent', () => {
  const clauseAttachment = syntax.replace('from=$z to=$b', 'from=$clause to=$b');
  const evidence = phrases(text, clauseAttachment);
  assert.equal(attrFirst(evidence.get('z'), 'text'), 'a 𐐀lder-Blue  copy');
  assert.deepEqual(attrValues(evidence.get('z'), 'relation'), []);
  const ambiguous = clauseAttachment.replace('marker="of"', 'marker="of" attachment=ambiguous');
  assert.equal(phrases(text, ambiguous).has('b'), false);
});

test('incomplete, discontiguous, competing and coordinated graphs supply no containing constituent', () => {
  assert.equal(phrases(text, syntax, spans => spans.filter(wire => attrFirst(wire, 'source') !== 'a')).has('z'), false);
  assert.equal(phrases(text.replace('copy of', 'copy, of'), syntax).has('z'), false);
  assert.equal(phrases(text.replace('copy of', 'copy - of'), syntax).has('z'), false);
  const competing = syntax.replace('complement=$z', 'complement=$z complement=$a');
  assert.equal(phrases(text, competing).has('z'), false);
  const coordinated = syntax.replace('complement=$z', 'complement=$group')
    + '\n@group syntax.coordination conjunct=$z conjunct=$b conjunction="and"';
  assert.equal(phrases(text.replace('copy of', 'copy and of'), coordinated).has('z'), false);
});
