import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { editQuantityMultiaxisStrategies, editQuantityStrategies } from '../src/strategies/edit-quantity.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';

const narrow = compileWireProgram(null, 'syntax_to_semantics', { stageStrategies: editQuantityStrategies });
const multiaxis = compileWireProgram(null, 'syntax_to_semantics', { stageStrategies: editQuantityMultiaxisStrategies });

function graph({ verb = 'Rewrite', target = 'this', dependent, modal = false, degree = 'fewer', unit = 'words', marker = 'in', owner = 'action', extra = '', body = 'The boat departed at noon.' } = {}) {
  const header = [modal && 'Can you', verb, dependent, target, marker, degree, unit].filter(Boolean).join(' ');
  const text = header + (extra ? ' for students' : '') + ': ' + body;
  const directiveEnd = text.indexOf(':');
  const syntax = [
    `@action syntax.clause form=${modal ? 'interrogative auxiliary="Can" subject=$listener' : 'imperative'} verb="${verb}" complement=$target`,
    modal ? '@listener syntax.nominal head="you"' : '',
    `@target syntax.nominal head="${target}"${dependent ? ` dependent="${dependent}"` : ''}`,
    `@measure syntax.nominal dependent="${degree}" head="${unit}"`,
    `@amount syntax.relation marker="${marker}" from=$${owner} to=$measure`,
    extra,
  ].join('\n');
  const input = parseSop([
    '@turn turn.input text=' + JSON.stringify(text),
    `@body turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=${directiveEnd} start=${directiveEnd + 2} end=${text.length} text=${JSON.stringify(body)}`,
    syntax,
  ].join('\n'));
  return [...input, ...lexicalSpans('turn', text.slice(0, directiveEnd), syntax)];
}

function semantics(input, { validator, program: [{ stage, registry, limits, defaults }] }) {
  return executeWireStage([...input, ...defaults], stage, registry, {
    ...limits, schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
  }).outputs;
}

const quantities = (input, strategy = narrow) => semantics(input, strategy).filter(wire => wire.type === 'sem.edit_quantity_constraint');

test('comparative constraint keeps current source target, governing action and actual lexical operands', () => {
  for (const row of [{}, { verb: 'Polish', dependent: 'this', target: 'paragraph', degree: 'less' }]) {
    const input = graph(row);
    const [proof, ...extra] = quantities(input);
    assert.deepEqual(extra, []);
    assert.ok(proof);
    assert.deepEqual(['turn', 'passage', 'action', 'target', 'quantity', 'relation', 'direction', 'unit'].map(key => attrFirst(proof, key)),
      ['turn', 'body', 'action', 'target', 'measure', 'amount', 'decrease', 'word']);
    for (const [role, owner] of [['target_span', 'target'], ['marker_span', 'amount'], ['degree_span', 'measure'], ['unit_span', 'measure']]) {
      assert.equal(attrFirst(input.find(wire => wire.id === attrFirst(proof, role)), 'source'), owner);
    }
  }
});

test('wrong quantities, unbound source targets, crossing and open directive scope remain unresolved', () => {
  for (const row of [
    { degree: 'more' }, { unit: 'sentences' }, { degree: 'three' },
    { target: 'story', dependent: 'someone' }, { target: 'second', dependent: 'the' },
    { owner: 'target' }, { marker: 'with' },
    { extra: '@audience syntax.nominal head="students"\n@scope syntax.relation from=$action to=$audience marker="for"' },
  ]) assert.deepEqual(quantities(graph(row)), [], JSON.stringify(row));
  const input = graph();
  assert.deepEqual(quantities(input.filter(w => w.type !== 'turn.passage')), []);
  const degree = input.find(w => w.type === 'turn.lexical_span'
    && attrFirst(w, 'source') === 'measure' && attrFirst(w, 'field') === 'dependent');
  assert.deepEqual(quantities([...input, { ...degree, id: 'duplicate.degree' }]), []);
  assert.deepEqual(quantities(input.map(w => w.id === 'body'
    ? { ...w, attrs: { ...w.attrs, text: ['"Wrong passage"'] } } : w)), []);
  assert.deepEqual(quantities(input.map(w => w.id === 'turn'
    ? { ...w, attrs: { ...w.attrs, text: [JSON.stringify(attrFirst(w, 'text').replace('in fewer', 'in no fewer'))] } } : w)), []);
});

test('the same semantic rule reads both directions across four dimensions from the multiaxis catalog', () => {
  assert.deepEqual(narrow.program[0].stage.ruleWorlds, multiaxis.program[0].stage.ruleWorlds);
  for (const [degree, unit, direction, dimension, target] of [
    ['more', 'words', 'increase', 'word', {}],
    ['fewer', 'sentences', 'decrease', 'sentence', { verb: 'revise', modal: true }],
    ['more', 'sentences', 'increase', 'sentence', { target: 'message', dependent: 'this' }],
    ['fewer', 'paragraphs', 'decrease', 'paragraph', { target: 'report', dependent: 'the' }],
    ['more', 'paragraphs', 'increase', 'paragraph', { verb: 'polish', modal: true, target: 'letter', dependent: 'this' }],
    ['less', 'characters', 'decrease', 'character', { target: 'note', dependent: 'this' }],
    ['more', 'characters', 'increase', 'character', { verb: 'Edit' }],
  ]) {
    const input = graph({ ...target, degree, unit });
    assert.deepEqual(quantities(input), []);
    const [constraint, ...remaining] = quantities(input, multiaxis);
    assert.deepEqual(remaining, []);
    assert.ok(constraint, `${degree} ${unit}`);
    assert.equal(attrFirst(constraint, 'direction'), direction);
    assert.equal(attrFirst(constraint, 'unit'), dimension);
    assert.equal(attrFirst(constraint, 'passage'), 'body');
    assert.equal(attrFirst(constraint, 'target'), 'target');
    assert.equal(attrFirst(constraint, 'relation'), 'amount');
    assert.equal(attrFirst(input.find(w => w.id === attrFirst(constraint, 'degree_span')), 'text'), degree);
    assert.equal(attrFirst(input.find(w => w.id === attrFirst(constraint, 'unit_span')), 'text'), unit);
  }
  assert.deepEqual(quantities(graph()).map(w => w.attrs), quantities(graph(), multiaxis).map(w => w.attrs));
});

test('additional policies still require a licensed scope and an exact quantity', () => {
  const rows = [
    { degree: 'three', unit: 'sentences' },
    { degree: 'more', unit: 'pages' },
    { degree: 'many', unit: 'characters' },
    { degree: 'less', unit: 'paragraphs' },
    { degree: 'more', unit: 'paragraphs', owner: 'target' },
    { degree: 'more', unit: 'sentences', target: 'story', dependent: 'her' },
    { degree: 'fewer', unit: 'sentences', marker: 'with' },
    { degree: 'more', unit: 'characters', extra: '@audience syntax.nominal head="students"\n@scope syntax.relation from=$action to=$audience marker="for"' },
  ];
  for (const row of rows) assert.deepEqual(quantities(graph(row), multiaxis), [], JSON.stringify(row));
  const selected = graph({ degree: 'more', unit: 'sentences' });
  assert.deepEqual(quantities(selected.filter(w => w.type !== 'turn.passage'), multiaxis), []);
});
