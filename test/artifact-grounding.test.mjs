import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { executeWireStage } from '../src/core/wire-stages.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { compileWireProgram } from '../src/runtime/program.mjs';

const syntax = [
  '@request syntax.clause form=imperative verb="Draft" complement=$object',
  '@object syntax.nominal dependent="a" head="brief"',
  '@topic syntax.nominal dependent="drought" head="planning"',
  '@link syntax.relation marker="on" from=$request to=$topic',
].join('\n');

test('artifact vocabulary can add a noun without changing the shared grounding rules', () => {
  const { validator, program: [compiled] } = compileWireProgram(null, 'syntax_to_plan');
  const { stage, registry, defaults, limits } = compiled;
  const evidence = parseSop(syntax + '\n@turn turn.input text="Draft a brief on drought planning."');
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const before = executeWireStage([...evidence, ...defaults], stage, registry, { ...limits, schemas });
  assert.deepEqual(before.outputs, []);

  const vocabulary = parseSop('@artifact.test.brief ground.artifact_word role=object word="brief" value=brief number=singular');
  const after = executeWireStage([...evidence, ...defaults, ...vocabulary], stage, registry, { ...limits, schemas });
  assert.equal(after.outputs.length, 1);
  const [goal] = after.outputs;
  assert.equal(goal.type, 'plan.artifact_goal');
  assert.deepEqual(['artifact', 'source', 'object', 'topic', 'topic_source', 'count'].map((key) => attrFirst(goal, key)),
    ['brief', 'request', 'object', 'drought planning', 'topic', undefined]);
});

test('a grounded artifact request carries no downstream execution or realization claim', async (t) => {
  const synthesizer = await createSynthesizer({
    storage: 'memory', records: [], nluReader: { name: 'artifact-syntax-fixture' },
  });
  t.after(() => synthesizer.close());
  const result = await synthesizer.createSession().turn('Draft an outline on drought planning.', {
    syntaxSopOverride: syntax.replace('dependent="a" head="brief"', 'dependent="an" head="outline"'),
    captureStages: true,
  });
  const [goal] = result.circuit.byType('plan.artifact_goal');
  assert.equal(attrFirst(goal, 'artifact'), 'outline');
  assert.equal(result.stages.find(({ name }) => name === 'plan_refinement').outputCount, 0);
  assert.equal(result.stages.find(({ name }) => name === 'tool_execution').outputCount, 0);
  assert.deepEqual(result.circuit.byType('session.artifact'), []);
  assert.equal(result.meta.status, 'unsupported');
});

test('artifact revision requests retain their matching lexical form as required evidence', async (t) => {
  const synthesizer = await createSynthesizer({
    storage: 'memory', records: [], nluReader: { name: 'revision-syntax-fixture' },
  });
  t.after(() => synthesizer.close());
  const forms = [
    { text: 'Shorten it.', verb: 'Shorten', modifier: '', policy: 'revision.form.shorten', operation: 'shorten' },
    { text: 'Make it larger.', verb: 'Make', modifier: ' modifier="larger"', policy: 'revision.form.make_larger', operation: 'expand' },
  ];
  for (const { text, verb, modifier, policy, operation } of forms) {
    const result = await synthesizer.createSession().turn(text, {
      syntaxSopOverride: [
        `@revise syntax.clause form=imperative verb="${verb}" complement=$object${modifier}`,
        '@object syntax.nominal head="it"',
      ].join('\n'),
    });
    const [request] = result.circuit.byType('sem.artifact_request');
    assert.equal(attrFirst(request, 'form'), policy);
    assert.equal(attrFirst(request, 'operation'), operation);
  }

  const source = [
    '@revise syntax.clause form=imperative verb="Shorten" complement=$object',
    '@object syntax.nominal head="it"',
    '@form sem.artifact_revision_form verb="shorten" operation=shorten',
    '@request sem.artifact_request source=$revise object=$object operation=shorten',
  ].join('\n');
  const validation = (form) => synthesizer.schemaValidator.validate(parseSop(source + form), { strictUnknownTypes: true });
  assert.equal(validation(' form=$form').ok, true);
  for (const [form, reason] of [['', 'open-key'], [' form=$object', 'domain'], [' form=$absent', 'dangling-ref']]) {
    assert.ok(validation(form).violations.some(({ id, key, kind }) => id === 'request' && key === 'form' && kind === reason));
  }
});

test('protected session units require an explicit budget while ordinary artifacts remain valid', () => {
  const { validator } = compileWireProgram(null, 'session_export');
  const artifact = '@artifact session.artifact kind=email turn=1 reply_id="reply" evidence_id="render" text="Share the agenda."';
  const unit = '@unit session.required_unit artifact=$artifact role=communicative_intent predicate=request'
    + ' argument="the agenda" text="Share the agenda." start=0 end=17 origin_id="render.unit.1" origin_turn=1';
  const validate = (text) => validator.validate(parseSop(text), { strictUnknownTypes: true });
  assert.equal(validate(artifact).ok, true);
  const protectedArtifact = artifact + ' required_count=1\n' + unit;
  assert.equal(validate(protectedArtifact + ' budget=sentence').ok, true);
  assert.ok(validate(protectedArtifact).violations.some(({ id, key, kind }) =>
    id === 'unit' && key === 'budget' && kind === 'open-key'));
});
