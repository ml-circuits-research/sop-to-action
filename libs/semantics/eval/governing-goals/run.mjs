import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { attrFirst as field, formatSop } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { interpretGoverningSemanticGoals } from '../../src/governing-goals.mjs';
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
  conversations: 0, turns: 0, canonicalRoots: 0, governingRoots: 0, participatingTurns: 0,
  additionalRoots: 0, turnsWithAdditionalRoots: 0, newlyCoveredTurns: 0,
  displacedCanonicalRoots: 0, overlappingScopedRoots: 0, turnsOverlappingScoped: 0,
  governingCommands: 0, governingQuestions: 0, subordinateClauses: 0,
  subordinateSpans: 0, tracedSubordinateSpans: 0,
});
const all = counters();
const byPool = {};
const byOrigin = { fixed: counters(), external: counters() };
const failures = [];

function facts(result) {
  return result.roots.map(root => {
    const candidate = result.circuit.get(field(root, 'candidate'));
    const clause = field(root, 'clause') ?? field(candidate, 'clause');
    const form = field(result.circuit.get(clause), 'form');
    return { clause, form, key: clause + '\0' + form };
  });
}

function record(bucket, { canonical, projected, older, subordinateCount, subordinateSpans, tracedSubordinateSpans }) {
  bucket.turns++;
  bucket.canonicalRoots += canonical.length;
  if (!projected.length) return;
  bucket.participatingTurns++;
  bucket.governingRoots += projected.length;
  bucket.subordinateClauses += subordinateCount;
  bucket.subordinateSpans += subordinateSpans;
  bucket.tracedSubordinateSpans += tracedSubordinateSpans;
  bucket.governingCommands += projected.filter(({ form }) => form === 'imperative').length;
  bucket.governingQuestions += projected.filter(({ form }) => form === 'interrogative').length;
  const added = projected.filter(({ key }) => !canonical.some(root => root.key === key));
  bucket.additionalRoots += added.length;
  if (added.length) bucket.turnsWithAdditionalRoots++;
  if (added.length && !canonical.length) bucket.newlyCoveredTurns++;
  bucket.displacedCanonicalRoots += canonical.filter(({ key }) => !projected.some(root => root.key === key)).length;
  const overlap = added.filter(({ key }) => older.some(root => root.key === key)).length;
  bucket.overlappingScopedRoots += overlap;
  if (older.length) bucket.turnsOverlappingScoped++;
}

let ordinal = 0;
try {
  for (const { key, pool, rows } of conversations) {
    const dialogue = runtime.createConversation(key);
    const buckets = [all, byPool[pool] ??= counters(), byOrigin[pool === 'fixed' ? 'fixed' : 'external']];
    for (const bucket of buckets) bucket.conversations++;
    for (const row of rows) {
      ordinal++;
      try {
        const { semantics } = dialogue.turn(row);
        if (semantics.status !== 'quiescent') throw new GateError('input_not_quiescent');
        const input = structuredClone(semantics.wires);
        const canonical = interpretLegacySemanticGoals(semantics, { strategy: 'evidence-first' });
        const governing = interpretGoverningSemanticGoals(semantics.wires);
        const coverage = audit(input, governing);
        if (!isDeepStrictEqual(semantics.wires, input)) throw new GateError('input_mutated');
        const older = governing.roots.length ? facts(interpretScopedSemanticGoals(semantics)) : [];
        const projected = facts(governing);
        const previous = facts(canonical);
        for (const bucket of buckets) record(bucket, { canonical: previous, projected, older, ...coverage });
        projectionHash.update(JSON.stringify([ordinal, formatSop(governing.circuit.wires.slice(input.length))]) + '\n');
        if (privateEvidence && projected.some(({ key }) => !previous.some(root => root.key === key))) {
          const entry = reviewEntry({ key, ordinal, source: row.text, canonical, governing });
          if (entry) eligible.push(entry);
        }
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
  all, byPool, byOrigin, interventions, failures,
  ...(privateEvidence && !failures.length ? { privateReview: writePrivatePacket(eligible) } : {}),
}, null, 2));
if (failures.length) process.exitCode = 1;
