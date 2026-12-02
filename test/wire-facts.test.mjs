import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { Circuit } from '../src/core/circuit.mjs';
import { factWireSemantics, loadFactContext, projectFactWorld } from '../src/core/fact-wires.mjs';
import { graphRulePrimitive, loadGraphRules, runGraphProgram } from '../src/core/graph-rules.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrFirst, attrValues, formatSop, parseSop, writeVal } from '../src/core/sop.mjs';
import { replayWaves } from '../src/core/wave-executor.mjs';
import { executeWireStage, loadWireStages } from '../src/core/wire-stages.mjs';
import { runWireTurn } from '../src/strategies/wire.mjs';

const rules = new URL('../knowledge/rules/wire/factual/', import.meta.url);
const factRules = parseSop(readFileSync(new URL('projection.sop', rules), 'utf8'));
const [catalog, templates] = factRules;
const projection = { ...catalog, attrs: { ...catalog.attrs, world: catalog.attrs.world.slice(0, 1),
  revision: catalog.attrs.revision.slice(0, 1) } };
const geography = attrFirst(projection, 'world');
const readWorld = (world) => readFileSync(new URL(`../${world}`, import.meta.url), 'utf8');
const source = readWorld(geography);
const digest = (text) => createHash('sha256').update(text).digest('hex');
const stage = loadWireStages(new URL('stages.sop', rules)).get('fact_question');
const registry = new Map([...factWireSemantics, ['exec.graph', graphRulePrimitive(loadGraphRules(new URL('question.sop', rules)))]]);
const schemas = new Map([['factual_answer', new SchemaValidator([
  fileURLToPath(new URL('../schemas/w.s2a.fact-wire.schema.sop', import.meta.url)),
])]]);

function ask(key, world = source, view = projection, extra = []) {
  const syntax = parseSop(`
@question syntax.clause form=interrogative verb=is subject=$target complement=$wh
@target syntax.nominal head=${writeVal(key, 'string')}
@wh syntax.nominal head=what
`);
  const snapshot = projectFactWorld(world, view);
  const run = executeWireStage([...syntax, view, snapshot, templates, ...extra], stage, registry, { schemas });
  assert.equal(run.status, 'quiescent');
  assert.deepEqual(replayWaves(run.initial, run.waves), run.wires);
  const answer = run.outputs.find((wire) => wire.type === 'fact.answer');
  const result = run.outputs.find((wire) => wire.id === attrFirst(answer, 'from'));
  return { answer, result };
}

test('One factual form answers two catalog entities with original wire provenance', () => {
  for (const [entity, id] of [['Petra', 'k.cul.petra'], ['Iceland', 'k.cul.iceland']]) {
    const distractor = parseSop(`@distractor k.culture.item name=${writeVal(entity, 'string')} lead_fact="Not admitted in the world."`);
    const { answer, result } = ask(entity, source, projection, distractor);
    assert.equal(attrFirst(result, 'original'), id);
    assert.equal(attrFirst(result, 'revision'), attrFirst(projection, 'revision'));
    assert.equal(attrFirst(result, 'result'), 'found');
    assert.equal(attrFirst(answer, 'text'), attrFirst(parseSop(source).find((wire) => wire.id === id), 'lead_fact'));
  }
});

test('Changing the admitted fact changes the answer; missing knowledge abstains', () => {
  const rows = parseSop(source).map((wire) => wire.id === 'k.cul.petra'
    ? { ...wire, attrs: { ...wire.attrs, lead_fact: [writeVal('An intervention value.', 'string')] } }
    : wire);
  const world = formatSop(rows);
  assert.throws(() => projectFactWorld(world, projection), /digest does not match/);
  const revision = createHash('sha256').update(world).digest('hex');
  const view = { ...projection, attrs: { ...projection.attrs, revision: [revision] } };
  assert.equal(attrFirst(ask('Petra', world, view).answer, 'text'), 'An intervention value.');
  const absent = ask('Atlantis');
  assert.equal(attrFirst(absent.result, 'result'), 'missing');
  assert.equal(attrFirst(absent.result, 'original'), undefined);
  assert.match(attrFirst(absent.answer, 'text'), /no fact about Atlantis/);
});

test('Previously frozen factual requests can invoke without a phrase variant', () => {
  const input = parseSop(`
@request fact.request projection=$view snapshot=$snapshot key="Petra"
@job fact.job request=$request step=$step
@step plan.step outputs=$artifact
@format wire.state_selected key=fact_format value=value
@templates fact.templates format=value
`);
  const { wires } = runGraphProgram(input, loadGraphRules(new URL('public-invoke.sop', rules)));
  const queries = wires.filter((wire) => wire.type === 'fact.query');
  assert.equal(queries.length, 1);
  assert.equal(attrFirst(queries[0], 'key'), 'Petra');
  assert.equal(attrFirst(queries[0], 'variant'), undefined);
});

test('Public wire resumes a frozen key-only fact plan with its admitted format and source', async () => {
  const { createSynthesizer } = await import('../src/index.mjs');
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory' });
  try {
    const context = loadFactContext({ format: 'sentence' });
    const snapshot = context.find((wire) => wire.type === 'fact.snapshot');
    const projection = attrFirst(snapshot, 'projection');
    const frozen = Circuit.fromSop(`
@turn.raw wire.raw text="What is Petra?"
@q syntax.clause form=interrogative verb="is" subject=$entity complement=$wh
@entity syntax.nominal head="Petra"
@wh syntax.nominal head="What"
@request fact.request source=$q projection=$${projection} snapshot=$${snapshot.id} key=Petra
@intent turn.intent kind=ask_question source=q
@goal plan.goal kind=answer_question mode=ask_question status=solving artifact=answer intents=$intent steps=$step
@step plan.step cap=fact.query order=1 level=primitive status=executable requires=retrieve_fact serves_intent=$intent inputs=$${snapshot.id} outputs=$artifact
@job fact.job request=$request step=$step
@artifact wire.slot
@reply1 wire.slot
@answer wire.answer goal=$goal artifact=$artifact move=artifact result=answered
@stage.plan_to_invocation.entry exec.graph stage=plan_to_invocation rule_world=invoke.sop interface=graph_rewrite input=$step input=$job input=$request input=$answer ${context.map(({ id }) => `input=$${id}`).join(' ')}
${formatSop(context)}
`);
    const resumed = runWireTurn(frozen, { fromStage: 'plan_to_invocation', schemaValidator: synth.schemaValidator });
    const [query] = resumed.circuit.byType('fact.query');
    const [result] = resumed.circuit.byType('fact.result');
    const [publish] = resumed.circuit.byType('fact.publish');
    const value = attrFirst(parseSop(source).find(({ id }) => id === 'k.cul.petra'), 'lead_fact');
    assert.equal(resumed.status, 'answered');
    assert.equal(attrFirst(query, 'key'), 'Petra');
    assert.equal(attrFirst(query, 'variant'), undefined);
    assert.equal(attrFirst(result, 'original'), 'k.cul.petra');
    assert.equal(attrFirst(result, 'world'), geography);
    assert.ok(attrValues(publish, 'input').includes('cnl.sentence'));
    assert.equal(attrFirst(resumed.circuit.get('reply1'), 'text'),
      `The catalog records the following description for Petra. ${value}`);
    assert.ok(resumed.stages.every(({ proof }) => proof.replayEqual));
  } finally {
    await synth.close();
  }
});

test('Public default chat reads the admitted world and follows an explicit format profile', async () => {
  const { createSynthesizer } = await import('../src/index.mjs');
  const options = { nluStrategy: 'hmm-rules', storage: 'memory' };
  const baseline = await createSynthesizer(options);
  const modifiedRows = parseSop(source).map((wire) => wire.id === 'k.cul.petra'
    ? { ...wire, attrs: { ...wire.attrs, lead_fact: [writeVal('This is an intervention value.', 'string')] } }
    : wire);
  const worldText = formatSop(modifiedRows);
  const revision = createHash('sha256').update(worldText).digest('hex');
  const legacySop = formatSop(factRules.map((wire) => wire === catalog
    ? { ...projection, attrs: { ...projection.attrs, revision: [revision] } } : wire));
  assert.equal(attrFirst(loadFactContext({ projectionSop: legacySop, worldText }).at(-1), 'revision'), revision);
  assert.deepEqual(loadFactContext({ worldText: source }).at(-1), loadFactContext().at(-1));
  const projectionSop = formatSop(factRules.map((wire) => wire === catalog
    ? { ...catalog, attrs: { ...catalog.attrs, revision: [revision, ...catalog.attrs.revision.slice(1)] } } : wire));
  const profileOnly = await createSynthesizer({ ...options, factContext: { format: 'sentence' } });
  const changed = await createSynthesizer({ ...options,
    factContext: { worldTexts: { [geography]: worldText }, projectionSop, format: 'sentence' } });
  try {
    for (const [entity, id] of [['Petra', 'k.cul.petra'], ['Iceland', 'k.cul.iceland']]) {
      const run = await baseline.createSession().turn(`What is ${entity}?`);
      assert.equal(run.meta.status, 'answered');
      assert.equal(attrFirst(run.circuit.byType('fact.result')[0], 'original'), id);
      assert.equal(run.reply, attrFirst(parseSop(source).find((wire) => wire.id === id), 'lead_fact'));
      assert.equal(baseline.validateCircuit(run.circuit).ok, true);
    }
    const absent = await baseline.createSession().turn('What is Atlantis?');
    assert.equal(absent.meta.status, 'missing_knowledge');
    assert.equal(attrFirst(absent.circuit.byType('fact.result')[0], 'original'), undefined);
    assert.match(absent.reply, /no fact about Atlantis/);

    const plainPetra = await baseline.createSession().turn('What is Petra?');
    const profiledPetra = await profileOnly.createSession().turn('What is Petra?');
    assert.equal(profiledPetra.reply, `The catalog records the following description for Petra. ${plainPetra.reply}`);
    assert.equal(attrFirst(profiledPetra.circuit.byType('fact.result')[0], 'revision'),
      attrFirst(plainPetra.circuit.byType('fact.result')[0], 'revision'));

    const intervention = await changed.createSession().turn('What is Petra?');
    assert.equal(intervention.meta.status, 'answered');
    assert.equal(intervention.reply, 'The catalog records the following description for Petra. This is an intervention value.');
    assert.equal(attrFirst(intervention.circuit.byType('fact.result')[0], 'revision'), revision);
    const baselineDNA = await profileOnly.createSession().turn('What is DNA?');
    const unchangedDNA = await changed.createSession().turn('What is DNA?');
    assert.equal(baselineDNA.meta.status, 'answered');
    assert.equal(unchangedDNA.reply, baselineDNA.reply);
    assert.equal(attrFirst(unchangedDNA.circuit.byType('fact.result')[0], 'revision'),
      attrFirst(baselineDNA.circuit.byType('fact.result')[0], 'revision'));
    const selection = intervention.meta.wireStages.flatMap(({ waves }) => waves).flatMap(({ firings }) => firings)
      .flatMap(({ evidence }) => evidence || []).find(({ rule }) => rule === 'wire.fact.invoke.preferred_format');
    assert.ok(selection?.witnesses.includes('cnl.sentence'));
    assert.equal(attrFirst(intervention.circuit.get('pref.fact_default'), 'format'), 'sentence');
  } finally {
    await Promise.all([baseline.close(), profileOnly.close(), changed.close()]);
  }
});


test('Public factual turns use all shards and follow syntax, planning, query and realization', async () => {
  const { createSynthesizer } = await import('../src/index.mjs');
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory' });
  const examples = [
    ['What is Impressionism?', 'arts-literature', 'k.cul.impressionism'],
    ['Who was Ada Lovelace?', 'biographies', 'k.cul.ada_lovelace'],
    ['What is the Colosseum?', 'geography-landmarks', 'k.cul.colosseum'],
    ['What is the Roman Empire?', 'history', 'k.cul.roman_empire'],
    ['What is a Transistor?', 'inventions', 'k.cul.transistor'],
    ['What is a Coral Reef?', 'nature-everyday', 'k.cul.coral_reef'],
    ['What is Stoicism?', 'philosophy-society', 'k.cul.stoicism'],
    ['What is Quantum Mechanics?', 'science', 'k.cul.quantum_mechanics'],
  ];
  try {
    for (const [question, shard, original] of examples) {
      const world = `knowledge/knowledge/culture/${shard}.sop`;
      const raw = readWorld(world);
      const value = attrFirst(parseSop(raw).find((wire) => wire.id === original), 'lead_fact');
      const turn = await synth.createSession().turn(question);
      assert.ok(value, question);
      assert.equal(turn.meta.status, 'answered', question);
      assert.equal(turn.reply, value, question);
      const [result] = turn.circuit.byType('fact.result');
      const [record] = parseSop(attrFirst(result, 'evidence'));
      assert.equal(attrFirst(record, 'original'), original);
      assert.equal(attrFirst(record, 'world'), world);
      assert.equal(attrFirst(record, 'revision'), digest(raw));
      assert.equal(attrFirst(record, 'value'), value);
      assert.equal(attrFirst(turn.circuit.byType('plan.step')[0], 'cap'), 'fact.query');
      for (const type of ['fact.request', 'fact.query', 'fact.publish', 'chat.reply']) {
        assert.equal(turn.circuit.byType(type).length, 1, `${question} (${type})`);
      }
      assert.equal(synth.validateCircuit(turn.circuit).ok, true, question);
    }
    for (const question of ['What is not Petra?', 'Who was not Ada Lovelace?',
      'What is Petra? Who was Ada Lovelace?']) {
      const turn = await synth.createSession().turn(question);
      assert.equal(turn.meta.status, 'unsupported', question);
      assert.equal(turn.circuit.byType('fact.query').length, 0, question);
    }
  } finally {
    await synth.close();
  }
});

test('Factual requests compose complete syntax and keep negated or unattached qualifiers out', async () => {
  const { createSynthesizer } = await import('../src/index.mjs');
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory' });
  const examples = [
    ['What is the Great Wall of China?', 'Great Wall of China', 'k.cul.great_wall_of_china'],
    ['What is general relativity?', 'general relativity', 'k.cul.general_relativity'],
    ['What is 3D printing?', '3D printing', 'k.cul.3d_printing'],
    ['What is General relativity?', 'General relativity', 'k.cul.general_relativity'],
  ];
  try {
    for (const [question, key, original] of examples) {
      const turn = await synth.createSession().turn(question);
      assert.equal(turn.meta.status, 'answered', question);
      assert.equal(attrFirst(turn.circuit.byType('fact.result')[0], 'key'), key, question);
      assert.equal(attrFirst(turn.circuit.byType('fact.result')[0], 'original'), original, question);
    }
    const qualified = await synth.createSession().turn('What is a blue transistor?');
    assert.equal(qualified.meta.status, 'missing_knowledge');
    assert.equal(attrFirst(qualified.circuit.byType('fact.result')[0], 'key'), 'blue transistor');
    const trailing = await synth.createSession().turn('What is Petra today?');
    assert.equal(trailing.meta.status, 'missing_knowledge');
    assert.equal(attrFirst(trailing.circuit.byType('fact.result')[0], 'key'), 'Petra today');
    for (const question of ['What is Petra in Jordan?', '"What is Petra?"', 'What is Petra, today?']) {
      const turn = await synth.createSession().turn(question);
      assert.equal(turn.meta.status, 'unsupported', question);
      assert.equal(turn.circuit.byType('fact.query').length, 0, question);
    }
  } finally {
    await synth.close();
  }
});

test('Delivered factual content can feed an ordinary outline after an intervening miss', async () => {
  const { createSynthesizer } = await import('../src/index.mjs');
  const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', storage: 'memory' });
  try {
    const chat = synth.createSession();
    const fact = await chat.turn('What is Petra?');
    assert.equal(fact.meta.status, 'answered');
    const delivered = chat.session.lastArtifact;
    assert.equal(delivered.text, fact.reply);
    assert.equal(delivered.kind, 'fact_answer');
    assert.equal(attrFirst(fact.circuit.get(delivered.sourceWire), 'source_wire'), 'k.cul.petra');
    assert.equal((await chat.turn('What is Atlantis?')).meta.status, 'missing_knowledge');
    assert.deepEqual(chat.session.lastArtifact, delivered);
    const outline = await chat.turn('Outline that.');
    assert.equal(outline.meta.status, 'answered');
    const [step] = outline.circuit.byType('plan.step');
    assert.equal(attrFirst(step, 'cap'), 'text.outline');
    const prior = outline.circuit.get(attrFirst(step, 'inputs'));
    assert.equal(attrFirst(prior, 'origin'), 'prior');
    assert.equal(attrFirst(prior, 'text'), fact.reply);
    assert.equal(attrFirst(prior, 'source_wire'), delivered.sourceWire);
    assert.equal(attrFirst(prior, 'source_shard'), geography);
  } finally {
    await synth.close();
  }
});

test('Pinned multi-shard snapshots reject stale overrides and preserve every matching source', async () => {
  const { createSynthesizer } = await import('../src/index.mjs');
  const [first, second] = attrValues(catalog, 'world');
  const firstText = '@row k.culture.item name="Signal" lead_fact="First reading."'
    + '\n@anchor k.culture.item name="Anchor" lead_fact="An independent answer."';
  const secondText = '@row k.culture.item name="signal" lead_fact="Conflicting reading."';
  const third = attrValues(catalog, 'world')[2];
  const thirdText = '@row k.culture.item name="signal" lead_fact="First reading."';
  const worldTexts = { [first]: firstText, [second]: secondText, [third]: thirdText };
  const pins = [digest(firstText), digest(secondText), digest(thirdText)];
  const config = ({ conflict = true } = {}) => {
    const worlds = conflict ? [first, second, third] : [first, third];
    return {
      projectionSop: formatSop(factRules.map((wire) => wire === catalog ? {
        ...wire, attrs: { ...wire.attrs, world: worlds.map((world) => writeVal(world, 'string')),
          revision: worlds.map((world) => digest(worldTexts[world])) },
      } : wire)),
      worldTexts: Object.fromEntries(worlds.map((world) => [world, worldTexts[world]])),
    };
  };
  assert.throws(() => loadFactContext({ ...config(), worldTexts: { ...worldTexts, [second]: firstText } }),
    /digest does not match/);
  const options = { nluStrategy: 'hmm-rules', storage: 'memory' };
  const conflicting = await createSynthesizer({ ...options, factContext: config() });
  const corroborating = await createSynthesizer({ ...options, factContext: config({ conflict: false }) });
  try {
    const chat = conflicting.createSession();
    const anchor = await chat.turn('What is Anchor?');
    assert.equal(anchor.meta.status, 'answered');
    const delivered = chat.session.lastArtifact;
    assert.equal(delivered.text, anchor.reply);
    const ambiguous = await chat.turn('What is Signal?');
    assert.deepEqual(chat.session.lastArtifact, delivered);
    assert.equal(ambiguous.meta.status, 'ambiguous_knowledge');
    assert.match(ambiguous.reply, /more than one description for Signal/);
    const [result] = ambiguous.circuit.byType('fact.result');
    assert.equal(attrFirst(result, 'value'), undefined);
    assert.equal(attrFirst(result, 'world'), undefined);
    const evidence = parseSop(attrFirst(result, 'evidence'));
    assert.deepEqual(evidence.map((wire) => [attrFirst(wire, 'world'), attrFirst(wire, 'revision'),
      attrFirst(wire, 'original'), attrFirst(wire, 'value')]), [
      [first, pins[0], 'row', 'First reading.'],
      [second, pins[1], 'row', 'Conflicting reading.'],
      [third, pins[2], 'row', 'First reading.'],
    ]);

    const corroborated = await corroborating.createSession().turn('What is Signal?');
    assert.equal(corroborated.meta.status, 'answered');
    assert.equal(corroborated.reply, 'First reading.');
    const [agreed] = corroborated.circuit.byType('fact.result');
    assert.equal(attrFirst(agreed, 'world'), undefined);
    assert.equal(parseSop(attrFirst(agreed, 'evidence')).length, 2);
  } finally {
    await Promise.all([conflicting.close(), corroborating.close()]);
  }
});
