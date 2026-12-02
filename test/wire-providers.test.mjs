import test from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { runWireTurn } from '../src/strategies/wire.mjs';

const BULLET_PROVIDER = '@service.example_bullets wire.service action=outline kind=outline cap=text.outline artifact_kind=outline_result requires=outline_text arg.format=bullets';
const REQUEST = 'Outline this: Snow fell. Birds returned.';
const CHAIN = 'Proofread this, then outline it: snow fell. birds returned.';
const NUMBERED = '1. Snow fell.\n2. Birds returned.';
const BULLETS = '- Snow fell.\n- Birds returned.';

function selection(circuit, service) {
  const resolutions = circuit.byType('wire.provider_resolution').filter((wire) => attrFirst(wire, 'service') === service);
  assert.equal(resolutions.length, 1);
  assert.equal(attrFirst(resolutions[0], 'status'), 'selected');
  assert.equal(circuit.byType('wire.job').filter((wire) => attrFirst(wire, 'service') === service).length, 1);
  assert.equal(circuit.byType('wire.transform').filter((wire) => attrValues(wire, 'input').includes(service)).length, 1);
  return resolutions[0];
}

function noJobs(result, status, providerStatus) {
  assert.equal(result.meta.status, status);
  assert.ok(result.circuit.byType('wire.provider_resolution').some((wire) => attrFirst(wire, 'status') === providerStatus));
  for (const type of ['plan.step', 'wire.job', 'wire.transform']) {
    assert.equal(result.circuit.byType(type).length, 0, type);
  }
  assert.equal(result.meta.wireStages.find(({ name }) => name === 'invocation_to_result').waves.length, 0);
}

test('public provider selection honors a real saved preference and preflights the whole chain', async () => {
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', wireServicesSop: BULLET_PROVIDER });
  try {
    const chat = synth.createSession();
    const unresolved = await chat.turn(REQUEST, { captureStages: true });
    noJobs(unresolved, 'ambiguous_request', 'ambiguous');
    noJobs(await chat.turn(CHAIN), 'ambiguous_request', 'ambiguous');

    await chat.turn('I prefer bullet lists.');
    const bullets = await chat.turn(REQUEST, { captureStages: true });
    assert.equal(bullets.reply, BULLETS);
    selection(bullets.circuit, 'service.example_bullets');
    const evidence = bullets.circuit.byType('wire.provider_preferred')[0];
    const preference = bullets.circuit.get(attrFirst(evidence, 'preference'));
    assert.equal(attrFirst(preference, 'key'), 'outline_format');
    assert.equal(attrFirst(preference, 'origin'), 'session');
    assert.ok(bullets.meta.wireStages.find(({ name }) => name === 'request_to_plan').waves
      .flatMap(({ firings }) => firings).flatMap(({ evidence }) => evidence)
      .some(({ rule, witnesses }) => rule === 'wire.provider.prefer' && witnesses.includes(preference.id)));

    const chain = await chat.turn(CHAIN);
    assert.equal(chain.reply, BULLETS);
    const [first, second] = chain.circuit.byType('plan.step');
    assert.equal(attrFirst(first, 'outputs'), attrFirst(second, 'inputs'));
    selection(chain.circuit, 'service.example_bullets');

    await chat.turn('I prefer numbered lists.');
    const numbered = await chat.turn(REQUEST);
    assert.equal(numbered.reply, NUMBERED);
    selection(numbered.circuit, 'service.outline');

    for (const original of [unresolved, bullets]) {
      const snapshot = original.stages.find(({ stage }) => stage.startsWith('request_to_plan input'));
      const frozen = Circuit.fromSop(snapshot.sop);
      const services = frozen.byType('wire.service').reverse();
      const expected = { status: original.meta.status, text: original.reply };
      let offset = 0;
      const permuted = new Circuit(frozen.wires.map((wire) => wire.type === 'wire.service' ? services[offset++] : wire));
      const replay = runWireTurn(permuted, { fromStage: 'request_to_plan', schemaValidator: synth.schemaValidator });
      assert.deepEqual({ status: replay.status, text: attrFirst(replay.circuit.get('reply1'), 'text') }, expected);
      const selectedServices = (circuit) => circuit.byType('wire.job').map((wire) => attrFirst(wire, 'service')).sort();
      assert.deepEqual(selectedServices(replay.circuit), selectedServices(original.circuit));

      if (original === bullets) {
        const [effective] = frozen.byType('wire.state_selected').filter((wire) => attrFirst(wire, 'key') === 'outline_format');
        const prior = frozen.get(attrFirst(effective, 'evidence'));
        for (const wire of [effective, prior]) frozen.rewriteWire(wire.id, { value: ['"numbered"'] }, { replace: false });
        const intervened = runWireTurn(frozen, { fromStage: 'request_to_plan', schemaValidator: synth.schemaValidator });
        assert.equal(attrFirst(intervened.circuit.get('reply1'), 'text'), NUMBERED);
        selection(intervened.circuit, 'service.outline');
      }
    }
  } finally {
    await synth.close();
  }
});

test('hard requirements take precedence and unsupported format declarations remain ineligible', async () => {
  const invalid = BULLET_PROVIDER.replace('service.example_bullets', 'service.example_table').replace('arg.format=bullets', 'arg.format=table');
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', wireServicesSop: `${BULLET_PROVIDER}\n${invalid}` });
  try {
    const chat = synth.createSession();
    await chat.turn('I prefer bullet lists.');
    for (const request of [
      'Outline this as a numbered list: Snow fell. Birds returned.',
      'Proofread this, then outline it as a numbered list: snow fell. birds returned.',
    ]) {
      const result = await chat.turn(request);
      assert.equal(result.reply, NUMBERED);
      const resolved = selection(result.circuit, 'service.outline');
      const requirement = result.circuit.byType('wire.provider_requirement')[0];
      assert.equal(attrFirst(requirement, 'operation'), attrFirst(resolved, 'operation'));
      assert.equal(attrFirst(requirement, 'value'), 'numbered');
      assert.ok(synth.validateCircuit(result.circuit).ok);
    }
    noJobs(await chat.turn('Outline this as a table: Snow fell. Birds returned.'), 'unsupported', 'unavailable');
    noJobs(await chat.turn('Outline this as both bullets and numbered: Snow fell. Birds returned.'),
      'ambiguous_request', 'requirements_conflict');
  } finally {
    await synth.close();
  }

  const legacy = await createSynthesizer({ nluStrategy: 'hmm-rules', wireServicesSop: invalid });
  try {
    const result = await legacy.createSession().turn(REQUEST);
    assert.equal(result.reply, NUMBERED);
    selection(result.circuit, 'service.outline');
    assert.ok(result.circuit.byType('wire.provider_rejected').some((wire) => attrFirst(wire, 'service') === 'service.example_table'));
  } finally {
    await legacy.close();
  }
});
