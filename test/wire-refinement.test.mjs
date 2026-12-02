import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Circuit } from '../src/core/circuit.mjs';
import { graphRulePrimitive, parseGraphRules } from '../src/core/graph-rules.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { executeWireStage, parseWireStages } from '../src/core/wire-stages.mjs';
import { runWireTurn } from '../src/strategies/wire.mjs';
import { createSynthesizer } from '../src/index.mjs';

const WORLD = new URL('../knowledge/rules/wire/', import.meta.url);
const readWorld = (name) => readFileSync(new URL(name, WORLD), 'utf8');
const DIGEST = "Give me a short numbered digest: i can't leave. The door is stuck.";
const DATED = 'Produce a list of date-bearing sentences: i arrived January 12, 2026. The room was cold. we left on February 1, 2026.';

function capabilities(result) {
  return result.circuit.byType('plan.step').map((step) => attrFirst(step, 'cap'));
}

function checkPublished(result, expected, text) {
  const { circuit } = result;
  const steps = circuit.byType('plan.step');
  const [request] = circuit.byType('wire.desired_output');
  const [pipeline] = circuit.byType('wire.pipeline');
  const invocations = circuit.byType('wire.transform');
  assert.deepEqual(capabilities(result), expected);
  assert.equal(invocations.length, steps.length);
  assert.equal(attrFirst(pipeline, 'desired_output'), request.id);
  assert.ok(circuit.get(attrFirst(pipeline, 'method')));
  let input = attrFirst(request, 'artifact');
  for (const step of steps) {
    assert.equal(attrFirst(step, 'inputs'), input);
    const invocation = invocations.find((wire) => attrValues(wire, 'input').includes(step.id));
    assert.ok(attrValues(invocation, 'input').includes(input));
    input = attrFirst(step, 'outputs');
    assert.equal(attrFirst(invocation, 'output'), input);
    assert.equal(attrFirst(circuit.get(input), 'source_wire'), invocation.id);
  }
  assert.equal(attrFirst(circuit.byType('solve.finding')[0], 'artifact'), input);
  assert.equal(attrFirst(circuit.get(input), 'text'), text);
  assert.equal(attrFirst(circuit.get('reply1'), 'text'), text);
}

test('normal chat grounds outcome syntax in nested SOP methods and delivers linked artifacts', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const chat = synth.createSession();
    const digest = await chat.turn(DIGEST);
    assert.equal(digest.meta.status, 'answered');
    checkPublished(digest, ['text.proofread', 'text.summarize', 'text.outline'],
      "1. I can't leave.\n2. The door is stuck.");
    const frames = digest.circuit.byType('wire.method_frame');
    assert.deepEqual(frames.map((frame) => attrValues(frame, 'ancestors').map((id) =>
      attrFirst(digest.circuit.get(id), 'effect'))), [['numbered_digest'], ['numbered_digest', 'digest']]);
    const planning = digest.meta.wireStages.find(({ name }) => name === 'request_to_plan');
    const firings = planning.waves.flatMap(({ firings }) => firings).flatMap(({ evidence }) => evidence || []);
    for (const rule of ['wire.method.digest', 'wire.refine.subgoal', 'wire.refine.return']) {
      assert.ok(firings.some((item) => item.rule === rule));
    }
    assert.ok(digest.meta.wireStages.every(({ proof }) => proof.replayEqual && proof.firedInputsReady));
    assert.ok(synth.validateCircuit(digest.circuit).ok);

    const dates = await chat.turn(DATED);
    assert.equal(dates.meta.status, 'answered');
    checkPublished(dates, ['text.proofread', 'text.extract'],
      'I arrived January 12, 2026.\nWe left on February 1, 2026.');
    assert.ok(synth.validateCircuit(dates.circuit).ok);
    assert.equal(chat.session.lastArtifact.text, dates.reply);

    const filtered = await chat.turn(
      'I want a numbered summary of this passage, with only the sentences that contain dates: The job starts on March 11. The room was cold.',
    );
    checkPublished(filtered, ['text.proofread', 'text.extract', 'text.outline'], '1. The job starts on March 11.');
    const negated = await chat.turn(
      'Give me a numbered digest of this note, with only the entries that do not mention dates: The job starts on March 11.',
    );
    assert.equal(negated.meta.status, 'unsupported');
    assert.equal(negated.circuit.byType('wire.desired_output').length, 0);

    const ungrounded = await chat.turn(DIGEST, {
      syntaxSopOverride: '@c1 syntax.clause form=imperative verb="Translate"',
    });
    assert.equal(ungrounded.meta.status, 'unsupported');
    assert.equal(ungrounded.circuit.byType('wire.desired_output').length, 0);
  } finally {
    await synth.close();
  }
});

test('editing only an inner method changes the plan and its output, while unresolved methods publish no tools', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules' });
  try {
    const original = await synth.createSession().turn(DIGEST, { captureStages: true });
    const snapshot = original.stages.find(({ stage }) => stage.startsWith('request_to_plan input'));
    const input = Circuit.fromSop(snapshot.sop).wires;
    const stage = parseWireStages(readWorld('stages.sop')).get('request_to_plan');
    const originalMethods = readWorld('methods.sop');
    const digestDeclaration = originalMethods.split('\n').find((line) => line.startsWith('@wire.method.digest '));
    const withoutDigest = originalMethods.replace(digestDeclaration, '');
    const run = (methods) => {
      const worlds = [stage.ruleWorld, ...stage.companionRuleWorlds];
      const rules = worlds.flatMap((name) => parseGraphRules(name === 'methods.sop' ? methods : readWorld(name)));
      const schemas = new Map([[stage.inputSchema, synth.schemaValidator], [stage.outputSchema, synth.schemaValidator]]);
      const plan = executeWireStage(input, stage, new Map([[stage.entry, graphRulePrimitive(rules)]]), { schemas });
      const result = runWireTurn(new Circuit(plan.wires), {
        fromStage: 'plan_to_invocation', schemaValidator: synth.schemaValidator,
      });
      assert.ok(synth.validateCircuit(result.circuit).ok);
      return result;
    };
    const control = run(originalMethods);
    checkPublished(control, capabilities(original), original.reply);

    const reordered = digestDeclaration
      .replace('ref.tasks=?clean ref.tasks=?summarize', 'ref.tasks=?summarize ref.tasks=?clean')
      .replace('output_kind=summary_result', 'output_kind=proofread_result');
    checkPublished(run(withoutDigest + reordered), ['text.summarize', 'text.proofread', 'text.outline'],
      original.reply);

    const different = [
      '@wire.method.digest_with_register graph.rule when="wire.desired_output" emit="wire.method as=?method effect=digest input_kind=provided_text output_kind=summary_result ref.tasks=?prepare ref.tasks=?short" emit="wire.method_task as=?prepare subgoal=prepared_digest" emit="wire.method_task as=?short action=summarize"',
      '@wire.method.prepare_digest graph.rule when="wire.desired_output" emit="wire.method as=?method effect=prepared_digest input_kind=provided_text output_kind=proofread_result ref.tasks=?register ref.tasks=?clean" emit="wire.method_task as=?register action=formalize" emit="wire.method_task as=?clean action=proofread"',
    ].join('\n');
    const changed = run(withoutDigest + different);
    checkPublished(changed, ['text.rewrite', 'text.proofread', 'text.summarize', 'text.outline'],
      '1. I cannot leave.\n2. The door is stuck.');
    assert.ok(changed.circuit.byType('wire.method_frame').some((frame) =>
      attrFirst(changed.circuit.get(attrFirst(frame, 'method')), 'effect') === 'prepared_digest'));

    const cycle = digestDeclaration.replace('action=summarize', 'subgoal=digest');
    for (const [methods, reason, status] of [
      [withoutDigest, 'missing', 'missing_knowledge'],
      [originalMethods + different, 'ambiguous', 'ambiguous_request'],
      [withoutDigest + cycle, 'cycle', 'missing_knowledge'],
      [withoutDigest + digestDeclaration.replace('input_kind=provided_text', 'input_kind=prior_digest'), 'missing', 'missing_knowledge'],
    ]) {
      const result = run(methods);
      assert.equal(result.status, status);
      const [failure] = result.circuit.byType('wire.method_failure');
      assert.equal(attrFirst(failure, 'effect'), 'digest');
      assert.equal(attrFirst(failure, 'reason'), reason);
      for (const type of ['wire.pipeline', 'plan.step', 'wire.transform']) {
        assert.equal(result.circuit.byType(type).length, 0, reason);
      }
    }
  } finally {
    await synth.close();
  }
});
