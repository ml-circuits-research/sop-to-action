import assert from 'node:assert/strict';
import test from 'node:test';
import { semanticReferenceCases } from '../eval/stages/semantic-reference-cases.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { executeWireStage } from '../src/core/wire-stages.mjs';
import { compileWireProgram } from '../src/runtime/program.mjs';

test('a saved semantic reference must include its grammatical site', () => {
  const { validator } = compileWireProgram(null, 'syntax_to_plan');
  const fixture = semanticReferenceCases.find(({ id }) => id.endsWith('/resolved-possessor-fills-only-owner'));
  const input = parseSop(fixture.input);
  const check = () => validator.validate(input, { strictUnknownTypes: true });
  assert.deepEqual(check().violations, []);

  const reference = input.find(({ type }) => type === 'sem.reference');
  delete reference.attrs.site;
  assert.deepEqual(check().violations, [
    { kind: 'open-key', id: 'ref', type: 'sem.reference', key: 'site' },
  ]);
});

function stageFixture(name) {
  const fixture = semanticReferenceCases.find(({ id }) => id.endsWith('/' + name));
  const { validator, program: [{ stage, registry, limits, defaults }] } = compileWireProgram(null, fixture.stage);
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  return {
    run(extra = '', edit = (input) => input) {
      return executeWireStage([...parseSop(edit(fixture.input) + '\n' + extra), ...defaults],
        stage, registry, { ...limits, schemas });
    },
    validator,
    input: parseSop(fixture.input),
  };
}

test('a reference candidate requires typed context evidence', () => {
  const { validator, input } = stageFixture('resolved-possessor-fills-only-owner');
  const candidate = input.find(({ type }) => type === 'sem.reference_candidate');
  delete candidate.attrs.evidence;
  assert.equal(validator.validate(input).violations[0].key, 'evidence');
  candidate.attrs.evidence = parseSop('@wire fixture evidence=$span')[0].attrs.evidence;
  assert.equal(validator.validate(input).violations[0].kind, 'domain');
});

test('derived prior mentions link the governed anchor and its earlier occurrence', () => {
  const { run } = stageFixture('earlier-head-is-a-candidate-without-commitment');
  const result = run();
  const candidate = result.outputs.find(({ type }) => type === 'sem.reference_candidate');
  const anchor = result.wires.find(({ id }) => id === attrFirst(candidate, 'evidence'));
  assert.equal(anchor.type, 'sem.antecedent_anchor');
  assert.equal(attrFirst(anchor, 'nominal'), 'z.antecedent');
  assert.equal(attrFirst(anchor, 'governor'), 'prior');
  assert.equal(attrFirst(anchor, 'role'), 'subject');
  assert.equal(attrFirst(candidate, 'antecedent_span'), 'first.head');

  for (const mutate of [
    (text) => text.replace('start=4 end=9', 'start=25 end=30'),
    (text) => text.replace('subject=$z.antecedent', ''),
    (text) => text.replace('source=$z.antecedent', 'source=$property'),
  ]) {
    const rejected = run('', mutate);
    assert.equal(rejected.outputs.some(({ type }) => type === 'sem.reference_candidate'), false);
    assert.equal(attrFirst(rejected.outputs.find(({ type }) => type === 'sem.resolution_state'), 'status'), 'no_candidate');
  }
});

test('unlicensed candidates do not bind or compete with a verified focus', () => {
  const { run } = stageFixture('possessive-role-persists');
  const fabricated = [
    '@seed sem.mention nominal=$property span=$span form=$sem.forms.4 role=possessor token="its"',
    '@bad sem.reference_candidate mention=$seed span=$span evidence=$focus entity="Spain" origin=previous_description',
    '@wrong_origin sem.reference_candidate mention=$seed span=$span evidence=$focus entity="Portugal" origin=prior_mention',
    '@stale_license sem.candidate_license mention=$seed candidate=$bad',
  ].join('\n');
  const result = run(fabricated);
  const candidate = result.outputs.find(({ type }) => type === 'sem.reference_candidate');
  const states = result.outputs.filter(({ type }) => type === 'sem.resolution_state');
  assert.equal(states.length, 1);
  assert.equal(attrFirst(states[0], 'status'), 'bound');
  assert.deepEqual(attrValues(states[0], 'candidate'), [candidate.id]);
  assert.equal(attrFirst(candidate, 'evidence'), 'focus');
});

test('the planner rejects a candidate whose claimed origin, focus turn, or mention span disagrees', () => {
  const { run } = stageFixture('resolved-possessor-fills-only-owner');
  for (const mutate of [
    (text) => text.replace('origin=previous_description', 'origin=prior_mention'),
    (text) => text.replace('turn=3', 'turn=2'),
    (text) => text.replace('span=$span evidence=$focus', 'span=$different evidence=$focus')
      + '\n@different turn.lexical_span turn=$turn source=$question field=head occurrence=1 first=0 last=0 start=0 end=4 text="What"',
  ]) {
    assert.deepEqual(run('', mutate).outputs, []);
  }
});
