import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { attrFirst as field, attrValues, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../src/interpret-goals.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { assertSameNativeResult, measure, nativeSyntax, selectNativeInput, SyntaxOnlyError } from './audit.mjs';

const { values: options } = parseArgs({ options: { holdout: { type: 'string' }, percent: { type: 'string' }, seed: { type: 'string' } } });
if (options.holdout && (options.percent || options.seed)) throw new Error('A holdout already has a sample binding');
const { conversations, metadata, provenance } = options.holdout
  ? await (await import('../natural-dialogues/holdout.mjs')).loadSemanticHoldout(options.holdout)
  : loadNativeDialogues({ percent: Number(options.percent ?? 100), seed: options.seed });
const counters = () => ({
  conversations: 0, turns: 0, explicitTypedSelectionMatches: 0, rawTurnAttributeRejected: 0,
  suppliedPassageRejected: 0, forgedSpanRejected: 0, sameNativeClassificationWithoutIdentity: 0,
  outcomes: { goal_hypotheses: 0, no_licensed_goal: 0, missing_syntax: 0 },
  roots: { imperative: 0, interrogative: 0, coordinated: 0 },
  abstentions: { no_independent_request_form: 0, assistant_turn: 0, withCoordinatedRequestForms: 0 },
  scope: { compositeTurns: 0, compositeRequestForms: 0, changedHistoricalScopes: 0, relationshipUnresolvedTurns: 0, missingPredicateRoots: 0, historicalRootsPreserved: 0, addedRoots: 0 },
  syntax: { clauses: 0, multiClauseTurns: 0, requestForms: 0, eligibleRequestForms: 0, embeddedRequestForms: 0, coordinatedRequestForms: 0 },
  unresolvedAtLicensedRoots: { clauses: 0, requestFormClauses: 0, nativeDependentRelations: 0, unattachedClauses: 0 },
  unresolvedAtGroups: { unattachedClauses: 0, unattachedRequestForms: 0 },
});
const all = counters();
const byPool = {};
const failures = [];
const digest = createHash('sha256');
const singleMatrixDigest = createHash('sha256');
let ordinal = 0;

function count(report, metrics) {
  report.turns++;
  report.explicitTypedSelectionMatches++;
  report.rawTurnAttributeRejected++;
  report.suppliedPassageRejected++;
  report.forgedSpanRejected++;
  report.sameNativeClassificationWithoutIdentity++;
  report.outcomes[metrics.status]++;
  for (const [family, count] of Object.entries(metrics.families)) report.roots[family] += count;
  report.roots.coordinated += metrics.composites;
  if (metrics.reason) report.abstentions[metrics.reason]++;
  if (!metrics.roots && metrics.coordinatedRequestForms) report.abstentions.withCoordinatedRequestForms++;
  report.scope.compositeTurns += Number(metrics.composites > 0);
  report.scope.compositeRequestForms += metrics.compositeRequestForms;
  report.scope.changedHistoricalScopes += Number(Boolean(metrics.historicalMatrix && metrics.composites));
  if (metrics.grouped) report.scope.relationshipUnresolvedTurns++;
  report.scope.missingPredicateRoots += metrics.missingPredicates;
  report.scope.historicalRootsPreserved += Number(Boolean(metrics.historicalMatrix));
  report.scope.addedRoots += metrics.roots - Number(Boolean(metrics.historicalMatrix));
  report.syntax.clauses += metrics.clauses;
  if (metrics.clauses > 1) report.syntax.multiClauseTurns++;
  report.syntax.requestForms += metrics.requestForms;
  report.syntax.eligibleRequestForms += metrics.eligible;
  report.syntax.embeddedRequestForms += metrics.embeddedRequestForms;
  report.syntax.coordinatedRequestForms += metrics.coordinatedRequestForms;
  report.unresolvedAtLicensedRoots.clauses += metrics.unresolvedClauses;
  report.unresolvedAtLicensedRoots.requestFormClauses += metrics.unresolvedRequestForms;
  report.unresolvedAtLicensedRoots.nativeDependentRelations += metrics.dependentRelations;
  report.unresolvedAtLicensedRoots.unattachedClauses += metrics.unattachedClauses;
  report.unresolvedAtGroups.unattachedClauses += metrics.groupUnattached;
  report.unresolvedAtGroups.unattachedRequestForms += metrics.groupUnattachedRequestForms;
}

for (const { pool, rows } of conversations) {
  const bucket = byPool[pool] ??= counters();
  all.conversations++;
  bucket.conversations++;
  for (const [index, { parse }] of rows.entries()) {
    ordinal++;
    try {
      const round = index + 1;
      const native = parseSop(parse?.sop ?? '');
      if (nativeSyntax(native).length !== native.length) throw new SyntaxOnlyError('non_native_reader_output');
      const identity = parseSop('@turn.input turn.syntax_input\n'
        + '@turn.context turn.context number=' + round + '\n'
        + '@dialogue.current dialogue.current speaker=user context=$turn.context position=' + round + ' prior_round=' + index);
      const input = [...identity, ...native];
      const original = structuredClone(input);
      const actual = interpretSemanticGoals(input);
      const rawTurn = input.map(wire => wire.id === 'turn.input'
        ? { ...wire, attrs: { get text() { throw new Error('Raw source payload was inspected'); } } } : wire);
      const [passage, span] = parseSop('@eval.passage turn.passage text="Opaque diagnostic."\n'
        + '@eval.span turn.lexical_span turn=$turn.input start=999 end=0 text="Stale"');
      assert.throws(() => interpretSemanticGoals(rawTurn), { name: 'TypeError', message: /Unsupported attribute at the syntax-only boundary/u });
      for (const unsupported of [passage, span]) {
        assert.throws(() => interpretSemanticGoals([...input, unsupported]), { name: 'TypeError', message: /Unsupported wire type at the syntax-only boundary/u });
      }
      assertSameNativeResult(actual, interpretSemanticGoals(selectNativeInput([...rawTurn, passage, span])));
      const metrics = measure(input, actual);
      if (!isDeepStrictEqual(metrics, measure(native, interpretSemanticGoals(native)))) {
        throw new SyntaxOnlyError('native_result_depends_on_current_identity');
      }
      if (!isDeepStrictEqual(input, original)) throw new SyntaxOnlyError('native_input_mutated');
      for (const report of [all, bucket]) count(report, metrics);
      digest.update(ordinal + '\0' + formatSop(actual.circuit.wires) + '\0');
      if (metrics.historicalMatrix) {
        const root = actual.roots.find(wire => field(wire, 'clause') === metrics.historicalMatrix);
        const candidate = actual.circuit.get(field(root, 'candidate'));
        const scope = ['clause', 'form', 'observed_verb', 'illocution', 'unresolved_clause', 'dependent_relation', 'unattached_clause']
          .map(slot => attrValues(candidate, slot).sort());
        if (metrics.composites) {
          // A new sibling composite moves previously unattached clauses off
          // the single matrix. Reconstruct that historical scope for its
          // pinned digest; the current per-root scope was checked above.
          const dependencies = new Set(attrValues(candidate, 'dependent_relation').map(id => field(actual.circuit.get(id), 'to')));
          scope[4] = attrValues(actual.outcome, 'clause').filter(id => id !== metrics.historicalMatrix).sort();
          scope[6] = scope[4].filter(id => !dependencies.has(id));
        }
        singleMatrixDigest.update(JSON.stringify([ordinal, scope]) + '\n');
      }
    } catch (error) {
      failures.push({ ordinal, code: error instanceof SyntaxOnlyError ? error.message : 'projection_error' });
    }
  }
}
if (!metadata) {
  assert.equal(conversations.length, 631);
  assert.equal(ordinal, 1358);
}
assert.equal(ordinal, conversations.reduce((count, item) => count + item.rows.length, 0));
const [compressed, unpacked] = provenance?.source ?? [];
const singleMatrixEvidenceDigest = singleMatrixDigest.digest('hex');
if (!metadata && !failures.length) {
  const reference = JSON.parse(readFileSync(new URL('./single-matrix-receipt.json', import.meta.url), 'utf8'));
  assert.equal(all.scope.historicalRootsPreserved, reference.all.outcomes.goal_hypotheses);
  assert.equal(singleMatrixEvidenceDigest, reference.singleMatrixEvidenceDigest);
}
console.log(JSON.stringify({
  replay: { conversations: conversations.length, turns: ordinal, ...(provenance && { nativePack: provenance.sha256 }), ...(metadata ?? { digests: { compressed, unpacked } }) },
  projectionDigest: digest.digest('hex'), singleMatrixEvidenceDigest, all, byPool, failures,
}, null, 2));
if (failures.length) process.exitCode = 1;
