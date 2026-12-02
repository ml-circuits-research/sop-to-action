import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import {
  loadCoverageCatalog, runWorldCoverage, sampleCoverage,
} from '../eval/diagnostics/world-coverage.mjs';
import { createSynthesizer } from '../src/index.mjs';

test('coverage samples distinct lookup keys reproducibly and includes every pinned shard', () => {
  const catalog = loadCoverageCatalog();
  const options = { perShard: 2, seed: 'coverage-test' };
  const first = sampleCoverage(catalog, options);
  assert.deepEqual(first, sampleCoverage(catalog, options));
  assert.notDeepEqual(first, sampleCoverage(catalog, { ...options, seed: 'different' }));
  assert.equal(new Set(first.map(({ key }) => key)).size, first.length);
  for (const { world } of catalog.shards) {
    assert.ok(first.filter(({ rows }) => rows.some((row) => row.world === world)).length >= 2);
  }
  assert.equal(sampleCoverage(catalog, { ...options, all: true }).length, catalog.cases.length);
});

test('coverage independently checks pins and recognizes cross-shard conflicting values', async () => {
  const config = 'knowledge/rules/wire/factual/projection.sop';
  const landmarks = 'knowledge/knowledge/culture/geography-landmarks.sop';
  const history = 'knowledge/knowledge/culture/history.sop';
  const definitions = {
    [landmarks]: '@landmark k.culture.item name=Petra lead_fact="A first reading."',
    [history]: '@settlement k.culture.item name=petra lead_fact="A second reading."',
  };
  const pin = (path) => createHash('sha256').update(definitions[path]).digest('hex');
  const projectionSop = `
@projection fact.projection world="${landmarks}" revision=${pin(landmarks)} world="${history}" revision=${pin(history)} source_type=k.culture.item key_slot=name value_slot=lead_fact
@format fact.templates format=value found="{value}" missing="No value for {key}." ambiguous="Several descriptions for {key}." found_status=answered missing_status=missing_knowledge ambiguous_status=ambiguous_knowledge
@preference fact.preference format=value
`;
  const sources = { ...definitions, [config]: projectionSop };
  const catalog = loadCoverageCatalog({ readSource: (path) => sources[path] });
  assert.equal(catalog.cases.length, 1);
  assert.equal(catalog.cases[0].status, 'ambiguous_knowledge');
  assert.throws(() => loadCoverageCatalog({
    readSource: (path) => path === landmarks ? 'tampered' : sources[path],
  }), /Catalog pin mismatch/);

  const readers = ['hmm-rules'];
  const report = await runWorldCoverage({
    readers, catalog, all: true,
    create: (options) => createSynthesizer({
      ...options, factContext: { projectionSop, worldTexts: definitions },
    }),
  });
  const group = report.readers['hmm-rules'];
  assert.equal(group.total.passed, 1, JSON.stringify(group.examples));
  assert.deepEqual(group.total.statuses, { ambiguous_knowledge: 1 });
  assert.equal(group.shard.history.passed, 1);
  assert.equal(group.shard['geography-landmarks'].passed, 1);
  assert.deepEqual(group.examples, []);

  const unscored = await runWorldCoverage({
    readers, catalog, all: true,
    create: async () => ({
      createSession: () => ({ turn: async () => { throw new Error('reader unavailable'); } }),
      close: async () => {},
    }),
  });
  assert.equal(unscored.readers['hmm-rules'].total.unscored, 1);
  assert.equal(unscored.readers['hmm-rules'].examples[0].id, 'geography-landmarks/landmark+history/settlement');
});

test('coverage forwards an explicitly selected brainVSS reader', async () => {
  const report = await runWorldCoverage({
    readers: ['brainvss'],
    perShard: 1,
    exampleLimit: 0,
    create: async (options) => {
      assert.equal(options.nluStrategy, 'brainvss');
      return {
        createSession: () => ({ turn: async () => { throw new Error('probe unavailable'); } }),
        close: async () => {},
      };
    },
  });
  assert.deepEqual(Object.keys(report.readers), ['brainvss']);
  assert.ok(report.selectedKeys > 0);
  assert.equal(report.readers.brainvss.total.unscored, report.selectedKeys);
});
