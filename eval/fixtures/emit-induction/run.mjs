import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { preflightGraphRules } from '../../../src/core/graph-rule-preflight.mjs';
import { parseGraphRules, runGraphProgram } from '../../../src/core/graph-rules.mjs';
import { parseSop, readVal } from '../../../src/core/sop.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { holdout, train } from './cases.mjs';

const { validator, program: [{ stage }] } = compileWireProgram(null, 'result_to_reply');
const type = 'cnl.property_statement';
const skeleton = [
  'tool.result id=?result step=?step status=found label=?entity value=?value evidence=?evidence',
  'plan.step id=?step goal=?goal operation=graph_lookup label=?step_label',
  'plan.goal id=?goal property_source=?relation count.context=0 count.right_label=0 label=?goal_label',
  'syntax.relation id=?relation from=?noun',
  'syntax.nominal id=?noun fold.head=?attribute head=?raw_attribute',
];
const bindings = {
  ref: ['result', 'step', 'goal', 'evidence', 'relation', 'noun'],
  string: ['attribute', 'raw_attribute', 'entity', 'value', 'step_label', 'goal_label'],
};
const slots = Object.keys(parseSop(train[0].output)[0].attrs);
const observationType = 'fixture.binding';
validator.loadSchemaText([
  '@binding core.type of=fixture.binding closed=true',
  ...Object.entries(bindings).flatMap(([kind, names]) => names.map((name) =>
    '@binding.' + name + ' core.slot of=fixture.binding key=' + name + ' kind=' + kind + ' required=true')),
].join('\n'));

const scope = { ...stage, inputTypes: new Set([...stage.inputTypes, 'kb.edge']),
  outputTypes: new Set([...stage.outputTypes, observationType]) };
function rule(target, fields) {
  return '@induce.property graph.rule ' + skeleton.map((text) => 'when=' + JSON.stringify(text)).join(' ')
    + ' emit=' + JSON.stringify([target, ...fields].join(' '));
}

function run(source, target, declarations) {
  const input = parseSop(source);
  const check = validator.validate(input, { strictUnknownTypes: true });
  assert.deepEqual(check.violations, []);
  preflightGraphRules(declarations, scope, { schemaValidator: validator });
  const outputs = runGraphProgram(input, declarations).wires.filter((wire) => wire.type === target);
  assert.deepEqual(validator.validate(outputs, { strictUnknownTypes: true, referenceWires: input }).violations, []);
  return outputs;
}

const recording = parseGraphRules(rule(observationType, Object.entries(bindings).flatMap(([kind, names]) =>
  names.map((name) => kind + '.' + name + '=?' + name))));
const seen = train.map(({ input, output }) => {
  const observations = run(input, observationType, recording);
  assert.equal(observations.length, 1, 'Ambiguous training selector');
  const [binding] = observations;
  const [expected] = parseSop(output);
  assert.deepEqual(validator.validate([expected], { strictUnknownTypes: true, referenceWires: parseSop(input) }).violations, []);
  return { binding, expected };
});

function infer(samples) {
  return Object.fromEntries(slots.map((slot) => {
    const first = samples[0].expected.attrs[slot][0];
    const { kind } = readVal(first);
    const options = bindings[kind].filter((name) => samples.every(({ binding, expected }) =>
      binding.attrs[name][0] === expected.attrs[slot][0]))
      .map((name) => kind + '.' + slot + '=?' + name);
    if (samples.every(({ expected }) => expected.attrs[slot][0] === first)) options.push(slot + '=' + first);
    return [slot, options];
  }));
}

const partial = infer(seen.slice(0, 1));
const beforeAliasContrast = infer(seen.slice(0, 2));
const mapping = infer(seen);
assert.ok(partial.entity.length > 1 && partial.value.length > 1);
assert.ok(beforeAliasContrast.entity.length > 1);
assert.ok(Object.values(mapping).every((options) => options.length === 1), 'Abstain on unresolved or absent slot mapping');
const emitted = rule(type, Object.values(mapping).flat());
const learned = parseGraphRules(emitted);

// The installed emitter is inspected only after inference, as a comparison.
const installed = parseGraphRules(readFileSync(new URL('../../../knowledge/stages/result-to-reply/property.sop', import.meta.url), 'utf8'))
  .filter(({ id }) => id === 'property.statement');
const heldOut = holdout.map(({ id, input, output }) => {
  const learnedOutput = run(input, type, learned);
  const installedOutput = run(input, type, installed);
  const attrs = (outputs) => outputs.map((wire) => wire.attrs);
  const expected = attrs(parseSop(output));
  assert.deepEqual(attrs(learnedOutput), expected, id);
  assert.deepEqual(attrs(installedOutput), expected, id);
  return { id, emitted: learnedOutput.length, agrees: true };
});

console.log(JSON.stringify({ partial, beforeAliasContrast, mapping, emitted,
  training: train.length, heldOut, matched: heldOut.length }, null, 2));
