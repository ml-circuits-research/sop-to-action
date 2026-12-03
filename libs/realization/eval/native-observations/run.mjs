import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { attrFirst as field } from '../../../kernel/src/sop.mjs';
import { realizeNativeObservations } from '../../src/index.mjs';
import { a6Pin, sqlitePin, digest, fromA6, inspectA6, inventoryHash, readCases } from './fixtures.mjs';
import { evidenceView, verifyRealization } from './oracle.mjs';
import { labelCapture, names, renamed } from './inputs.mjs';
import { writePacket } from './packet.mjs';
import { normalizedProjection } from './fingerprint.mjs';

const { values } = parseArgs({ options: {
  'verify-source': { type: 'boolean' }, 'verify-sqlite': { type: 'boolean' }, packet: { type: 'boolean' },
} });
const sourceVerified = Boolean(values['verify-source'] || values.packet);
const sqliteVerified = Boolean(values['verify-sqlite'] || values.packet);
const cases = readCases();
const fixtureSha256 = inventoryHash(cases);
assert.equal(cases.length, 122);
assert.equal(fixtureSha256, '21015011b8cf897ad2bfe0b81e346c151040e5dc4d5e13945368e464806f3672');
if (sourceVerified) assert.deepEqual(cases.map(({ filename, document }) => ({ filename, document })), fromA6());

const labelCaptureSha256 = digest(labelCapture);
assert.equal(labelCaptureSha256, '006b45c8d77cd228a882baf4b04daf17014afad97a8e0b01f7c24382b5785658');
const store = sqliteVerified
  ? await (await import('../../../planning/eval/plan-refinement/sqlite-controls.mjs')).openPinnedStore()
  : undefined;
const bucket = () => ({ turns: 0, statuses: {}, observationSentences: 0, pendingSentences: 0, totalSentences: 0,
  sentenceShaped: 0, repeatedSentences: 0, opaqueTerms: 0, evidenceVisible: 0, uncertaintyVisible: 0, unnamedValues: 0, unnamedSubjects: 0, displayLookups: 0,
  foundLabels: 0, multiValueTurns: 0, mixedTurns: 0, maxReplyCharacters: 0, alphaChecks: 0 });
const report = { official: bucket(), controlled: bucket(), labels: bucket() };
const byPool = Object.fromEntries(['arc', 'ifeval', 'mtbench'].map(pool => [pool, bucket()]));
const outputHash = createHash('sha256');
const textHash = createHash('sha256');
const sample = [];

function invoke(wires, labeled) {
  if (!labeled) return { result: realizeNativeObservations(wires), count: 0 };
  const expected = new Set(wires.filter(row => row.type === 'exec.observed_relation_value')
    .flatMap(row => ['subject', 'object'].map(key => field(row, key))));
  const called = new Set();
  const result = realizeNativeObservations(wires, { labelBudget: expected.size, knowledgeStore: {
    displayLabel(iri) {
      assert.ok(expected.has(iri), 'Display lookup escaped the observation scope');
      assert.ok(!called.has(iri), 'Repeated lookup exhausted the label budget');
      called.add(iri);
      const label = store ? store.displayLabel(iri) : names.get(iri);
      assert.equal(label, names.get(iri), 'Stored label differs from pinned capture');
      return label;
    },
  } });
  assert.deepEqual(called, expected, 'Complete label replay did not reach every observed entity');
  return { result, count: called.size };
}

function add(row, stats, count, result) {
  row.turns++;
  row.statuses[stats.status] = (row.statuses[stats.status] ?? 0) + 1;
  row.observationSentences += stats.values;
  row.pendingSentences += stats.pending;
  row.totalSentences += stats.sentences;
  row.sentenceShaped += stats.sentenceShaped;
  row.repeatedSentences += stats.repeatedSentences;
  row.opaqueTerms += stats.opaqueTerms;
  row.evidenceVisible += stats.evidenceVisible;
  row.uncertaintyVisible += stats.uncertaintyVisible;
  row.unnamedValues += stats.unnamedValues;
  row.unnamedSubjects += stats.unnamedSubjects;
  row.displayLookups += count;
  row.foundLabels += result.labels.filter(wire => field(wire, 'status') === 'found').length;
  row.multiValueTurns += Number(stats.multiValue);
  row.mixedTurns += Number(stats.mixed);
  row.maxReplyCharacters = Math.max(row.maxReplyCharacters, [...stats.text].length);
  row.alphaChecks++;
}

try {
  for (const entry of cases) {
    const { source, wires, filename } = entry;
    try {
      const a6 = inspectA6(wires);
      for (const labeled of a6.valueCount ? [false, true] : [false]) {
        const options = labeled ? { names, requireLabels: true } : undefined;
        const frozen = structuredClone(wires);
        const arm = labeled ? 'sqlite' : 'offline';
        const { result, count } = invoke(wires, labeled);
        const stats = verifyRealization(frozen, result, options);
        assert.deepEqual(wires, frozen, 'A7 mutated the stage input');
        assert.equal(stats.values, a6.valueCount);
        const variant = renamed(wires);
        const equivalent = invoke(variant, labeled).result;
        verifyRealization(variant, equivalent, options);
        assert.equal(equivalent.text, result.text, 'Renamed or reordered input changed the user-visible text');
        const buckets = labeled ? [report.labels] :
          source.kind === 'official' ? [report.official, byPool[source.pool]] : [report.controlled];
        for (const bucket of buckets) add(bucket, stats, count, result);
        const prefix = filename + '\0' + arm + '\0';
        outputHash.update(prefix).update(normalizedProjection(result.circuit.wires.slice(wires.length))).update('\0');
        textHash.update(prefix).update(stats.text).update('\0');
        if (values.packet) sample.push({ ...entry, arm, stats, evidence: evidenceView(wires, labeled ? names : new Map()) });
      }
    } catch (cause) {
      throw new Error(filename + ': ' + cause.message, { cause });
    }
  }
} finally {
  store?.close();
}
assert.equal(report.official.turns, 108);
assert.equal(report.controlled.turns, 14);
assert.equal(report.labels.turns, 5);
assert.equal(report.labels.observationSentences, 8);
assert.equal(report.labels.opaqueTerms, 0);
assert.equal(report.controlled.opaqueTerms, 0);
assert.ok(Object.values(byPool).every(pool => pool.turns === 36));
const receipt = { a6FixtureSha256: a6Pin, sqliteSha256: sqlitePin, fixtureSha256,
  labelCaptureSha256, realizationProjectionSha256: outputHash.digest('hex'), textSha256: textHash.digest('hex'),
  sourceVerified, sqliteVerified, report, byPool };
if (values.packet) {
  execFileSync(process.execPath, ['--test', fileURLToPath(new URL('oracle.test.mjs', import.meta.url))]);
  const multi = sample.find(row => row.arm === 'sqlite' && row.stats.multiValue);
  const mixed = sample.find(row => row.arm === 'sqlite' && row.stats.mixed);
  const negatives = [
    { ...multi, stratum: 'synthetic omitted values and uniqueness claim', synthetic: true,
      text: 'English is the only official language of Papua New Guinea.' },
    { ...mixed, stratum: 'synthetic completed action alongside a supported observation', synthetic: true,
      text: 'The recorded capital of Portugal is Lisbon. I recorded the notes.' },
  ];
  console.error(JSON.stringify(writePacket(sample, negatives, receipt)));
}
console.log(JSON.stringify(receipt, null, 2));
