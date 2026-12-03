import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { editQuantitySetStrategies } from '../src/strategies/edit-quantity.mjs';

const { validator, program: [{ stage, registry, limits, defaults }] } = compileWireProgram(null, 'syntax_to_semantics', {
  stageStrategies: editQuantitySetStrategies,
});
function fixture(axes, { connector, group = Boolean(connector), reverseGroup = false, gap = ' ', intrusion = '', wrongOwner = false } = {}) {
  const body = 'The northern tram stopped before dawn.';
  const suffix = axes.map(([degree, unit], index) => [
    index === 1 && connector ? connector : '',
    'in', degree, unit,
  ].filter(Boolean).join(gap)).join(gap);
  const header = 'Revise this' + gap + intrusion + suffix;
  const raw = header + ': ' + body;
  const syntax = [
    '@edit syntax.clause form=imperative verb="Revise" complement=$target',
    '@target syntax.nominal head="this"',
    ...axes.flatMap(([degree, unit], index) => [
      `@r${index} syntax.relation from=$${wrongOwner && index === 1 ? 'target' : 'edit'} to=$q${index} marker="in"`,
      `@q${index} syntax.nominal dependent="${degree}" head="${unit}"`,
    ]),
    ...(group ? [`@joint syntax.coordination conjunction="${connector}" conjunct=$r${reverseGroup ? 1 : 0} conjunct=$r${reverseGroup ? 0 : 1}`] : []),
  ].join('\n');
  return [
    ...parseSop('@turn turn.input text=' + JSON.stringify(raw) + '\n'
      + `@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=${header.length} start=${header.length + 2} end=${raw.length} text=${JSON.stringify(body)}\n` + syntax),
    ...lexicalSpans('turn', header, syntax),
  ];
}

function circuit(input) {
  return executeWireStage([...input, ...defaults], stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  }).outputs.filter(wire => wire.type === 'sem.edit_quantity_constraint');
}

const dimensions = wires => wires.map(w => attrFirst(w, 'unit') + ':' + attrFirst(w, 'direction')).sort();
const compatible = [['fewer', 'words'], ['more', 'paragraphs']];

test('successive and explicitly additive quantities have one independent proof per source conjunct', () => {
  for (const axes of [compatible, compatible.toReversed()]) {
    for (const connector of [undefined, 'and']) {
      const input = fixture(axes, { connector, gap: '    \t  \t   ' });
      const output = circuit(input.toReversed());
      assert.deepEqual(dimensions(output), ['paragraph:increase', 'word:decrease']);
      for (const proof of output) {
        assert.equal(attrFirst(proof, 'action'), 'edit');
        assert.equal(attrFirst(proof, 'passage'), 'passage');
        assert.equal(attrFirst(proof, 'coordination'), connector ? 'joint' : undefined);
        assert.equal(Boolean(attrFirst(proof, 'conjunction_span')), Boolean(connector));
        const id = attrFirst(proof, 'quantity');
        assert.equal(attrFirst(input.find(w => w.id === attrFirst(proof, 'degree_span')), 'source'), id);
      }
    }
  }
});

test('same-dimension conflicts leave other dimensions, and independent exact repetitions retain provenance', () => {
  for (const axes of [
    [['fewer', 'words'], ['more', 'paragraphs'], ['more', 'words']],
    [['more', 'words'], ['fewer', 'words'], ['more', 'paragraphs']],
  ]) assert.deepEqual(dimensions(circuit(fixture(axes))), ['paragraph:increase']);
  const repeated = circuit(fixture([['fewer', 'words'], ['fewer', 'words']]));
  assert.deepEqual(dimensions(repeated), ['word:decrease', 'word:decrease']);
  assert.equal(new Set(repeated.map(w => attrFirst(w, 'relation'))).size, 2);
  assert.deepEqual(dimensions(circuit(fixture([['many', 'pages'], ...compatible]))),
    ['paragraph:increase', 'word:decrease']);
});

test('disjunction, missing or foreign authority, reversed coordination and intrusive punctuation do not assert a set', () => {
  for (const options of [
    { connector: 'or' }, { connector: 'and', group: false }, { connector: 'and', reverseGroup: true },
    { intrusion: ',' }, { wrongOwner: true },
  ]) assert.deepEqual(circuit(fixture(compatible, options)), [], JSON.stringify(options));

  const input = fixture(compatible);
  assert.deepEqual(circuit(input.filter(w => w.type !== 'turn.passage')), []);
  assert.deepEqual(circuit(input.map(w => w.id === 'r1'
    ? { ...w, attrs: { ...w.attrs, from: ['$other'] } } : w)
    .concat(parseSop('@other syntax.clause form=imperative verb="Revise"'))), []);
  assert.deepEqual(circuit(input.map(w => w.type === 'turn.lexical_span' && attrFirst(w, 'source') === 'q1'
    ? { ...w, attrs: { ...w.attrs, turn: ['$foreign'] } } : w)
    .concat(parseSop('@foreign turn.input text="more paragraphs"'))), []);
  const degree = input.find(w => w.type === 'turn.lexical_span' && attrFirst(w, 'source') === 'q1'
    && attrFirst(w, 'field') === 'dependent');
  assert.deepEqual(circuit([...input, { ...degree, id: 'duplicate.degree' }]), []);
});
