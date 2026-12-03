import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { attrFirst as field, formatSop } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../../src/interpret-legacy-goals.mjs';
import { interpretScopedSemanticGoals } from '../../src/scoped-goals.mjs';
import { loadNaturalDialogues } from '../natural-dialogues/inputs.mjs';
import { audit, controlled, GateError } from './audit.mjs';
import { reviewEntry, writePrivatePacket } from './private-packet.mjs';

const args = process.argv.slice(2);
assert.ok(!args.length || isDeepStrictEqual(args, ['--private-evidence']));
const privateEvidence = args.length > 0;
const eligible = [];
const interventions = controlled();
const { conversations } = await loadNaturalDialogues();
const runtime = createDialogueSemantics({ knowledgeStore: null });
const projectionHash = createHash('sha256');
const counters = () => ({
  conversations: 0, turns: 0, canonicalRoots: 0, scopedRoots: 0,
  turnsWithAdditionalRoots: 0, additionalRoots: 0, displacedCanonicalRoots: 0, newlyCoveredTurns: 0,
  multipleScopedRoots: 0, complete: 0, partial: 0, unsupported: 0,
});
const counts = counters();
const byPool = {};
const byCaptureCohort = {};
const failures = [];

// Support is checked independently. Match canonical and experimental roots
// through their original clause and candidate kind, regardless of generated IDs.
const keys = result => result.roots.map(root =>
  field(root, 'clause') + '\0' + result.circuit.get(field(root, 'candidate'))?.type);

function record(bucket, result, baselineKeys) {
  bucket.turns++;
  bucket.canonicalRoots += baselineKeys.length;
  bucket[result.status]++;
  if (result.status === 'unsupported') return;
  const scopedKeys = keys(result);
  const added = scopedKeys.filter(key => !baselineKeys.includes(key)).length;
  bucket.scopedRoots += scopedKeys.length;
  bucket.additionalRoots += added;
  bucket.displacedCanonicalRoots += baselineKeys.filter(key => !scopedKeys.includes(key)).length;
  if (added) bucket.turnsWithAdditionalRoots++;
  if (added && !baselineKeys.length) bucket.newlyCoveredTurns++;
  if (scopedKeys.length > 1) bucket.multipleScopedRoots++;
}

let ordinal = 0;
try {
  for (const { key, pool, cohorts, rows } of conversations) {
    const conversation = runtime.createConversation(key);
    const cohortBuckets = cohorts.map(cohort => byCaptureCohort[cohort] ??= counters());
    const buckets = [counts, byPool[pool] ??= counters(), ...cohortBuckets];
    for (const bucket of buckets) bucket.conversations++;
    for (const row of rows) {
      ordinal++;
      try {
        const { semantics } = conversation.turn(row);
        if (semantics.status !== 'quiescent') throw new GateError('input_not_quiescent');
        const input = structuredClone(semantics.wires);
        const canonical = interpretLegacySemanticGoals(semantics, { strategy: 'evidence-first' });
        const result = interpretScopedSemanticGoals(semantics);
        if (!isDeepStrictEqual(semantics.wires, input)) throw new GateError('input_mutated');
        audit(input, result);
        if (new Set(keys(result)).size !== result.roots.length) throw new GateError('repeated_root');
        const baselineKeys = keys(canonical);
        for (const bucket of buckets) record(bucket, result, baselineKeys);
        if (privateEvidence && keys(result).some(key => !baselineKeys.includes(key))) {
          const entry = reviewEntry({ key, ordinal, source: row.text, canonical, result });
          if (entry) eligible.push(entry);
        }
        projectionHash.update(JSON.stringify([ordinal, result.status, formatSop(result.circuit.wires.slice(input.length))]) + '\n');
      } catch (error) {
        failures.push({ ordinal, code: error instanceof GateError ? error.message : 'projection_error' });
      }
    }
  }
} finally {
  runtime.close();
}
assert.equal(conversations.length, 631);
assert.equal(ordinal, 1358);
const [compressed, unpacked] = readFileSync(new URL('../natural-dialogues/inputs.sha256', import.meta.url), 'utf8').trim().split('\n');
console.log(JSON.stringify({
  replay: { conversations: conversations.length, turns: ordinal, digests: { compressed, unpacked },
    projectionDigest: projectionHash.digest('hex') },
  counts, byPool, byCaptureCohort, interventions, failures,
  ...(privateEvidence && !failures.length ? { privateReview: writePrivatePacket(eligible) } : {}),
}, null, 2));
if (failures.length) process.exitCode = 1;
