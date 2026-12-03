import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { interpretSemanticGoals } from '../../../../src/interpret-goals.mjs';
import { readFixture } from '../../fixtures.mjs';
import { scopedCandidates } from './scoped-candidates.mjs';
import { scoreQuantities } from './quantity-scores.mjs';

const directory = new URL('../cases/', import.meta.url);
const labelsFile = new URL('labels.json', import.meta.url);
const fixtureReceipt = new URL('../receipt.json', import.meta.url);
const sourceSha256 = '6a85310ca8ce15eff755aa08a3a4ff931c7e273e7515ebb3c492ea85fd8288f2';
const selectionSha256 = '3a7f055feebdddb30178b2d83ee65fc7b6944f6c38f849a45614a2bdb9abea4d';
const digest = () => createHash('sha256');

function captureOutputs() {
  const files = readdirSync(directory).filter(name => name.endsWith('.md')).sort();
  assert.equal(files.length, 220, 'IFEval fixture count');
  const outcomes = new Map();
  const fixtures = digest();
  for (const file of files) {
    const document = readFileSync(new URL(file, directory), 'utf8');
    const { item: { id, promptDigest, prior, current } } = readFixture('ifeval', file, document);
    assert.equal(prior.length, 0, 'IFEval has one input turn');
    assert.equal(current.position, 1);
    assert.equal(current.speaker, 'user');
    assert.ok(!outcomes.has(id), 'Duplicate IFEval fixture ID');
    const reserved = new Set(current.syntax.map(wire => wire.id));
    let address = 'official.current';
    while (reserved.has(address)) address += '.next';
    const identity = { id: address, type: 'dialogue.current', attrs: { speaker: ['user'], position: ['1'] } };
    const result = interpretSemanticGoals([...current.syntax, identity]);
    outcomes.set(id, { promptDigest, licensedGoal: result.roots.length > 0, candidates: scopedCandidates(result) });
    fixtures.update(file).update('\0').update(document).update('\0');
  }
  return { outcomes, fixtureSha256: fixtures.digest('hex') };
}

const metrics = () => ({ denominator: 0, licensedGoals: 0, anyConstraints: 0, featureHits: 0 });

function groupFor(expected) {
  if (expected.dimension === 'format' && expected.value === 'json' && expected.amount === undefined) return 'json_format';
  assert.equal(expected.dimension, 'exact_quantity');
  assert.equal(expected.value, 'paragraph');
  assert.ok(Number.isSafeInteger(expected.amount) && expected.amount > 0);
  return 'number_paragraphs';
}

function score(outcomes, labels) {
  const all = metrics();
  const byFeature = { json_format: metrics(), number_paragraphs: metrics() };
  const byEncoding = { sibling: metrics(), owned: metrics() };
  const seen = new Set();
  for (const { id, promptSha256, expected } of labels) {
    assert.ok(!seen.has(id), 'Repeated annotated IFEval case');
    seen.add(id);
    const actual = outcomes.get(id);
    assert.equal(actual?.promptDigest, promptSha256, 'Offline label must match the fixture hash');
    const hit = reading => reading.dimension === expected.dimension && reading.value === expected.value
      && reading.amount === (expected.amount === undefined ? undefined : String(expected.amount));
    const record = (counts, candidates) => {
      counts.denominator++;
      counts.licensedGoals += Number(actual.licensedGoal);
      counts.anyConstraints += Number(candidates.length > 0);
      counts.featureHits += Number(candidates.some(hit));
    };
    record(all, actual.candidates);
    record(byFeature[groupFor(expected)], actual.candidates);
    for (const [encoding, counts] of Object.entries(byEncoding)) {
      record(counts, actual.candidates.filter(reading => reading.encoding === encoding));
    }
  }
  assert.equal(byFeature.json_format.denominator, 10);
  assert.equal(byFeature.number_paragraphs.denominator, 9);
  const unannotated = [...outcomes].filter(([id]) => !seen.has(id)).map(([, outcome]) => outcome);
  return {
    all, byFeature, byEncoding,
    unannotated: {
      turns: unannotated.length,
      anyConstraints: unannotated.filter(outcome => outcome.candidates.length > 0).length,
      jsonCandidates: unannotated.filter(outcome => outcome.candidates.some(reading =>
        reading.dimension === 'format' && reading.value === 'json')).length,
      paragraphCandidates: unannotated.filter(outcome => outcome.candidates.some(reading =>
        reading.dimension === 'exact_quantity' && reading.value === 'paragraph')).length,
      falsePositivesScored: false,
    },
  };
}

const { values } = parseArgs({ options: { quantities: { type: 'boolean' } } });
const { outcomes, fixtureSha256 } = captureOutputs();
// Audit-only metadata and official expectations enter after native results.
const receipt = JSON.parse(readFileSync(fixtureReceipt, 'utf8'));
assert.equal(receipt.fixtureDigest, fixtureSha256);
assert.equal(receipt.provenance.binding.source, selectionSha256);
assert.equal(receipt.provenance.binding.format, 2);
const nativeCaptureSha256 = receipt.provenance.snapshot;
if (values.quantities) {
  const annotations = readFileSync(new URL('quantity-labels.json', import.meta.url));
  const pack = JSON.parse(annotations);
  assert.equal(pack.sourceSha256, sourceSha256);
  assert.equal(pack.preparedSha256, selectionSha256);
  console.log(JSON.stringify({
    panel: 'IFEval native word and sentence quantities', sourceSha256, selectionSha256, nativeCaptureSha256,
    fixtureSha256, labelSha256: digest().update(annotations).digest('hex'), evaluatedTurns: outcomes.size,
    byFeature: scoreQuantities(outcomes, pack.labels),
  }, null, 2));
  process.exit(0);
}
const labelBytes = readFileSync(labelsFile);
const labelPack = JSON.parse(labelBytes);
assert.equal(labelPack.sourceSha256, sourceSha256);
assert.equal(labelPack.selectionSha256, selectionSha256);
const scores = score(outcomes, labelPack.labels);
console.log(JSON.stringify({
  panel: 'IFEval native response constraint preservation',
  sourceSha256, selectionSha256, nativeCaptureSha256, fixtureSha256, labelSha256: digest().update(labelBytes).digest('hex'),
  evaluatedTurns: outcomes.size, ...scores,
}, null, 2));
