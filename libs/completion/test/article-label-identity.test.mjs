import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { compileWireProgram, createSynthesizer } from '../../../src/runtime/program.mjs';
import { checkLabelIdentity } from '../src/label-identity.mjs';
import { buildBrowser } from '../../../tools/knowledge/build-browser.mjs';

const ns = 'http://www.wikidata.org/entity/';
const labels = [
  ['The Star Map', 1], ['Star Map', 1],
  ['the atlas', 2], ['atlas', 3],
  ['the crane', 4], ['crane', 4], ['crane', 5],
  ['the chart', 6], ['the lamp', 7], ['lamp', 7],
  ['The Who', 8], ['Who', 9],
];
const sourceRows = [
  ['Star Map', 'A chart shows the stars. It identifies constellations.'],
  ['atlas', 'A competing atlas entry.'],
  ['crane', 'A competing crane entry.'],
  ['chart', 'A chart is a visual representation.'],
  ['Lamp', 'The stripped title must not take precedence.'],
  ['The Lamp', 'The exact article-bearing title takes precedence.'],
  ['Who', 'The short name must not be substituted.'],
  ['Compass', 'A navigational instrument.'],
].map(([label, value], index) => `@simplewiki.${index} kb.record source=simplewiki source_id="fixture:${index}" relation=description label=${JSON.stringify(label)} value=${JSON.stringify(value)}`);

function request(label, { bounded = false, quoted = false, imperative = false } = {}) {
  const [article, ...title] = label.split(' ');
  const target = '@target syntax.nominal dependent=' + JSON.stringify(article)
    + title.slice(0, -1).map(word => ' dependent=' + JSON.stringify(word)).join('')
    + ' head=' + JSON.stringify(title.at(-1));
  const surface = quoted ? JSON.stringify(label) : label;
  if (bounded) return [
    'Write a one-sentence description of ' + surface + '.',
    [target, '@clause syntax.clause form=imperative verb="Write" complement=$object',
      '@object syntax.nominal dependent="a" dependent="one" dependent="sentence" head="description"',
      '@of syntax.relation from=$object to=$target marker="of"'].join('\n'),
  ];
  if (imperative) return ['Describe ' + surface + '.', [target,
    '@clause syntax.clause form=imperative verb="Describe" complement=$target'].join('\n')];
  return ['What is ' + surface + '?', [target, '@wh syntax.nominal head="What"',
    '@clause syntax.clause form=interrogative verb="is" subject=$target complement=$wh'].join('\n')];
}

async function sqliteFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'sop-article-identity-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'graph.sqlite');
  const articles = join(directory, 'descriptions.gz');
  writeFileSync(articles, gzipSync(sourceRows.join('\n')));
  writeFileSync(join(directory, 'w3c_rdf.sop.gz'), gzipSync(
    [...new Set(labels.map(([, id]) => id))].map(id =>
      `@w3c_rdf.${id} kb.edge subject="${ns}Q${id}" predicate="urn:fixture:predicate" object="urn:fixture:object" source=w3c_rdf source_id="fixture:edge:${id}"`).join('\n'),
  ));
  writeFileSync(join(directory, 'w3c_rdf.labels.sop.gz'), gzipSync(labels.map(([text, id], index) =>
    `@w3c_rdf.label.${index} kb.label term="${ns}Q${id}" text=${JSON.stringify(text)} source=w3c_rdf source_id="${ns}Q${id}"`).join('\n')));
  await buildBrowser({ path, inputs: directory, articles, sources: ['w3c_rdf'] });
  return { storage: 'sqlite', sqlitePath: path };
}

for (const storage of ['memory', 'sqlite']) {
  test(`article identity observes both labels and preserves literal precedence in ${storage}`, async (t) => {
    const fixture = storage === 'sqlite' ? await sqliteFixture(t) : { storage, records: parseSop(sourceRows.join('\n')),
      aliases: labels.map(([label, id]) => [ns + 'Q' + id, label]) };
    const app = await createSynthesizer({ nluReader: { name: 'controlled' }, ...fixture });
    t.after(() => app.close());
    for (const [label, options, observed, counts, wanted, planned] of [
      ['The Star Map', {}, 'same', ['1', '1'], 'found', 1],
      ['The Star Map', { imperative: true }, 'same', ['1', '1'], 'found', 1],
      ['The Star Map', { bounded: true }, 'same', ['1', '1'], 'excerpt_found', 1],
      ['the atlas', {}, 'different', ['1', '1'], 'missing', 0],
      ['the atlas', { bounded: true }, 'different', ['1', '1'], 'missing', 0],
      ['the crane', {}, 'ambiguous', ['1', '2'], 'missing', 0],
      ['the chart', {}, 'unobserved', ['1', '0'], 'found', 1],
      ['the chart', { bounded: true }, 'unobserved', ['1', '0'], 'excerpt_found', 1],
      ['the compass', {}, 'unobserved', ['0', '0'], 'found', 1],
      ['The Compass', {}, 'unobserved', ['0', '0'], 'missing', 0],
      ['The Lamp', {}, 'same', ['1', '1'], 'found', 1],
      ['The Who', {}, 'different', ['1', '1'], 'missing', 0],
      ['The Star Map', { quoted: true }, undefined, [], 'missing', 0],
    ]) {
      const [text, syntaxSopOverride] = request(label, options);
      const result = await app.createSession().turn(text, { syntaxSopOverride });
      assert.equal(result.meta.status, wanted, text);
      const [identity] = result.circuit.byType('graph.label_identity_result');
      assert.equal(attrFirst(identity, 'status'), observed, text);
      if (identity) assert.deepEqual([attrFirst(identity, 'literal_count'), attrFirst(identity, 'alternate_count')], counts, text);
      const choices = result.circuit.byType('plan.label_choice');
      assert.equal(choices.length, planned, text);
      if (label === 'The Lamp') assert.equal(result.reply, 'The exact article-bearing title takes precedence.');
      if (planned) {
        assert.equal(attrFirst(choices[0], 'identity'), identity.id, text);
        for (const step of ['exact', 'fallback']) {
          const lookup = result.circuit.byType('tool.lookup').find(wire =>
            attrFirst(wire, 'input') === attrFirst(choices[0], step));
          const receipt = result.circuit.get('receipt.' + lookup.id);
          assert.ok(attrValues(receipt, 'writes').some(id => result.circuit.get(id)?.type === 'tool.result'));
        }
      }
    }
  });
}

test('unavailable and over-budget graph identity observations publish no cardinalities', () => {
  const [policy, query] = parseSop([
    '@policy graph.label_identity_policy namespace="http://www.wikidata.org/entity/" max_chars=8',
    '@query graph.label_identity_query input=$policy literal="the map" alternate="map"',
  ].join('\n'));
  const absent = checkLabelIdentity(null, [policy], query).add[0];
  assert.equal(attrFirst(absent, 'status'), 'unavailable');
  assert.equal(attrFirst(absent, 'literal_count'), undefined);
  const [longQuery] = parseSop('@query graph.label_identity_query input=$policy literal="the extra long map" alternate="map"');
  const limited = checkLabelIdentity({
    graphAvailable: true,
    resolve() { assert.fail('the oversized pair should not query storage'); },
  }, [policy], longQuery).add[0];
  assert.equal(attrFirst(limited, 'status'), 'limited');
  assert.equal(attrFirst(limited, 'alternate_count'), undefined);
});

test('an ambiguous encyclopedia alias does not block an ordinary indefinite noun sense', async (t) => {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'controlled' },
    records: parseSop('@kind.cat kb.record source=wordnet31 source_id="fixture:cat" relation=kind_definition label="cat" value="A domesticated feline."'),
    aliases: [[ns + 'Q200', 'a cat'], [ns + 'Q300', 'cat'], [ns + 'Q301', 'cat']],
  });
  t.after(() => app.close());
  const [text, syntaxSopOverride] = request('a cat');
  const result = await app.createSession().turn(text, { syntaxSopOverride });
  assert.equal(result.reply, 'A domesticated feline.');
  assert.equal(result.circuit.byType('graph.label_identity_result').length, 0);
  assert.equal(result.circuit.byType('graph.label_identity_query').length, 0);
});

test('a refinement fixture cannot substitute status text for paired identity evidence', () => {
  const { validator, program: [{ stage, registry, limits, defaults }] } = compileWireProgram(null, 'plan_refinement');
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const base = [
    '@clause syntax.clause form=imperative verb="Describe" complement=$target',
    '@target syntax.nominal dependent="the" head="map"',
    '@goal plan.goal source=$clause relation=description label="the map"',
    '@alt plan.label_alternative goal=$goal nominal=$target article="the" label="map"',
    '@article.identity graph.label_identity_policy namespace="http://www.wikidata.org/entity/" max_chars=256',
    '@pair graph.label_identity_query input=$article.identity literal="the map" alternate="map"',
  ].join('\n');
  const result = '@identity graph.label_identity_result query=$pair ';
  const run = extra => executeWireStage([...parseSop(base + '\n' + extra), ...defaults], stage, registry,
    { schemas, ...limits }).outputs;
  for (const trusted of [
    'status=unobserved literal_count=0 alternate_count=0',
    'status=unobserved literal_count=0 alternate_count=1 alternate_term="' + ns + 'Q1"',
    'status=unobserved literal_count=1 alternate_count=0 literal_term="' + ns + 'Q1"',
    'status=unavailable',
  ]) assert.equal(run(result + trusted).filter(wire => wire.type === 'plan.label_choice').length, 1, trusted);
  for (const forged of [
    'status=unobserved',
    'status=unobserved literal_count=0 alternate_count=1',
    'status=unobserved literal_count=0 alternate_count=1 alternate_term="urn:unrelated:entity"',
    'status=unobserved literal_count=0 alternate_count=2',
    'status=unobserved literal_count=1 alternate_count=1 literal_term="' + ns + 'Q1" alternate_term="' + ns + 'Q2"',
    'status=unavailable literal_count=0',
    'status=unobserved literal_count=0 alternate_count=0\n@other graph.label_identity_result query=$pair status=ambiguous',
    'status=unobserved literal_count=0 alternate_count=0\n@second graph.label_identity_query input=$article.identity literal="the map" alternate="map"',
  ]) {
    const outputs = run(result + forged);
    assert.deepEqual(outputs.filter(wire => wire.type === 'plan.step').map(wire => attrFirst(wire, 'label')), ['the map']);
    assert.equal(outputs.filter(wire => wire.type === 'plan.label_choice').length, 0, forged);
  }
  const crossed = run([
    '@unrelated graph.label_identity_query input=$article.identity literal="the atlas" alternate="atlas"',
    '@wrong graph.label_identity_result query=$unrelated status=unobserved literal_count=0 alternate_count=0',
  ].join('\n'));
  assert.deepEqual(crossed.filter(wire => wire.type === 'plan.step').map(wire => attrFirst(wire, 'label')), ['the map']);
});
