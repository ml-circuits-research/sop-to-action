import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/runtime/program.mjs';

const records = parseSop([
  '@record.topic kb.record label="geology of Cedar Island" relation=description value="Cedar Island has exposed layers of sandstone. A band of shale crosses the western shore.\\n\\nA later section discusses erosion." source=fixture source_id="fixture:cedar-geology"',
  '@record.decoy kb.record label="Cedar Island" relation=description value="Cedar Island has a ferry terminal." source=fixture source_id="fixture:cedar"',
  '@record.language kb.record label="geology of Cedar Island in German" relation=description value="Cedar Island has exposed layers of sandstone." source=fixture source_id="fixture:misleading-language"',
  '@record.sentences kb.record label="geology of Cedar Island in two sentences" relation=description value="Cedar Island has exposed layers of sandstone." source=fixture source_id="fixture:misleading-count"',
  '@record.source kb.record label="geology of Cedar Island from Wikipedia" relation=description value="Cedar Island has exposed layers of sandstone." source=fixture source_id="fixture:misleading-source"',
].join('\n'));

test('a factual paragraph binds its full topic and supports revision through source-backed carry', async (t) => {
  const app = await createSynthesizer({ storage: 'memory', records });
  t.after(() => app.close());
  const session = app.createSession();
  const result = await session.turn('Write a paragraph about the geology of Cedar Island');
  assert.equal(result.meta.status, 'excerpt_found');
  assert.equal(result.reply, 'Cedar Island has exposed layers of sandstone. A band of shale crosses the western shore.');
  const [bound] = result.circuit.byType('plan.output_bound');
  assert.equal(attrFirst(bound, 'unit'), 'paragraph');
  assert.equal(attrFirst(bound, 'min'), '1');
  assert.equal(attrFirst(bound, 'max'), '1');
  const [subject] = result.circuit.byType('plan.description_subject');
  assert.equal(attrFirst(subject, 'label'), 'the geology of Cedar Island');
  const phrase = result.circuit.get(attrFirst(subject, 'phrase'));
  assert.ok(['sem.nominal_phrase', 'sem.tentative_nominal_phrase'].includes(phrase?.type));
  assert.equal(attrFirst(phrase, 'text'), 'the geology of Cedar Island');
  assert.deepEqual(result.circuit.byType('kb.record').map(({ id }) => id), ['record.topic']);
  const source = attrFirst(records[0], 'value');
  for (const span of result.circuit.byType('cnl.source_span')) {
    assert.equal(attrFirst(span, 'source'), 'record.topic');
    assert.equal(source.slice(Number(attrFirst(span, 'start')), Number(attrFirst(span, 'end'))), attrFirst(span, 'text'));
  }
  const [artifact] = result.circuit.byType('session.artifact');
  assert.equal(attrFirst(artifact, 'kind'), 'paragraph');
  assert.equal(attrFirst(artifact, 'text'), result.reply);

  const revised = await session.turn('Shorten it.');
  assert.equal(revised.meta.status, 'extract_found');
  assert.equal(revised.reply, 'Cedar Island has exposed layers of sandstone.');
  const latest = revised.circuit.byType('session.artifact').find(wire => attrFirst(wire, 'turn') === '2');
  assert.equal(attrFirst(latest, 'kind'), 'paragraph');
});

test('only a plain singular paragraph with a source-backed subject can deliver', async (t) => {
  const app = await createSynthesizer({ storage: 'memory', records });
  t.after(() => app.close());
  const session = app.createSession();
  for (const prompt of [
    'Write a long paragraph about geology of Cedar Island',
    'Create two paragraphs about geology of Cedar Island',
    'Draft a paragraph on geology of Cedar Island with citations',
    'Write a paragraph about geology of Cedar Island and its history',
    'Write a paragraph about geology of Cedar Island in two sentences',
    'Write a paragraph about geology of Cedar Island from Wikipedia',
  ]) {
    const result = await session.turn(prompt);
    assert.equal(result.meta.status, 'unsupported', prompt);
    assert.deepEqual(result.circuit.byType('tool.lookup'), [], prompt);
    assert.deepEqual(result.circuit.byType('session.artifact'), [], prompt);
  }
  const language = await session.turn('Write a paragraph about geology of Cedar Island in German');
  assert.equal(language.meta.status, 'unsupported');
  assert.equal(attrFirst(language.circuit.byType('ground.paragraph_subject')[0], 'text'), 'geology of Cedar Island in German');
  assert.deepEqual(language.circuit.byType('tool.lookup'), []);
  assert.deepEqual(language.circuit.byType('session.artifact'), []);

  const missing = await session.turn('Create one paragraph on climate of Cedar Island');
  assert.equal(missing.meta.status, 'missing');
  assert.equal(attrFirst(missing.circuit.byType('plan.description_subject')[0], 'label'), 'climate of Cedar Island');
  assert.deepEqual(missing.circuit.byType('session.artifact'), []);
});

const entityRoot = 'http://www.wikidata.org/entity/';
const placeEntity = entityRoot + 'Q900001';
const p31 = 'http://www.wikidata.org/prop/direct/P31';
const typedEdge = (id, subject, classId) => parseSop(
  `@${id} kb.edge subject="${subject}" predicate="${p31}" object="${entityRoot + classId}" source=wikidata5m source_id="fixture:${id}"`,
)[0];
const island = typedEdge('edge.island', placeEntity, 'Q23442');
const region = typedEdge('edge.region', placeEntity, 'Q82794');
const geographicTopic = parseSop('@record.geographic kb.record label="Geology in Cedar Island" relation=description value="Cedar Island exposes sandstone and shale." source=fixture source_id="fixture:geographic"')[0];
const geographicPrompt = 'Write a paragraph about geology in Cedar Island';

test('a geographically qualified topic needs both complete place evidence and its own description record', async () => {
  const alias = [placeEntity, 'Cedar Island', true];
  const otherEntity = entityRoot + 'Q900002';
  for (const [edges, aliases, expected] of [
    [[], [], 'unsupported'],
    [[island, region], [alias], 'excerpt_found'],
    [[island, typedEdge('edge.language', placeEntity, 'Q34770')], [alias], 'unsupported'],
    [[island, typedEdge('edge.other', otherEntity, 'Q23442')], [alias, [otherEntity, 'Cedar Island', true]], 'unsupported'],
  ]) {
    const app = await createSynthesizer({ storage: 'memory', records: [geographicTopic], edges, aliases });
    try {
      const result = await app.createSession().turn(geographicPrompt);
      assert.equal(result.meta.status, expected);
      if (expected === 'excerpt_found') {
        const [subject] = result.circuit.byType('plan.description_subject');
        const proof = result.circuit.get(attrFirst(subject, 'place'));
        assert.equal(proof?.type, 'ground.place_qualified');
        const location = result.circuit.get(attrFirst(proof, 'scope'));
        assert.equal(attrFirst(location, 'phrase'), attrFirst(subject, 'phrase'));
        const place = result.circuit.get(attrFirst(location, 'argument'));
        assert.equal(attrFirst(place, 'text'), 'Cedar Island');
        assert.deepEqual(result.circuit.byType('kb.edge').map(({ id }) => id).sort(), ['edge.island', 'edge.region']);
        assert.deepEqual(result.circuit.byType('kb.record').map(({ id }) => id), ['record.geographic']);
        assert.equal(result.reply, 'Cedar Island exposes sandstone and shale.');
        const quoted = await app.createSession().turn('Write a paragraph about "geology in Cedar Island"');
        assert.equal(quoted.meta.status, 'unsupported');
        assert.deepEqual(quoted.circuit.byType('tool.lookup'), []);
      } else {
        assert.deepEqual(result.circuit.byType('tool.lookup'), []);
        assert.deepEqual(result.circuit.byType('ground.place_qualified'), []);
      }
    } finally {
      await app.close();
    }
  }
});
