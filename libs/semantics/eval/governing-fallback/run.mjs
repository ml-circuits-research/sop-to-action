import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { attrFirst as field, attrValues, formatSop, readVal } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { interpretGoverningSemanticGoals } from '../../src/governing-goals.mjs';
import { interpretLegacySemanticGoals } from '../../src/interpret-legacy-goals.mjs';
import { audit as auditIsolated, GateError } from '../governing-goals/audit.mjs';
import { loadNaturalDialogues } from '../natural-dialogues/inputs.mjs';

function check(condition, code) {
  if (!condition) throw new GateError(code);
}

const ids = wires => wires.map(wire => wire.id);
const refs = wire => Object.values(wire.attrs).flatMap(tokens => tokens.map(readVal))
  .filter(value => value.kind === 'ref').map(value => value.v);

function auditCommon(input, result) {
  const { circuit, outcome, roots, goalCircuits, status } = result;
  const turn = input.find(wire => wire.type === 'turn.input');
  const current = input.find(wire => wire.type === 'dialogue.current');
  const position = Number(field(current, 'position'));
  const syntax = input.filter(wire => wire.type.startsWith('syntax.'));
  check(Number.isSafeInteger(position) && position > 0, 'current_position');
  check(isDeepStrictEqual(circuit.wires.slice(0, input.length), input), 'input_changed');
  check(isDeepStrictEqual(circuit.byType('turn.input'), [turn]), 'original_turn');
  check(isDeepStrictEqual(circuit.byType('sem.request_goal'), roots), 'common_roots');
  check(isDeepStrictEqual(circuit.byType('sem.interpretation_outcome'), [outcome]), 'common_outcome');
  check(field(outcome, 'turn') === turn.id && field(outcome, 'status') === status, 'outcome_turn_status');
  check(status === (!syntax.length ? 'missing_syntax' : roots.length ? 'goal_hypotheses' : 'no_licensed_goal'), 'status_from_inventory');
  check(isDeepStrictEqual(attrValues(outcome, 'goal').sort(), ids(roots).sort()), 'outcome_goals');
  check(isDeepStrictEqual(attrValues(outcome, 'syntax').sort(), ids(syntax).sort()), 'outcome_syntax');
  check(isDeepStrictEqual(attrValues(outcome, 'clause').sort(), ids(syntax.filter(wire => wire.type === 'syntax.clause')).sort()), 'outcome_clauses');
  check(roots.length === goalCircuits.length, 'slice_count');
  for (const [index, root] of roots.entries()) {
    const slice = goalCircuits[index];
    const candidate = circuit.get(field(root, 'candidate'));
    const clause = circuit.get(field(root, 'clause'));
    check(field(root, 'turn') === turn.id && field(candidate, 'turn') === turn.id
      && clause?.type === 'syntax.clause' && field(candidate, 'clause') === clause.id, 'common_root_provenance');
    const visited = new Set([root.id]);
    for (const id of visited) {
      const wire = circuit.get(id);
      check(wire && isDeepStrictEqual(slice.get(id), wire), 'dangling_or_modified_slice_ref');
      for (const target of refs(wire)) visited.add(target);
      if (wire.type === 'dialogue.message') {
        const past = Number(field(wire, 'position'));
        check(Number.isSafeInteger(past) && past > 0 && past < position, 'future_message_ref');
      }
      if (wire.type === 'dialogue.current') check(wire.id === current.id, 'different_current_ref');
    }
    check(isDeepStrictEqual(new Set(ids(slice.wires)), visited), 'unexpected_slice_ref');
  }
}

function auditPair(input, canonical, fallback, isolated) {
  auditCommon(input, fallback);
  if (!isolated?.roots.length) {
    check(isDeepStrictEqual(fallback.circuit.wires, canonical.circuit.wires)
      && isDeepStrictEqual(fallback.roots, canonical.roots)
      && isDeepStrictEqual(fallback.outcome, canonical.outcome)
      && isDeepStrictEqual(fallback.goalCircuits.map(slice => slice.wires), canonical.goalCircuits.map(slice => slice.wires)), 'canonical_pass_through');
    return false;
  }
  auditIsolated(input, isolated);
  check(canonical.status === 'no_licensed_goal' && fallback.status === 'goal_hypotheses' && fallback.roots.length === 1, 'fallback_license');
  const [governor] = isolated.roots;
  const [root] = fallback.roots;
  const [slice] = fallback.goalCircuits;
  check(field(root, 'candidate') === governor.id && field(root, 'clause') === field(governor, 'clause'), 'canonical_wrapper_provenance');
  check(isolated.goalCircuits[0].wires.every(wire => isDeepStrictEqual(slice.get(wire.id), wire)), 'isolated_evidence_changed');
  const allowed = new Set([...ids(canonical.circuit.wires.filter(wire => wire.id !== canonical.outcome.id)),
    ...ids(isolated.circuit.wires), root.id, fallback.outcome.id]);
  check(fallback.circuit.wires.every(wire => allowed.has(wire.id)), 'unexpected_public_projection');
  return true;
}

const args = process.argv.slice(2);
assert.ok(!args.length || isDeepStrictEqual(args, ['--argument-evidence']) || isDeepStrictEqual(args, ['--argument-evidence', '--private-evidence']));
const argumentEvaluation = args.length ? (await import('./arguments.mjs')).startArgumentEvaluation({
  auditCommon, privateEvidence: args.includes('--private-evidence'),
}) : null;
const { conversations } = await loadNaturalDialogues();
const runtime = createDialogueSemantics({ knowledgeStore: null });
const counts = () => ({ conversations: 0, turns: 0, canonicalRoots: 0, fallbackRoots: 0, recoveredTurns: 0, identicalTurns: 0 });
const all = counts();
const byPool = {};
const hashes = { canonical: createHash('sha256'), fallback: createHash('sha256') };
const failures = [];
let ordinal = 0;
try {
  for (const { key, pool, rows } of conversations) {
    const dialogue = runtime.createConversation(key);
    const bucket = byPool[pool] ??= counts();
    all.conversations++;
    bucket.conversations++;
    for (const row of rows) {
      ordinal++;
      try {
        const { semantics } = dialogue.turn(row);
        check(semantics.status === 'quiescent', 'not_quiescent');
        const input = structuredClone(semantics.wires);
        const canonical = interpretLegacySemanticGoals(semantics, { strategy: 'evidence-first' });
        const fallback = interpretLegacySemanticGoals(semantics, { strategy: 'governing-fallback' });
        const isolated = canonical.status === 'no_licensed_goal' ? interpretGoverningSemanticGoals(input) : null;
        const recovered = auditPair(input, canonical, fallback, isolated);
        argumentEvaluation?.observe({ input, semantics, fallback, recovered, pool, key, row, ordinal });
        check(isDeepStrictEqual(input, semantics.wires), 'reader_mutated');
        for (const report of [all, bucket]) {
          report.turns++;
          report.canonicalRoots += canonical.roots.length;
          report.fallbackRoots += fallback.roots.length;
          report[recovered ? 'recoveredTurns' : 'identicalTurns']++;
        }
        for (const [name, result] of Object.entries({ canonical, fallback })) {
          hashes[name].update(ordinal + '\0' + formatSop(result.circuit.wires.slice(input.length)) + '\0');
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
  replay: { conversations: conversations.length, turns: ordinal, digests: { compressed, unpacked } },
  projectionDigests: Object.fromEntries(Object.entries(hashes).map(([name, hash]) => [name, hash.digest('hex')])),
  all, byPool, failures,
  ...(argumentEvaluation ? { argumentEvidence: argumentEvaluation.summarize(failures) } : {}),
}, null, 2));
if (failures.length) process.exitCode = 1;
