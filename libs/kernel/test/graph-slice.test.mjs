import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGraphRules, runGraphProgram } from '../src/graph-rules.mjs';
import { parseSop } from '../src/sop.mjs';
import { preflightGraphRules } from '../src/graph-rule-preflight.mjs';
import { SchemaValidator } from '../src/schema-validator.mjs';

const sliceSelector = (slot = 'text', tuple = '?start ?end ?text') => 'data.source matches_slice.' + slot + '=' + JSON.stringify(tuple);
const rules = (...conditions) => parseGraphRules('@check graph.rule ' + conditions.map(condition => 'when=' + JSON.stringify(condition)).join(' ') + ' emit="proof.slice"');
const rule = rules('data.region start=?start end=?end text=?text', sliceSelector());
const run = (source, start, end, text, extra = '') => runGraphProgram(parseSop([
  '@source data.source text=' + JSON.stringify(source),
  '@region data.region start=' + start + ' end=' + end + ' text=' + JSON.stringify(text) + extra,
].join('\n')), rule).wires.some(wire => wire.type === 'proof.slice');

test('slice predicates compare exact nonzero source intervals and preserve Unicode boundaries', () => {
  assert.equal(run('pre A.* 🧪 post', 4, 10, 'A.* 🧪'), true);
  assert.equal(run('pre A.* 🧪 post', 4, 7, 'A.*'), true);
  assert.equal(run('pre A.* 🧪 post', 4, 10, 'a.* 🧪'), false);
  assert.equal(run('pre A.* 🧪 post', 4, 9, 'A.* \ud83e'), false);
  assert.equal(run('pre A.* 🧪 post', 9, 10, '\uddea'), false);
  assert.equal(run('pre A.* 🧪 post', 10, 10, ''), true);
  for (const [start, end] of [[-1, 3], [3, 2], [0, 999], [0, '99999999999999999999999999999999'], ['1.5', 3]]) {
    assert.equal(run('abc', start, end, 'abc'), false);
  }
});

test('slice predicates require one source and three already-bound scalar operands', () => {
  assert.equal(run('ABC', 0, 3, 'ABC', ' text="ABC"'), false);
  const lists = rules('data.region start=?start end=?end all.text=?text', sliceSelector());
  const input = parseSop('@a data.region start=0 end=1 text="A"\n@b data.source text="ABC"');
  assert.ok(!runGraphProgram(input, lists).wires.some(w => w.type === 'proof.slice'));
  assert.ok(!runGraphProgram(input.filter(w => w.type !== 'data.region'), rule).wires.some(w => w.type === 'proof.slice'));
  const unbound = rules(sliceSelector());
  assert.ok(!runGraphProgram(input, unbound).wires.some(w => w.type === 'proof.slice'));
  const repeated = [...input, ...parseSop('@c data.source text="ABC" text="ABC"')].filter(w => w.id !== 'b');
  assert.ok(!runGraphProgram(repeated, rule).wires.some(w => w.type === 'proof.slice'));
});

test('slice grammar and preflight reject malformed tuples and list-valued source fields', () => {
  for (const shape of ['?start ?end', '?start ?end literal', '?start ?end ?text extra', '0 1 ?text']) {
    assert.throws(() => rules(sliceSelector('text', shape)), /three bound variables/u);
  }
  const schema = new SchemaValidator([]);
  schema.loadSchemaText('@data.source core.type of=data.source closed=true\n@slot core.slot of=data.source key=text kind=string\n@proof core.type of=proof.slice closed=true');
  const stage = { name: 'slice', inputTypes: new Set(['data.source']), internalTypes: new Set(), outputTypes: new Set(['proof.slice']) };
  for (const slot of ['all.text', 'rest.text', 'missing']) {
    const bad = rules(sliceSelector(slot));
    assert.throws(() => preflightGraphRules(bad, stage, { schemaValidator: schema }), /scalar|absent/u);
  }
});

test('collection slice filters enforce their bound operands before scanning facts', () => {
  const program = parseGraphRules('@collect graph.rule when="data.region start=?start end=?end text=?text" '
    + 'collect=' + JSON.stringify(sliceSelector() + ' as=?matches') + ' emit="proof.slice refs.matches=?matches"');
  const input = parseSop('@region data.region start=1 end=2 text="B"\n@source data.source text="ABC"');
  const proof = runGraphProgram(input, program).wires.find(wire => wire.type === 'proof.slice');
  assert.deepEqual(proof.attrs.matches, ['$source']);
  const unbound = parseGraphRules('@collect graph.rule when="data.region text=?text" '
    + 'collect=' + JSON.stringify(sliceSelector() + ' as=?matches') + ' emit="proof.slice refs.matches=?matches"');
  assert.throws(() => runGraphProgram(input, unbound), /Unbound collection filter \?start/u);
});

test('slice regex matches a whole case-sensitive raw interval with safe scalar endpoints', () => {
  const pattern = value => 'data.source matches_slice_regex.text='
    + JSON.stringify('?start ?end ' + JSON.stringify(value));
  function check(source, start, end, value, shape = 'data.region start=?start end=?end') {
    return runGraphProgram(parseSop('@raw data.source text=' + JSON.stringify(source)
      + '\n@bounds data.region start=' + start + ' end=' + end), rules(shape, pattern(value)))
      .wires.some(wire => wire.type === 'proof.slice');
  }
  assert.equal(check('a  \t  b', 1, 6, '[ \\t]+'), true);
  assert.equal(check('a  \n  b', 1, 6, '[ \\t]+'), false);
  assert.equal(check('a  ;  b', 1, 6, '[ \\t]+'), false);
  assert.equal(check('a  \n', 1, 4, '[ ]+$'), false);
  assert.equal(check('AbC', 1, 2, 'B'), false);
  assert.equal(check('🧪', 0, 1, '.'), false);
  assert.equal(check('zero', 1, 1, '[ \\t]*'), true);
  assert.equal(check('x', 0, 1, '.', 'data.region all.start=?start end=?end'), false);
  const malformed = 'data.source matches_slice_regex.text=' + JSON.stringify('?start ?end ?pattern');
  assert.throws(() => rules(malformed), /constant quoted pattern/u);
  assert.throws(() => rules(pattern('.').replace('.text=', '.fold.text=')), /raw scalar field/u);
});
