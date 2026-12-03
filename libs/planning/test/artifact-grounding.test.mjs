import assert from 'node:assert/strict';
import test from 'node:test';
import { artifactRevisionCases } from '../../../eval/stages/artifact-revision-cases.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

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
    '@input turn.input text="Shorten it."',
    '@request sem.artifact_request turn=$input source=$revise object=$object operation=shorten',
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

test('revision targets require a typed selector and requests require their source turn', () => {
  const { validator } = compileWireProgram(null, 'syntax_to_semantics');
  const wires = [
    '@input turn.input text="Shorten the story."',
    '@directive syntax.clause form=imperative verb="Shorten" complement=$object',
    '@object syntax.nominal head="story" dependent="the"',
    '@word turn.lexical_span turn=$input source=$object field=head occurrence=1 first=2 last=2 start=12 end=17 text="story"',
    '@form sem.artifact_revision_form verb="shorten" operation=shorten',
    '@name sem.artifact_name name=story match=exact',
    '@request sem.artifact_request turn=$input form=$form source=$directive object=$object operation=shorten',
    '@target sem.artifact_target request=$request span=$word selector=$name kind=story match=exact',
  ].join('\n');
  const validate = source => validator.validate(parseSop(source), { strictUnknownTypes: true });
  assert.equal(validate(wires).ok, true);
  for (const [before, after, id, key, reason] of [
    ['request turn=$input', 'request', 'request', 'turn', 'open-key'],
    [' selector=$name', '', 'target', 'selector', 'open-key'],
    [' selector=$name', ' selector=$object', 'target', 'selector', 'domain'],
    [' selector=$name', ' selector=$absent', 'target', 'selector', 'dangling-ref'],
  ]) {
    assert.ok(validate(wires.replace(before, after)).violations.some(violation =>
      violation.id === id && violation.key === key && violation.kind === reason));
  }
});

test('revision candidates and committed references share required current-context evidence', async (t) => {
  const synthesizer = await createSynthesizer({
    storage: 'memory', nluReader: { name: 'revision-context-fixture' },
    records: parseSop('@source kb.record label="Saturn" relation=description value="Saturn has rings. It has many moons." source=fixture source_id="fixture:saturn"'),
  });
  t.after(() => synthesizer.close());
  const session = synthesizer.createSession();
  const previous = await session.turn('Describe Saturn.', {
    syntaxSopOverride: '@describe syntax.clause form=imperative verb="Describe" complement=$subject\n@subject syntax.nominal head="Saturn"',
  });
  assert.equal(previous.meta.status, 'found');
  const result = await session.turn('Shorten it.', {
    syntaxSopOverride: '@shorten syntax.clause form=imperative verb="Shorten" complement=$object\n@object syntax.nominal head="it"',
  });
  assert.equal(result.reply, 'Saturn has rings.');
  const { circuit } = result;
  const [reference] = circuit.byType('sem.artifact_reference');
  const candidate = circuit.get(attrFirst(reference, 'candidate'));
  const target = circuit.get(attrFirst(reference, 'target'));
  const request = circuit.get(attrFirst(target, 'request'));
  const span = circuit.get(attrFirst(target, 'span'));
  const context = circuit.get(attrFirst(reference, 'context'));
  const artifact = circuit.get(attrFirst(reference, 'artifact'));
  assert.equal(attrFirst(reference, 'turn'), 'turn.input');
  assert.equal(attrFirst(candidate, 'turn'), attrFirst(request, 'turn'));
  assert.equal(attrFirst(candidate, 'turn'), attrFirst(span, 'turn'));
  assert.equal(attrFirst(candidate, 'context'), context.id);
  assert.equal(attrFirst(candidate, 'artifact'), artifact.id);
  assert.equal(Number(attrFirst(artifact, 'turn')) + 1, Number(attrFirst(context, 'number')));
  assert.equal(attrFirst(artifact, 'text'), previous.reply);

  for (const wire of [candidate, reference]) {
    for (const key of ['turn', 'context']) {
      const broken = structuredClone(wire);
      delete broken.attrs[key];
      assert.ok(synthesizer.schemaValidator.validate([broken], { referenceWires: circuit.wires }).violations
        .some(violation => violation.kind === 'open-key' && violation.key === key));
    }
  }
});

test('an unavailable new drafting goal prevents revision of the earlier description', async (t) => {
  const synthesizer = await createSynthesizer({
    storage: 'memory', nluReader: { name: 'revision-topic-fixture' },
    records: parseSop('@source kb.record label="Saturn" relation=description value="Saturn has rings. It has many moons." source=fixture source_id="fixture:saturn"'),
  });
  t.after(() => synthesizer.close());
  const session = synthesizer.createSession();
  const previous = await session.turn('Describe Saturn.', {
    syntaxSopOverride: '@describe syntax.clause form=imperative verb="Describe" complement=$subject\n@subject syntax.nominal head="Saturn"',
  });
  assert.equal(previous.meta.status, 'found');
  const draft = await session.turn('Draft a letter.', {
    syntaxSopOverride: '@draft syntax.clause form=imperative verb="Draft" complement=$letter\n@letter syntax.nominal head="letter" dependent="a"',
  });
  assert.equal(draft.meta.status, 'document_unavailable');
  const [goal] = draft.circuit.byType('plan.document_goal');
  const [boundary] = draft.circuit.byType('session.history_boundary');
  assert.equal(attrFirst(boundary, 'source_id'), goal.id);
  assert.equal(attrFirst(boundary, 'turn'), '2');
  await session.turn('Thanks.', { syntaxSopOverride: '' });

  const revision = await session.turn('Shorten it.', {
    syntaxSopOverride: '@shorten syntax.clause form=imperative verb="Shorten" complement=$object\n@object syntax.nominal head="it"',
  });
  assert.equal(revision.meta.status, 'artifact_missing');
  assert.deepEqual(revision.circuit.byType('sem.artifact_reference'), []);
  assert.deepEqual(revision.circuit.byType('tool.extract_result'), []);
});

test('well-typed crossed or expired selection evidence cannot authorize a revision plan', () => {
  const { validator, program: [{ stage, registry, defaults, limits }] } = compileWireProgram(null, 'syntax_to_plan');
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  for (const name of [
    'candidate-crosses-numbered-context', 'reference-crosses-numbered-context',
    'candidate-crosses-current-turn', 'reference-crosses-current-turn',
    'cross-turn-target-span', 'well-typed-context-no-longer-adjacent', 'selected-artifact-is-stale',
  ]) {
    const fixture = artifactRevisionCases.find(({ id }) => id.endsWith('/' + name));
    const input = [...parseSop(fixture.input), ...defaults];
    assert.ok(validator.validate(input).ok, name);
    const result = executeWireStage(input, stage, registry, { ...limits, schemas });
    assert.deepEqual(result.outputs, [], name);
  }
});
