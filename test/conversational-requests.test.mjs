import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { LEGACY_STRATEGIES, createSynthesizer } from '../src/index.mjs';
import { opKnowledgeRandomFact, opSessionCapabilities } from '../src/rewriters/conversational.mjs';
import { Circuit } from '../src/core/circuit.mjs';

function requestFinding(result, intent, op) {
  assert.ok(result.circuit.byType('turn.intent').some((wire) => attrFirst(wire, 'kind') === intent), intent);
  assert.ok(result.circuit.byType('plan.step').some((wire) => attrFirst(wire, 'cap') === op
    && attrFirst(wire, 'status') === 'done'), op);
  const finding = result.circuit.byType('solve.finding').find((wire) => attrFirst(wire, 'source_op') === op);
  assert.ok(finding, op);
  assert.ok(result.circuit.activeByType('discourse.move')
    .some((wire) => attrValues(wire, 'finding').includes(finding.id)), op);
  return finding;
}

test('Chat strategies execute capability, sample and recall requests through the typed plan', async (t) => {
  for (const strategy of LEGACY_STRATEGIES) {
    await t.test(strategy, async () => {
      const synth = await createSynthesizer({ strategy, nluStrategy: 'hmm-rules', storage: 'memory', seed: 105 });
      try {
        const chat = synth.createSession();
        const empty = await chat.turn('What was my previous question?');
        assert.match(empty.reply, /no previous message/);
        const original = 'What is six times seven?';
        await chat.turn(original);
        const recall = await chat.turn('What did I just ask you to do and you refused?');
        requestFinding(recall, 'recall_request', 'session.recall_request');
        assert.equal(recall.reply, `Your previous message was “${original}”.`);

        const abilities = await chat.turn('What can you help me with?');
        requestFinding(abilities, 'ask_capabilities', 'session.capabilities');
        assert.match(abilities.reply, /solve arithmetic and logic problems/);
        assert.match(abilities.reply, /write short stories/);
        assert.doesNotMatch(abilities.reply, /translate/i);
        const introspection = await chat.turn('What topics do you know?');
        assert.match(introspection.reply, /areas|cover/i);
        assert.ok(introspection.circuit.byType('plan.step')
          .some((wire) => attrFirst(wire, 'cap') === 'knowledge.introspect'));

        const sample = await chat.turn('Could you share a random fact?');
        const fact = requestFinding(sample, 'random_fact', 'knowledge.random_fact');
        const entity = synth.catalog.lookup(attrFirst(fact, 'entity'));
        const provenance = entity.attrs.get(attrFirst(fact, 'attr'))
          .find((entry) => entry.shard === attrFirst(fact, 'source_shard')
            && entry.wireId === attrFirst(fact, 'source_wire')
            && entry.val === attrFirst(fact, 'val'));
        assert.ok(provenance, sample.reply);
        assert.ok(sample.reply.startsWith(attrFirst(fact, 'text')));
        assert.equal(synth.validateCircuit(sample.circuit).ok, true);
      } finally {
        await synth.close();
      }
    });
  }
});

test('The capability list only names declared operations that can execute', () => {
  const circuit = new Circuit();
  const ctx = {
    rewriters: { active() {} },
    opCapabilities: { ops: [
      { name: 'active', userLabel: 'sort provided rows' },
      { name: 'missing', userLabel: 'edit a video' },
    ] },
    realizer: {
      patterns: new Set(['available_capabilities']),
      _pickPattern: () => ({ text: '{capabilities}', id: 'd.test' }),
      _fill: (_pattern, slots) => slots.capabilities,
    },
  };
  opSessionCapabilities({ circuit, ctx, wave: 0 });
  assert.equal(attrFirst(circuit.byType('solve.finding')[0], 'text'), 'sort provided rows');
});

test('Recall names the story subject saved with the preceding open invention request', async () => {
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', nluStrategy: 'hmm-rules', storage: 'memory', seed: 105 });
  try {
    const chat = synth.createSession();
    await chat.turn('Write a story about a carpenter named Mira Vale.');
    await chat.turn('Make something up.');
    const recall = await chat.turn('What was my last request?');
    requestFinding(recall, 'recall_request', 'session.recall_request');
    assert.equal(recall.reply, 'You said “Make something up.” in the context of a story about Mira Vale.');
  } finally {
    await synth.close();
  }
});

test('Random facts exclude source headings and dependent fragments before sampling', () => {
  const entries = [
    { val: 'Phenomenology may refer to:', shard: 'test', wireId: 'topic-heading' },
    { val: 'For a list of other meanings, see the glossary.', shard: 'test', wireId: 'cross-reference' },
    { val: 'These communities built permanent structures.', shard: 'test', wireId: 'dependent' },
    { val: 'Sundials show the time using shadows cast by sunlight.', shard: 'test', wireId: 'sundials' },
    { val: 'Orchids grow across diverse environments.' },
  ];
  const circuit = new Circuit();
  const ctx = {
    catalog: { queryEntities: () => [{ displayName: 'Sundials', attrs: new Map([['lead_fact', entries]]) }] },
    rng: { int: (size) => { assert.equal(size, 1); return 0; } },
  };
  opKnowledgeRandomFact({ circuit, ctx, wave: 0 });
  assert.equal(attrFirst(circuit.byType('solve.finding')[0], 'source_wire'), 'sundials');
});

test('A question about a standing reply instruction does not trigger immediate request recall', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', nluStrategy: 'hmm-rules', storage: 'memory', seed: 101 });
  try {
    const chat = synth.createSession();
    await chat.turn('Keep your answers short from now on.');
    await chat.turn('What color is grass?');
    const result = await chat.turn('And what did I ask you to change about your answers?');
    assert.ok(!result.circuit.byType('turn.intent').some((wire) => attrFirst(wire, 'kind') === 'recall_request'));
    assert.ok(!result.circuit.byType('plan.step').some((wire) => attrFirst(wire, 'cap') === 'session.recall_request'));
    assert.doesNotMatch(result.reply, /What color is grass\?/);
  } finally {
    await synth.close();
  }
});

test('Story follow-ups recover the requested subject and size from the preceding task', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', nluStrategy: 'hmm-rules', storage: 'memory', seed: 105 });
  try {
    const chat = synth.createSession();
    const standalone = await chat.turn('Do you understand?');
    assert.ok(!standalone.circuit.byType('turn.intent').some((wire) => attrFirst(wire, 'arg.repair')));
    await chat.turn('Write a story about a hero named Bibil.');
    await chat.turn('Make it larger.');
    await chat.turn('the story, should be larger, create a page large story');
    const check = await chat.turn('Do you understand?');
    const acknowledgement = requestFinding(check, 'recall_request', 'session.recall_request');
    assert.equal(attrFirst(acknowledgement, 'attr'), 'understand_prior_task');
    assert.match(check.reply, /you asked me to write a one-page story about Bibil/i);

    const story = await chat.turn('Create a two pages story about Nero.');
    const repeat = await chat.turn('I already told you to create a story.');
    const recovery = requestFinding(repeat, 'recall_request', 'session.recall_request');
    assert.equal(attrFirst(recovery, 'attr'), 'reiterate_prior_task');
    assert.match(repeat.reply, /you asked me to write a (?:2|two)-page story about Nero/i);
    assert.ok(repeat.reply.includes(story.reply));
    assert.equal(synth.validateCircuit(repeat.circuit).ok, true);

    await chat.turn('Write a story about a hero named Bibil.');
    const quoted = await chat.turn('Proofread this: “Do you understand?”');
    assert.ok(quoted.circuit.byType('turn.intent').some((wire) => attrFirst(wire, 'kind') === 'proofread'));
    assert.ok(!quoted.circuit.byType('turn.intent').some((wire) => attrFirst(wire, 'arg.repair')));

    await chat.turn('Who was Nero?');
    const switched = await chat.turn('I already told you to create a story.');
    assert.ok(!switched.circuit.byType('turn.intent').some((wire) => attrFirst(wire, 'arg.repair')));

    await chat.turn('Tell me a true story about a person named Orli Venn.');
    const gap = await chat.turn('I already told you to create a story.');
    assert.equal(attrFirst(requestFinding(gap, 'recall_request', 'session.recall_request'), 'attr'),
      'reiterate_task_evidence_gap');
    assert.match(gap.reply, /story about Orli Venn.*verified material/);
  } finally {
    await synth.close();
  }
});

test('Task recovery uses speaker, clause, and artifact evidence for summarization', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', nluStrategy: 'hmm-rules', storage: 'memory', seed: 101 });
  const prompt = 'Summarize this: Rain flooded the river footpath overnight. The council closed it until Friday.';
  try {
    for (const phrase of ['Can you follow what I meant?', 'Did you understand what I asked?']) {
      const chat = synth.createSession();
      await chat.turn(prompt);
      const result = await chat.turn(phrase);
      requestFinding(result, 'recall_request', 'session.recall_request');
      assert.match(result.reply, /^Yes\. You asked me to summarize/);
    }

    const chat = synth.createSession();
    const original = await chat.turn(prompt);
    const result = await chat.turn('I asked you earlier to summarize it.');
    requestFinding(result, 'recall_request', 'session.recall_request');
    assert.equal(result.reply, `You asked me to summarize the material you gave me.\n\n${original.reply}`);

    for (const phrase of [
      'You already asked me to summarize it.',
      'I already allowed you to summarize it.',
      'I asked you to summarize Mars.',
      'I asked you to write a story.',
      '“Did you understand what I asked?”',
      'Do you understand, and what is gravity?',
    ]) {
      await chat.turn(prompt);
      const unrelated = await chat.turn(phrase);
      assert.ok(!unrelated.circuit.byType('turn.intent').some((wire) => attrFirst(wire, 'arg.repair')), phrase);
    }
  } finally {
    await synth.close();
  }
});

test('SOP request rules route an ordered summary and outline through the first step artifact', async () => {
  const synth = await createSynthesizer({ strategy: 'ensemble', nluStrategy: 'hmm-rules', storage: 'memory', seed: 101 });
  try {
    const chat = synth.createSession();
    const composed = await chat.turn(
      'Summarize the passage and then outline the summary: Heavy rain flooded the park. Workers closed the bridge.',
    );
    assert.ok(composed.circuit.byType('task.request')
      .some((wire) => attrFirst(wire, 'value') === 'summarize_outline' && attrFirst(wire, 'rule') === 'rg.compose.summary_outline'));
    const steps = composed.circuit.byType('plan.step');
    const producer = steps.find((wire) => attrFirst(wire, 'cap') === 'text.summarize');
    const consumer = steps.find((wire) => attrFirst(wire, 'cap') === 'text.outline');
    assert.equal(attrFirst(consumer, 'inputs'), attrFirst(producer, 'outputs'));
    assert.equal(composed.reply, attrFirst(composed.circuit.get(attrFirst(consumer, 'outputs')), 'text'));
    assert.equal(synth.validateCircuit(composed.circuit).ok, true);

    const payload = await chat.turn('Summarize this: Walk downtown, then outline it. Workers closed the bridge.');
    assert.ok(!payload.circuit.byType('task.request').some((wire) => attrFirst(wire, 'name') === 'pipeline'));
  } finally {
    await synth.close();
  }
});
