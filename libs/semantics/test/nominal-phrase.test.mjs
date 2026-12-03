import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { assembleNominalPhrases } from '../src/nominal-phrase.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const { validator, program: [{ stage, registry, defaults, limits }] } =
  compileWireProgram(null, 'syntax_to_semantics');

function phrases(text, syntax, mutateSpans = (spans) => spans, type = 'sem.nominal_phrase') {
  const turn = new Circuit().makeWire('turn.input', 'turn.input', { text }, { text: 'string' });
  const spans = mutateSpans(lexicalSpans(turn.id, text, syntax));
  const result = executeWireStage([...parseSop(syntax), turn, ...spans, ...defaults], stage, registry, {
    ...limits, schemas: new Map([['syntax', validator], ['semantics', validator]]),
  });
  return new Map(result.outputs.filter((wire) => wire.type === type)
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
  assert.equal(attrFirst(outer, 'governor'), 'clause');
  assert.equal(attrFirst(outer, 'role'), 'complement');
  assert.equal(attrFirst(outer, 'policy'), 'nominal.phrase.policy');
  assert.equal(attrFirst(evidence.get('b'), 'governor'), 'z_of');
  assert.equal(attrFirst(evidence.get('b'), 'role'), 'relation_target');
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
  const candidate = phrases(text, ambiguous, undefined, 'sem.tentative_nominal_phrase').get('b');
  assert.equal(attrFirst(candidate, 'governor'), 'z_of');
  assert.equal(attrFirst(candidate, 'role'), 'relation_target');
  assert.equal(attrFirst(candidate, 'text'), 'the receipt for\t January');
  assert.deepEqual(attrValues(candidate, 'relation'), ['a_for']);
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


test('a nominal phrase requires a grammatical owner, role and assembly policy', () => {
  const outer = phrases(text, syntax).get('z');
  const turn = new Circuit().makeWire('turn.input', 'turn.input', { text }, { text: 'string' });
  const context = [turn, ...lexicalSpans(turn.id, text, syntax), ...parseSop(syntax), ...defaults];
  assert.deepEqual(validator.validate([...context, outer]).violations, []);
  for (const key of ['governor', 'role', 'policy']) {
    const incomplete = structuredClone(outer);
    delete incomplete.attrs[key];
    const { violations } = validator.validate([...context, incomplete]);
    assert.deepEqual(violations, [{ kind: 'open-key', id: outer.id, type: outer.type, key }]);
  }
});

test('the inventory must name the unique turn and its first lexical occurrence', () => {
  const circuit = new Circuit();
  const turn = circuit.makeWire('turn.input', 'turn.input', { text }, { text: 'string' });
  const spans = lexicalSpans(turn.id, text, syntax);
  const anchor = spans.find(wire => attrFirst(wire, 'first') === '0');
  const other = spans.find(wire => wire.id !== anchor.id);
  const policy = defaults.find(wire => wire.type === 'sem.nominal_phrase_policy');
  const inputs = [turn, ...spans, ...parseSop(syntax), policy];
  const query = circuit.makeWire('q', 'sem.nominal_phrase_query', {
    turn: turn.id, anchor: anchor.id, input: inputs.map(wire => wire.id), policy: policy.id,
  }, { turn: 'ref', anchor: 'ref', input: 'ref', policy: 'ref' });
  assert.ok(assembleNominalPhrases(inputs, query).add.length);
  for (const key of ['turn', 'anchor']) {
    const incomplete = structuredClone(query);
    delete incomplete.attrs[key];
    assert.ok(validator.validate([incomplete], { referenceWires: inputs }).violations
      .some(problem => problem.kind === 'open-key' && problem.key === key));
    assert.deepEqual(assembleNominalPhrases(inputs, incomplete), {});
  }
  const wrongAnchor = structuredClone(query);
  wrongAnchor.attrs.anchor = ['$' + other.id];
  assert.deepEqual(assembleNominalPhrases(inputs, wrongAnchor), {});
  const otherTurn = circuit.makeWire('other', 'turn.input', { text }, { text: 'string' });
  assert.deepEqual(assembleNominalPhrases([...inputs, otherTurn], query), {});
  const otherPassage = circuit.makeWire('payload', 'turn.passage', {
    turn: otherTurn.id, directive_end: text.length,
  }, { turn: 'ref' });
  assert.deepEqual(assembleNominalPhrases([...inputs, otherPassage], query), {});
});
