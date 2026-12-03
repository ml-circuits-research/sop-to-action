import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { sourceEnvelope } from '../../../src/nlu/source-envelope.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const opening = 'Give me a bullet list from this report with two points';
const body = 'Two notes describe this report. The north gate closed.';
const common = [
  '@clause syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact',
  '@recipient syntax.nominal head="me"',
  '@artifact syntax.nominal dependent="a" dependent="bullet" head="list"',
  '@source_edge syntax.relation from=$artifact to=$source marker="from"',
  '@source syntax.nominal dependent="this" head="report"',
  '@amount syntax.nominal head="points" dependent="two"',
  '@output syntax.relation from=$artifact to=$amount marker="with"',
];
const coordinated = [
  '@keep syntax.clause form=imperative verb="keep" complement=$wording',
  '@group syntax.coordination conjunct=$clause conjunct=$keep conjunction="and"',
];
const wording = '@wording syntax.nominal dependent="the" head="wording"';
const possessive = '@wording syntax.nominal dependent="its" head="wording"';
const owner = '@owner syntax.relation from=$wording to=$candidate marker="of"';
const sameReport = '@candidate syntax.nominal dependent="this" head="report"';
const otherMemo = '@candidate syntax.nominal dependent="the" head="memo"';
const type = (result, name) => result.wires.filter(wire => wire.type === name);
const residuals = result => type(result, 'sem.request_residual').map(wire => attrFirst(wire, 'node'));

function stage(name, wires, omitted = []) {
  const { validator, program: [{ stage, registry, defaults, limits }] } = compileWireProgram(null, name);
  const input = mergeWireDefaults(wires, defaults);
  const entryInputs = input.filter(wire => stage.inputTypes.has(wire.type) && !omitted.includes(wire.id)).map(wire => wire.id);
  const validation = validator.validate(input.filter(wire => entryInputs.includes(wire.id)), {
    strictUnknownTypes: true, referenceWires: input,
  });
  assert.deepEqual(validation.violations, []);
  const result = executeWireStage(input, stage, registry, { ...limits, entryInputs,
    schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]) });
  assert.equal(result.status, 'quiescent');
  return result;
}

function inputFor(tail, syntax) {
  const header = opening + tail;
  const text = header + ': ' + body;
  const admission = sourceEnvelope(text);
  assert.ok(admission);
  const grammar = [...common, ...syntax].join('\n');
  const spans = lexicalSpans('turn', header, grammar);
  assert.ok(spans.length, 'the entire typed header should have real lexical witnesses');
  return stage('syntax_to_semantics', [
    ...parseSop([
      '@turn turn.input text=' + JSON.stringify(text),
      '@passage turn.passage turn=$turn boundary=' + JSON.stringify(admission.boundary)
        + ' directive_end=' + admission.directiveEnd + ' start=' + admission.passageStart
        + ' end=' + admission.passageEnd + ' text=' + JSON.stringify(body),
      grammar,
    ].join('\n')),
    ...spans,
  ]).wires;
}

function assertResolved(result, mode) {
  const [target] = type(result, 'sem.reshape_effect_target');
  assert.ok(target, mode);
  assert.equal(type(result, 'sem.reshape_effect_target').length, 1);
  assert.equal(attrFirst(target, 'mode'), mode);
  assert.equal(attrFirst(target, 'source'), 'passage');
  assert.equal(attrFirst(target, 'source_nominal'), 'source');
  assert.equal(attrFirst(target, 'turn'), 'turn');
  const [effect] = type(result, 'sem.required_effect');
  assert.ok(effect);
  assert.equal(attrFirst(effect, 'target'), target.id);
  assert.equal(attrFirst(effect, 'source'), 'passage');
  assert.ok(result.outputs.some(wire => wire.type === 'plan.reshape_goal'));
  assert.deepEqual(residuals(result), []);
}

function assertUnresolved(result, expectedResiduals) {
  assert.deepEqual(type(result, 'sem.reshape_effect_target').filter(wire => !wire.id.startsWith('forged.')), []);
  const unresolved = type(result, 'sem.unresolved_effect_target').find(wire => attrFirst(wire, 'content') === 'wording');
  assert.ok(unresolved);
  assert.equal(attrFirst(unresolved, 'source'), 'passage');
  assert.equal(attrFirst(unresolved, 'source_nominal'), 'source');
  assert.deepEqual(type(result, 'sem.required_effect'), []);
  assert.ok(!type(result, 'sem.request_role_use').some(wire => attrFirst(wire, 'role') === 'preservation'));
  assert.ok(!result.outputs.some(wire => wire.type === 'plan.reshape_goal'));
  const actual = residuals(result);
  for (const id of expectedResiduals) assert.ok(actual.includes(id), id + ' should remain unconsumed');
}

test('preservation resolves the actual current passage for bare, local possessive, and explicit deictic owners', () => {
  for (const [tail, syntax, mode] of [
    [' and keep the wording', [...coordinated, wording], 'default'],
    [' and keep its wording', [...coordinated, possessive], 'local_possessive'],
    [' and keep the wording of this report', [...coordinated, wording, owner, sameReport], 'qualified'],
    [' and keep the wording of this text',
      [...coordinated, wording, owner, sameReport.replace('"report"', '"text"')], 'qualified'],
  ]) assertResolved(stage('syntax_to_plan', inputFor(tail, syntax)), mode);
});

test('other owners and unconsumed owner qualifiers cannot create a local preservation effect', () => {
  for (const [tail, syntax, expected] of [
    [' and keep the wording of the memo', [...coordinated, wording, owner, otherMemo], ['owner', 'candidate']],
    [' and keep the wording of another report',
      [...coordinated, wording, owner, sameReport.replace('"this"', '"another"')], ['owner', 'candidate']],
    [' and keep its wording of this report', [...coordinated, possessive, owner, sameReport], ['owner']],
    [' and keep the wording of this report with footnotes', [
      ...coordinated, wording, owner, sameReport,
      '@qualification syntax.relation from=$candidate to=$footnotes marker="with"',
      '@footnotes syntax.nominal head="footnotes"',
    ], ['owner', 'qualification', 'footnotes']],
  ]) assertUnresolved(stage('syntax_to_plan', inputFor(tail, syntax)), expected);
});

test('legacy nominal, negative, and zero-change forms leave a foreign owner unresolved', () => {
  for (const [tail, syntax] of [
    [' with the wording of the memo unchanged', [
      '@keep syntax.relation from=$artifact to=$wording marker="with"',
      '@wording syntax.nominal head="wording" dependent="the" dependent="unchanged"', owner, otherMemo,
    ]],
    [' without changing the wording of the memo', [
      '@without syntax.relation from=$clause to=$keep marker="without"',
      '@keep syntax.clause form=nonfinite verb="changing" complement=$wording',
      wording, owner, otherMemo,
    ]],
    [' with no wording changes of the memo', [
      '@keep syntax.relation from=$artifact to=$wording marker="with"',
      '@wording syntax.nominal head="changes" dependent="no" dependent="wording"', owner, otherMemo,
    ]],
  ]) assertUnresolved(stage('syntax_to_plan', inputFor(tail, syntax)), ['owner', 'candidate']);
});

test('an explicit owner requires unique and same-turn lexical evidence from its own edge', () => {
  const input = inputFor(' and keep the wording of this report', [...coordinated, wording, owner, sameReport]);
  const marker = input.find(wire => wire.type === 'turn.lexical_span'
    && attrFirst(wire, 'source') === 'owner' && attrFirst(wire, 'field') === 'marker');
  assert.ok(marker);
  const withMarker = field => input.map(wire => wire.id === marker.id ? { ...wire, attrs: { ...wire.attrs, ...field } } : wire);
  const crossedSourceEdge = stage('syntax_to_plan', withMarker({ source: ['$source_edge'] }));
  assert.deepEqual(type(crossedSourceEdge, 'ground.reshape_frame'), []);
  assert.deepEqual(type(crossedSourceEdge, 'sem.unresolved_effect_target'), []);
  assert.deepEqual(type(crossedSourceEdge, 'sem.required_effect'), []);
  assert.equal(crossedSourceEdge.outputs.length, 0);
  assertUnresolved(stage('syntax_to_plan', withMarker({ source: ['$amount'] })), ['owner']);
  const crossedOwner = input.map(wire => wire.id === 'owner'
    ? { ...wire, attrs: { ...wire.attrs, from: ['$amount'] } }
    : wire);
  assertUnresolved(stage('syntax_to_plan', crossedOwner), ['owner']);
  assertUnresolved(stage('syntax_to_plan', [...input, { ...marker, id: 'duplicate.marker' }]), ['owner']);
  const foreign = parseSop('@foreign turn.input text="The next report is separate."');
  // Carry an out-of-scope wire as a reference target while the current stage
  // still recognizes its original turn and admitted passage.
  assertUnresolved(stage('syntax_to_plan', [...withMarker({ turn: ['$foreign'] }), ...foreign], ['foreign']), ['owner']);
  const local = inputFor(' and keep its wording', [...coordinated, possessive]);
  const pronoun = local.find(wire => wire.type === 'turn.lexical_span'
    && attrFirst(wire, 'source') === 'wording' && attrFirst(wire, 'field') === 'dependent');
  assert.ok(pronoun);
  assertUnresolved(stage('syntax_to_plan', [...local, { ...pronoun, id: 'duplicate.possessor' }]), ['wording']);
  const crossedPronoun = local.map(wire => wire.id === pronoun.id
    ? { ...wire, attrs: { ...wire.attrs, turn: ['$foreign'] } }
    : wire);
  assertUnresolved(stage('syntax_to_plan', [...crossedPronoun, ...foreign], ['foreign']), ['wording']);
});

test('a schema-valid forged target cannot supply authority for an unresolved memo', () => {
  const input = inputFor(' and keep the wording of the memo', [...coordinated, wording, owner, otherMemo]);
  const directive = input.find(wire => wire.type === 'sem.supplied_directive');
  assert.ok(directive);
  const fields = ' turn=$turn directive=$' + directive.id + ' frame=$forged.frame source=$passage content=$wording'
    + ' source_nominal=$source policy=$reshape.wording_target candidate=$forged.candidate qualifier=$owner';
  const forgery = parseSop([
    '@forged.frame ground.reshape_frame source=$passage clause=$clause object=$source format=$artifact link=$source_edge',
    '@forged.candidate ground.reshape_preservation policy=$reshape.exact_wording_effect frame=$forged.frame'
      + ' clause=$clause object=$source format=$artifact content=$wording action=$keep origin=$keep polarity_source=$keep polarity=retain',
    '@forged.site ground.reshape_effect_target_site' + fields,
    '@forged.target sem.reshape_effect_target site=$forged.site mode=qualified qualifier_nominal=$candidate' + fields,
  ].join('\n'));
  const { validator, program: [{ defaults }] } = compileWireProgram(null, 'syntax_to_plan');
  const validation = validator.validate(forgery, {
    strictUnknownTypes: true, referenceWires: [...mergeWireDefaults(input, defaults), ...forgery],
  });
  assert.deepEqual(validation.violations, []);
  assertUnresolved(stage('syntax_to_plan', [...input, ...forgery]), ['owner', 'candidate']);
});

test('refinement, lowering, and reply cannot substitute a different target or source anchor', async (t) => {
  const text = opening + ' and keep the wording of this report: ' + body;
  const syntax = [...common, ...coordinated, wording, owner, sameReport].join('\n');
  const app = await createSynthesizer({
    storage: 'memory',
    nluReader: {
      async parse() { return { status: 'ok', sop: syntax, admission: sourceEnvelope(text) }; },
      async close() {},
    },
  });
  t.after(() => app.close());
  const answer = await app.createSession().turn(text, { captureStages: true });
  assert.equal(answer.reply, '- Two notes describe this report.\n- The north gate closed.');
  for (const [name, output] of [
    ['plan_refinement', 'plan.reshape_step'],
    ['plan_to_tool', 'tool.reshape'],
    ['result_to_reply', 'cnl.render'],
  ]) {
    const capture = answer.stages.find(stage => stage.name === name);
    const original = parseSop(capture.input).filter(wire => wire.id !== 'stage.' + name + '.entry');
    const required = original.find(wire => wire.type === 'sem.required_effect');
    const target = original.find(wire => wire.id === attrFirst(required, 'target'));
    assert.equal(attrFirst(target, 'source_nominal'), 'source');
    assert.equal(attrFirst(target, 'qualifier_nominal'), 'candidate');
    const source = original.find(wire => wire.id === attrFirst(target, 'source'));
    const result = original.find(wire => wire.type === 'tool.reshape_result');
    const emits = execution => execution.outputs.some(wire => wire.type === output
      && (name !== 'result_to_reply' || attrValues(wire, 'input').includes(result.id)));
    assert.ok(emits(stage(name, original)), name + ' control');
    const change = (wire, key, value) => ({ ...wire, attrs: { ...wire.attrs, [key]: ['$' + value] } });
    const crossed = original.map(wire => wire.id === target.id ? change(wire, 'source_nominal', 'candidate') : wire);
    assert.ok(!emits(stage(name, crossed)), name + ' must not confuse a repeated qualifier with the original source anchor');
    const otherSource = { ...source, id: 'foreign.passage' };
    const otherTarget = { ...change(target, 'source', otherSource.id), id: 'foreign.target' };
    const redirected = [
      ...original.map(wire => wire.id === required.id ? change(wire, 'target', otherTarget.id) : wire),
      otherSource, otherTarget,
    ];
    assert.ok(!emits(stage(name, redirected)), name + ' must not swap to an otherwise identical foreign passage');
    const frame = original.find(wire => wire.id === attrFirst(target, 'frame'));
    const proof = original.find(wire => wire.id === attrFirst(target, 'candidate'));
    assert.ok(frame);
    assert.ok(proof);
    const forgeTargetSlot = (key, replacement) => [
      ...original.map(wire => wire.id === target.id ? change(wire, key, replacement.id) : wire), replacement,
    ];
    assert.ok(!emits(stage(name, forgeTargetSlot('frame', { ...frame, id: 'foreign.frame' }))),
      name + ' must bind the same frame');
    assert.ok(!emits(stage(name, forgeTargetSlot('candidate', { ...proof, id: 'foreign.proof' }))),
      name + ' must bind the same target proof');
    const changedContent = original.map(wire => wire.id === target.id ? change(wire, 'content', 'candidate') : wire);
    assert.ok(!emits(stage(name, changedContent)), name + ' must preserve the actual effect content port');
  }
});
