import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { parseGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { editQuantitySetStrategies, editQuantityConflictStrategies } from '../src/strategies/edit-quantity.mjs';

const set = compileWireProgram(null, 'syntax_to_semantics', { stageStrategies: editQuantitySetStrategies });
const conflict = compileWireProgram(null, 'syntax_to_semantics', { stageStrategies: editQuantityConflictStrategies });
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

function run(input, { validator, program: [{ stage, registry, limits, defaults }] } = set) {
  return executeWireStage([...input, ...defaults], stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  });
}

const circuit = input => run(input).outputs.filter(wire => wire.type === 'sem.edit_quantity_constraint');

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

test('explicit conflicts preserve the witnessed occurrences and leave independent axes active', () => {
  for (const [name, unit, unrelated] of [
    ['words', 'word', 'paragraphs'],
    ['sentences', 'sentence', 'words'],
    ['paragraphs', 'paragraph', 'characters'],
    ['characters', 'character', 'sentences'],
  ]) {
    for (const degrees of [['fewer', 'more'], ['more', 'fewer']]) {
      const original = fixture([[degrees[0], name], ['more', unrelated], [degrees[1], name]]);
      const { outputs, wires } = run(original, conflict);
      const reports = outputs.filter(w => w.type === 'sem.constraint_group_status');
      assert.equal(reports.length, 1);
      const [report] = reports;
      assert.equal(attrFirst(report, 'status'), 'conflict');
      assert.equal(attrFirst(report, 'unit'), unit);
      assert.equal(attrFirst(report, 'owner'), 'edit');
      assert.equal(attrFirst(report, 'source'), 'passage');
      assert.equal(attrFirst(report, 'target'), 'target');
      const evidence = attrValues(report, 'evidence').map(id => wires.find(w => w.id === id));
      assert.deepEqual(evidence.map(w => attrFirst(w, 'direction')).sort(), ['decrease', 'increase']);
      assert.deepEqual(evidence.map(w => attrFirst(w, 'relation')).sort(), ['r0', 'r2']);
      for (const item of evidence) {
        assert.equal(attrFirst(item, 'directive'), attrFirst(report, 'scope'));
        for (const key of ['marker_span', 'degree_span', 'unit_span']) {
          assert.ok(original.some(w => w.id === attrFirst(item, key) && w.type === 'turn.lexical_span'));
        }
      }
      assert.deepEqual(dimensions(outputs.filter(w => w.type === 'sem.edit_quantity_constraint')),
        [unrelated.slice(0, -1) + ':increase']);
      assert.ok(run(original).outputs.every(w => w.type !== 'sem.constraint_group_status'));
    }
  }
  const repeats = fixture([['fewer', 'words'], ['less', 'words']]);
  assert.ok(run(repeats, conflict).outputs.every(w => w.type !== 'sem.constraint_group_status'));
});

test('the conflict rule does not compare observations from distinct owners or an identical original relation', () => {
  const { wires } = run(fixture([['fewer', 'words'], ['more', 'words']]), conflict);
  const candidates = wires.filter(wire => wire.type === 'ground.edit_quantity_candidate');
  const [first, second] = candidates;
  const originalOwner = wires.find(wire => wire.id === attrFirst(first, 'action'));
  const anotherOwner = { ...originalOwner, id: 'another.owner' };
  const source = readFileSync(new URL('../../../knowledge/stages/syntax-to-semantics/edit-quantity-conflict.sop', import.meta.url), 'utf8');
  const rules = parseGraphRules(source);
  const retained = wires.filter(w => !['ground.edit_quantity_candidate', 'sem.constraint_group_status'].includes(w.type));
  function count(altered) {
    const input = [...retained, anotherOwner, first, altered];
    const shape = conflict.validator.validate(input, { strictUnknownTypes: true });
    assert.equal(shape.ok, true, JSON.stringify(shape.violations[0]));
    return runGraphProgram(input, rules).wires.filter(w => w.type === 'sem.constraint_group_status').length;
  }
  assert.equal(count(second), 1);
  assert.equal(count({ ...second, attrs: { ...second.attrs, action: ['$another.owner'] } }), 0);
  assert.equal(count({ ...second, attrs: { ...second.attrs, relation: first.attrs.relation } }), 0);
});
