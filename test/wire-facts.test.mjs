import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { factWireSemantics, projectFactWorld } from '../src/core/fact-wires.mjs';
import { graphRulePrimitive, loadGraphRules } from '../src/core/graph-rules.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrFirst, formatSop, parseSop, writeVal } from '../src/core/sop.mjs';
import { replayWaves } from '../src/core/wave-executor.mjs';
import { executeWireStage, loadWireStages } from '../src/core/wire-stages.mjs';

const rules = new URL('../knowledge/rules/wire/factual/', import.meta.url);
const [projection, templates] = parseSop(readFileSync(new URL('projection.sop', rules), 'utf8'));
const source = readFileSync(new URL(`../${attrFirst(projection, 'world')}`, import.meta.url), 'utf8');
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

test('Public default chat reads the admitted world and follows an explicit format profile', async () => {
  const { createSynthesizer } = await import('../src/index.mjs');
  const options = { nluStrategy: 'hmm-rules', storage: 'memory' };
  const baseline = await createSynthesizer(options);
  const modifiedRows = parseSop(source).map((wire) => wire.id === 'k.cul.petra'
    ? { ...wire, attrs: { ...wire.attrs, lead_fact: [writeVal('This is an intervention value.', 'string')] } }
    : wire);
  const worldText = formatSop(modifiedRows);
  const revision = createHash('sha256').update(worldText).digest('hex');
  const projectionSop = formatSop(parseSop(readFileSync(new URL('projection.sop', rules), 'utf8')).map((wire) =>
    wire.type === 'fact.projection' ? { ...wire, attrs: { ...wire.attrs, revision: [revision] } } : wire));
  const profileOnly = await createSynthesizer({ ...options, factContext: { format: 'sentence' } });
  const changed = await createSynthesizer({ ...options, factContext: { worldText, projectionSop, format: 'sentence' } });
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
    const selection = intervention.meta.wireStages.flatMap(({ waves }) => waves).flatMap(({ firings }) => firings)
      .flatMap(({ evidence }) => evidence || []).find(({ rule }) => rule === 'wire.fact.invoke.preferred_format');
    assert.ok(selection?.witnesses.includes('cnl.sentence'));
    assert.equal(attrFirst(intervention.circuit.get('pref.fact_default'), 'format'), 'sentence');
  } finally {
    await Promise.all([baseline.close(), profileOnly.close(), changed.close()]);
  }
});
