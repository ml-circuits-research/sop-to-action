import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, formatSop } from '../../src/core/sop.mjs';
import { loadCapabilities, projectCandidates } from './project.mjs';

const catalog = loadCapabilities();
const request = 'check-rank';

function ranking() {
  return {
    descriptorDigest: catalog.digest,
    versions: { sqlite: '3.45.1' },
    model: {
      repo: 'sentence-transformers/all-MiniLM-L6-v2',
      revision: 'a'.repeat(40),
      files: [{ name: 'model.onnx', sha256: 'b'.repeat(64) }, { name: 'tokenizer.json', sha256: 'c'.repeat(64) }],
    },
    methods: {
      dense: { rows: [{ id: request, prompt: 'private synthetic prompt', ranks: [{ id: 'compare', score: -0.2 }] }] },
      bm25: { rows: [{ id: request, ranks: [{ id: 'arithmetic', score: 0.7 }, { id: 'sequence', score: 0 }] }] },
    },
  };
}

test('closed capability inventory rejects unknown slots, untyped data and repeated IDs', () => {
  assert.equal(catalog.wires.length, 7);
  for (const [wire, error] of [
    ['@cap retrieval.capability title="Title" text="Detail" execute=yes', /Invalid retrieval wire/u],
    ['@cap retrieval.capability title=Title text="Detail"', /Invalid retrieval wire/u],
    ['@cap retrieval.capability title="Title"', /Invalid retrieval wire/u],
    ['@cap retrieval.capability title="Title" text="Detail"\n@cap retrieval.capability title="Other" text="Text"', /inventory/u],
  ]) assert.throws(() => loadCapabilities(wire), error);
});

test('projection preserves observed ranks, binds catalog capability references and excludes prompt text', () => {
  const report = ranking();
  const output = projectCandidates(report, request, catalog);
  assert.deepEqual(output.map((wire) => ['method', 'rank', 'capability', 'score'].map((field) => attrFirst(wire, field))), [
    ['bm25', '1', 'arithmetic', '0.7'], ['bm25', '2', 'sequence', '0'], ['dense', '1', 'compare', '-0.2'],
  ]);
  assert.ok(output.every((wire) => wire.type === 'retrieval.candidate' && attrFirst(wire, 'request') === request
    && attrFirst(wire, 'catalog') === catalog.digest));
  assert.equal(attrFirst(output[0], 'model'), 'sqlite-fts5-porter-unicode61@3.45.1');
  assert.match(attrFirst(output[2], 'model'), /^onnx:sentence-transformers\//u);
  assert.doesNotMatch(formatSop(output), /private synthetic prompt|execute=/u);
  assert.equal(formatSop(output), formatSop(projectCandidates(report, request, catalog)));
});

test('projection rejects missing capability references, wrong catalog hashes and malformed scores', () => {
  for (const [edit, error] of [
    [(report) => report.methods.bm25.rows[0].ranks[0].id = 'unknown', /Invalid retrieval wire/u],
    [(report) => report.descriptorDigest = 'wrong', /catalog digests differ/u],
    [(report) => report.methods.bm25.rows[0].ranks[0].score = 1.01, /Invalid retrieval wire/u],
    [(report) => report.methods.bm25.rows[0].ranks[1].score = 0.8, /Malformed observed rank/u],
  ]) {
    const report = ranking();
    edit(report);
    assert.throws(() => projectCandidates(report, request, catalog), error);
  }
  assert.throws(() => projectCandidates(ranking(), 'unknown', catalog), /one observed ranking/u);
});
