import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst, attrValues, formatSop, readVal } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../../src/interpret-legacy-goals.mjs';
import { loadNaturalDialogues } from '../natural-dialogues/inputs.mjs';

const hash = () => createHash('sha256');
const file = pathname => readFileSync(new URL(pathname, import.meta.url));
const strategies = ['baseline', 'default'];
const outcomeKinds = ['missing_syntax', 'no_licensed_goal', 'goal_hypotheses'];
const rootKinds = ['sem.command_candidate', 'sem.question_candidate'];
const counters = () => ({
  turns: 0, outcomes: Object.fromEntries(outcomeKinds.map(kind => [kind, 0])),
  roots: Object.fromEntries(rootKinds.map(kind => [kind, 0])),
  goalSlicesChecked: 0, commandGoalsWithContext: 0, commandContextOptions: 0,
  groupingProvenanceRoots: 0, projectedPlanningOrExecutionWires: 0,
});

function check(condition, code) {
  if (!condition) throw new EvaluationError(code);
}

class EvaluationError extends Error {}

function closure(root, circuit) {
  const seen = new Map([[root.id, root]]);
  const pending = [root];
  for (let index = 0; index < pending.length; index++) {
    for (const values of Object.values(pending[index].attrs)) {
      for (const token of values) {
        const { kind, v: id } = readVal(token);
        if (kind !== 'ref' || seen.has(id)) continue;
        const wire = circuit.get(id);
        check(wire, 'dangling_goal_reference');
        seen.set(id, wire);
        pending.push(wire);
      }
    }
  }
  return [...seen.values()];
}

const addresses = wires => wires.map(wire => wire.id).sort();
const refs = (wire, slot) => attrValues(wire, slot).sort();
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const projectedTypes = /^(?:plan|ground\.plan|tool|action|exec)\./u;

function audit(input, result) {
  const { circuit, outcome, roots, goalCircuits, status } = result;
  const syntax = input.filter(wire => wire.type.startsWith('syntax.'));
  const clauses = syntax.filter(wire => wire.type === 'syntax.clause');
  const turn = input.find(wire => wire.type === 'turn.input');
  check(same(circuit.wires.slice(0, input.length), input), 'current_evidence_changed');
  const added = circuit.wires.slice(input.length);
  check(added.every(wire => !projectedTypes.test(wire.type)), 'planning_or_execution_projected');
  check(same(circuit.byType('sem.interpretation_outcome'), [outcome]), 'outcome_cardinality');
  check(attrFirst(outcome, 'turn') === turn.id, 'outcome_turn');
  check(status === (!syntax.length ? 'missing_syntax' : roots.length ? 'goal_hypotheses' : 'no_licensed_goal'), 'outcome_status');
  check(same(refs(outcome, 'syntax'), addresses(syntax)), 'outcome_syntax');
  check(same(refs(outcome, 'clause'), addresses(clauses)), 'outcome_clauses');
  check(same(refs(outcome, 'goal'), addresses(roots)), 'outcome_goal_roots');
  check(goalCircuits.length === roots.length, 'goal_slice_cardinality');
  const rootFacts = roots.map((root, index) => {
    const candidate = circuit.get(attrFirst(root, 'candidate'));
    check(candidate && rootKinds.includes(candidate.type), 'root_candidate_kind');
    check(attrFirst(root, 'turn') === turn.id && attrFirst(candidate, 'turn') === turn.id, 'root_turn');
    check(attrFirst(root, 'clause') === attrFirst(candidate, 'clause'), 'root_clause');
    check(same(goalCircuits[index].wires, closure(root, circuit)), 'goal_slice_closure');
    const { grouping, ...rootEvidence } = root.attrs;
    return {
      candidate: candidate.id,
      kind: candidate.type,
      contextCount: attrValues(root, 'context').length,
      grouping: Boolean(grouping?.length),
      // Generated root addresses and grouping provenance can differ without
      // changing what the request refers to.
      evidence: [
        Object.entries(rootEvidence).sort(([left], [right]) => left.localeCompare(right)),
        goalCircuits[index].wires.slice(1).filter(wire => wire.type !== 'sem.command_goal_grouping')
          .sort((left, right) => left.id.localeCompare(right.id)),
      ],
    };
  });
  return { status, rootFacts, added };
}

function record(counter, { status, rootFacts }) {
  counter.turns++;
  counter.outcomes[status]++;
  for (const { kind, contextCount, grouping } of rootFacts) {
    counter.roots[kind]++;
    counter.goalSlicesChecked++;
    if (grouping) counter.groupingProvenanceRoots++;
    if (kind === 'sem.command_candidate' && contextCount > 0) {
      counter.commandGoalsWithContext++;
      counter.commandContextOptions += contextCount;
    }
  }
}

const mode = process.argv.slice(2);
assert.ok(!mode.length || same(mode, ['--timing']));
const { conversations } = await loadNaturalDialogues();
const runtime = createDialogueSemantics({ knowledgeStore: null });
const reports = Object.fromEntries(strategies.map(strategy => [strategy, counters()]));
const byPool = {};
const digests = Object.fromEntries(strategies.map(strategy => [strategy, hash()]));
const cpu = Object.fromEntries(strategies.map(strategy => [strategy, 0]));
const failures = [];
let ordinal = 0;
let comparableTurns = 0;
let changedRootEvidence = 0;

function reportFailure(phase, error) {
  // Keep raw text, addresses, assertion values and exception messages private.
  failures.push({ ordinal, phase, code: error instanceof EvaluationError ? error.message : 'interpretation_error' });
}

try {
  for (const { key, pool, rows } of conversations) {
    const conversation = runtime.createConversation(key);
    const bucket = byPool[pool] ??= {
      conversations: 0, turns: 0, baseline: counters(), default: counters(),
    };
    bucket.conversations++;
    for (const row of rows) {
      ordinal++;
      bucket.turns++;
      let semantics;
      try {
        ({ semantics } = conversation.turn(row));
        check(semantics.status === 'quiescent' && conversation.readCircuit(semantics.id), 'uncommitted_semantics');
      } catch (error) {
        reportFailure('semantics', error);
        continue;
      }
      const results = {};
      for (const strategy of strategies) {
        try {
          const start = mode.length ? process.cpuUsage() : null;
          const result = strategy === 'default' ? interpretLegacySemanticGoals(semantics, { strategy: 'evidence-first' })
            : interpretLegacySemanticGoals(semantics, { strategy });
          if (start) {
            const elapsed = process.cpuUsage(start);
            cpu[strategy] += elapsed.user + elapsed.system;
          }
          const audited = audit(semantics.wires, result);
          results[strategy] = audited;
          record(reports[strategy], audited);
          record(bucket[strategy], audited);
          digests[strategy].update(ordinal + '\0' + formatSop(audited.added) + '\0');
        } catch (error) {
          reportFailure(strategy, error);
        }
      }
      if (!results.default || !results.baseline) continue;
      comparableTurns++;
      try {
        const baseline = results.baseline.rootFacts;
        const actual = results.default.rootFacts;
        check(results.baseline.status === results.default.status, 'strategy_outcome_changed');
        check(same(baseline.map(root => root.candidate).sort(), actual.map(root => root.candidate).sort()),
          'strategy_root_inventory_changed');
        const previous = new Map(baseline.map(root => [root.candidate, root.evidence]));
        for (const root of actual) {
          if (!same(root.evidence, previous.get(root.candidate))) {
            changedRootEvidence++;
            check(root.contextCount > 0, 'strategy_change_without_context');
          }
        }
      } catch (error) {
        reportFailure('comparison', error);
      }
    }
  }
} finally {
  runtime.close();
}
assert.equal(conversations.length, 631);
assert.equal(ordinal, 1358);
const [compressed, unpacked] = file('../natural-dialogues/inputs.sha256').toString('utf8').trim().split('\n');
console.log(JSON.stringify({
  portableReplay: { conversations: conversations.length, turns: ordinal, digests: { compressed, unpacked } },
  projectionDigests: Object.fromEntries(strategies.map(strategy => [strategy, digests[strategy].digest('hex')])),
  strategies: reports, byPool,
  comparison: { comparableTurns, changedRootEvidence },
  mechanicalFailures: failures,
  ...(mode.length ? { projectionCpuMicroseconds: cpu } : {}),
}, null, 2));
if (failures.length) process.exitCode = 1;
