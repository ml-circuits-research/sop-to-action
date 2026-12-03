import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { parseGraphRules, runGraphProgram } from '../src/core/graph-rules.mjs';

const spanRule = (selector, before = '') => parseGraphRules('@capture graph.rule '
  + before + ' when=' + JSON.stringify(selector)
  + ' emit="proof.span string.value=?expression start=?expression.start end=?expression.end"');
const selector = 'data.source capture_span.text=' + JSON.stringify('^.*\\[(?<expression>[0-9a-z +]+)\\] tail$');
const rules = spanRule(selector);
const proofs = (source, program = rules) => runGraphProgram(parseSop(source), program).wires.filter(w => w.type === 'proof.span');

test('named span captures keep exact source text and UTF-16 positions', () => {
  const [proof] = proofs('@source data.source text="🧪 [13 plus 29] tail"');
  assert.equal(attrFirst(proof, 'value'), '13 plus 29');
  assert.equal(attrFirst(proof, 'start'), '4');
  assert.equal(attrFirst(proof, 'end'), '14');
  assert.equal(proofs('@source data.source text="🧪 [13 PLUS 29] tail"').map(w => attrFirst(w, 'value'))[0], '13 PLUS 29');
  assert.equal(proofs('@source data.source text="🧪 [13 plus 29] extra"').length, 0);
  const collision = spanRule(selector, 'when="data.bounds value=?expression.start"');
  assert.equal(proofs('@b data.bounds value=3\n@source data.source text="🧪 [13 plus 29] tail"', collision).length, 0);
  assert.equal(proofs('@b data.bounds value=4\n@source data.source text="🧪 [13 plus 29] tail"', collision).length, 1);
});

test('span capture rejects repeated values and computed coordinate frames', () => {
  assert.equal(proofs('@source data.source text="[1] tail" text="[1] tail"').length, 0);
  for (const slot of ['fold.text', 'length.text', 'count.text', 'next.text', 'all.text', 'rest.text']) {
    assert.throws(() => spanRule('data.source capture_span.' + slot + '=' + JSON.stringify('(?<expression>.*)')), /untransformed scalar/u);
  }
  assert.throws(() => spanRule('data.source capture_span.text=?expression'), /Regex is not constant/u);
});

test('collection filtering preserves scalar ambiguity across binding copies', () => {
  const program = parseGraphRules('@test graph.rule when="data.region text=?prefix" '
    + 'collect="data.source starts_with.text=?prefix as=?matching" emit="proof.matches refs.item=?matching"');
  const input = '@region data.region text="A" text="A"\n@source data.source text="ABC"';
  const proof = runGraphProgram(parseSop(input), program).wires.find(w => w.type === 'proof.matches');
  assert.deepEqual(proof.attrs.item ?? [], []);
  const valid = runGraphProgram(parseSop(input.replace(' text="A" text="A"', ' text="A"')), program)
    .wires.find(w => w.type === 'proof.matches');
  assert.deepEqual(valid.attrs.item, ['$source']);
});
