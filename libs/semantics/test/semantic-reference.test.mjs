import assert from 'node:assert/strict';
import test from 'node:test';
import { loadLegacyStageCase } from '../../evaluation/legacy-fixture.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

test('a saved semantic reference must include its grammatical site', () => {
  const { validator } = compileWireProgram(null, 'syntax_to_plan');
  const fixture = loadLegacyStageCase('syntax_to_plan/semantic-reference/resolved-possessor-fills-only-owner');
  const input = parseSop(fixture.input);
  const check = () => validator.validate(input, { strictUnknownTypes: true });
  assert.deepEqual(check().violations, []);

  const reference = input.find(({ type }) => type === 'sem.reference');
  delete reference.attrs.site;
  assert.deepEqual(check().violations, [
    { kind: 'open-key', id: 'ref', type: 'sem.reference', key: 'site' },
  ]);
});

function stageFixture(stageName, name) {
  const fixture = loadLegacyStageCase(stageName + '/semantic-reference/' + name);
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
  const { validator, input } = stageFixture('syntax_to_plan', 'resolved-possessor-fills-only-owner');
  const candidate = input.find(({ type }) => type === 'sem.reference_candidate');
  delete candidate.attrs.evidence;
  assert.equal(validator.validate(input).violations[0].key, 'evidence');
  candidate.attrs.evidence = parseSop('@wire fixture evidence=$span')[0].attrs.evidence;
  assert.equal(validator.validate(input).violations[0].kind, 'domain');
});

test('derived prior mentions link the governed anchor and its earlier occurrence', () => {
  const { run } = stageFixture('syntax_to_semantics', 'earlier-head-is-a-candidate-without-commitment');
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
  const { run } = stageFixture('syntax_to_semantics', 'possessive-role-persists');
  const fabricated = [
    '@seed sem.mention turn=$turn nominal=$property span=$span form=$sem.forms.4 role=possessor token="its"',
    '@bad sem.reference_candidate turn=$turn mention=$seed span=$span evidence=$focus entity="Spain" origin=previous_description',
    '@wrong_origin sem.reference_candidate turn=$turn mention=$seed span=$span evidence=$focus entity="Portugal" origin=prior_mention',
    '@stale_license sem.candidate_license turn=$turn mention=$seed candidate=$bad',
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
  const { run } = stageFixture('syntax_to_plan', 'resolved-possessor-fills-only-owner');
  for (const mutate of [
    (text) => text.replace('origin=previous_description', 'origin=prior_mention'),
    (text) => text.replace('turn=3', 'turn=2'),
    (text) => text.replace('span=$span evidence=$focus', 'span=$different evidence=$focus')
      + '\n@different turn.lexical_span turn=$turn source=$question field=head occurrence=1 first=0 last=0 start=0 end=4 text="What"',
  ]) {
    assert.deepEqual(run('', mutate).outputs, []);
  }
});

test('a nonadjacent focus is usable only with its own current history view', () => {
  const { run } = stageFixture('syntax_to_plan', 'resolved-possessor-fills-only-owner');
  const delay = text => text.replace('number=4', 'number=6');
  const view = '@view session.history_view source_turn=3 current_turn=6 input=$focus';

  const accepted = run(view, delay);
  assert.deepEqual(accepted.outputs.map(wire => [wire.type, attrFirst(wire, 'label'), attrFirst(wire, 'context')]),
    [['plan.goal', 'Portugal', 'focus']]);
  const proof = accepted.wires.find(wire => wire.type === 'ground.session_member_available');
  assert.deepEqual(['view', 'member', 'source_turn', 'current_turn'].map(key => attrFirst(proof, key)),
    ['view', 'focus', '3', '6']);

  for (const misplaced of [
    '',
    view.replace('source_turn=3', 'source_turn=2'),
    view.replace('current_turn=6', 'current_turn=5'),
    view.replace('input=$focus', 'input=$other') + '\n@other session.focus turn=3 kind=property relation=capital entity="Portugal"',
    view + '\n' + view.replace('@view ', '@duplicate '),
    view + '\n@boundary session.history_boundary turn=3 source_id="topic"',
  ]) assert.deepEqual(run(misplaced, delay).outputs, [], misplaced);
  assert.deepEqual(run(view.replace('source_turn=3', 'source_turn=7'),
    text => delay(text).replace('turn=3', 'turn=7')).outputs, []);
  assert.deepEqual(run('@boundary session.history_boundary turn=3 source_id="topic"').outputs, []);
});

test('semantic resolution exposes the turn, lexical occurrence, and context it used', () => {
  const { run, validator } = stageFixture('syntax_to_semantics', 'possessive-role-persists');
  const { wires } = run();
  const mention = wires.find(wire => wire.type === 'sem.mention');
  const reference = wires.find(wire => wire.type === 'sem.reference');
  const state = wires.find(wire => wire.type === 'sem.resolution_state');
  const basis = wires.find(wire => wire.id === attrFirst(state, 'basis'));
  assert.equal(attrFirst(reference, 'context'), 'turn.context');
  assert.equal(attrFirst(state, 'reference'), reference.id);
  assert.equal(attrFirst(basis, 'mention'), mention.id);
  assert.equal(attrFirst(basis, 'span'), attrFirst(mention, 'span'));
  for (const [type, fields] of [
    ['sem.mention', ['turn']],
    ['sem.reference_site', ['turn']],
    ['sem.reference_candidate', ['turn']],
    ['sem.candidate_license', ['turn']],
    ['sem.candidate_set', ['turn', 'span']],
    ['sem.resolution_state', ['turn']],
    ['sem.reference', ['turn', 'context']],
  ]) {
    const wire = wires.find(item => item.type === type);
    assert.equal(attrFirst(wire, 'turn'), 'turn');
    for (const key of fields) {
      const broken = structuredClone(wire);
      delete broken.attrs[key];
      assert.ok(validator.validate([broken], { referenceWires: wires }).violations
        .some(violation => violation.kind === 'open-key' && violation.key === key), type + '.' + key);
    }
  }
});

test('well-typed crossed turn, form, context, and candidate-set references cannot authorize planning', () => {
  const { run, validator } = stageFixture('syntax_to_plan', 'resolved-possessor-fills-only-owner');
  const otherOccurrence = '@other.span turn.lexical_span turn=$turn source=$question field=head occurrence=1 first=0 last=0 start=0 end=4 text="What"';
  const wrongTurn = '@other.turn turn.input text="What was its capital?"';
  const otherContext = '@other.context turn.context number=5';
  const wrongForm = '@other.form sem.reference_form field=dependent role=possessor resolution=unresolved token="its"';
  for (const [mutate, extra] of [
    [(input) => input.replace('sem.mention turn=$turn', 'sem.mention turn=$other.turn'), wrongTurn],
    [(input) => input.replace('sem.reference_site turn=$turn', 'sem.reference_site turn=$other.turn'), wrongTurn],
    [(input) => input.replace('sem.reference_candidate turn=$turn', 'sem.reference_candidate turn=$other.turn'), wrongTurn],
    [(input) => input.replace('sem.resolution_state turn=$turn', 'sem.resolution_state turn=$other.turn'), wrongTurn],
    [(input) => input.replace('sem.candidate_set turn=$turn', 'sem.candidate_set turn=$other.turn'), wrongTurn],
    [(input) => input.replace('context=$turn.context', 'context=$other.context'), otherContext],
    [(input) => input.replace('form=$sem.forms.4 nominal=', 'form=$other.form nominal='), wrongForm],
    [(input) => input.replace('span=$span candidate=$candidate', 'span=$other.span candidate=$candidate'), otherOccurrence],
    [(input) => input.replace('basis=$basis status=bound', 'basis=$basis status=candidate_only'), ''],
    [(input) => input + '\n@competing.state sem.resolution_state turn=$turn mention=$mention basis=$basis status=candidate_only candidate=$candidate', ''],
    [(input) => input + '\n@alternate.basis sem.candidate_set turn=$turn mention=$mention span=$span', ''],
    [(input) => input.replace(/^@state .+$/um, ''), ''],
  ]) {
    const checked = (input) => {
      const altered = mutate(input);
      assert.notEqual(altered, input);
      assert.deepEqual(validator.validate(parseSop(altered + '\n' + extra)).violations, []);
      return altered;
    };
    assert.deepEqual(run(extra, checked).outputs, []);
  }
});
