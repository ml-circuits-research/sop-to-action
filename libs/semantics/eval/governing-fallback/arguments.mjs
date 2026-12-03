import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, formatSop, readVal } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../../src/interpret-legacy-goals.mjs';
import { GateError } from '../governing-goals/audit.mjs';
import { argumentReviewEntry, writeArgumentPacket } from './arguments-packet.mjs';

const strategy = { strategy: 'governing-arguments' };
const roles = ['subject', 'complement'];
const evidenceSlot = 'argument';
const argumentType = 'sem.governing_argument';
const dependentType = 'sem.governing_dependent';
const measurement = () => ({ subject: 0, complement: 0, heads: 0, modifiers: 0,
  directlyTraced: 0, unclassifiedDependents: 0, availableSubordinateSpans: 0,
  baselineSubordinateTraces: 0, enrichedSubordinateTraces: 0 });

function check(condition, code) {
  if (!condition) throw new GateError(code);
}

function mapByID(wires) {
  return new Map(wires.map(wire => [wire.id, wire]));
}

function withoutArguments(wire) {
  if (wire.type !== dependentType) return wire;
  const { [evidenceSlot]: removed, ...attrs } = wire.attrs;
  return { ...wire, attrs };
}

function audit(input, bare, enriched) {
  const { circuit, roots, status, outcome, goalCircuits } = enriched;
  check(status === bare.status && isDeepStrictEqual(roots, bare.roots) && isDeepStrictEqual(outcome, bare.outcome), 'root_scope_or_order_changed');
  check(isDeepStrictEqual(circuit.wires.filter(wire => wire.type !== argumentType).map(withoutArguments), bare.circuit.wires), 'bare_evidence_changed');
  const original = mapByID(input);
  const source = field(input.find(wire => wire.type === 'turn.input'), 'text');
  const spans = input.filter(wire => wire.type === 'turn.lexical_span');
  const syntax = input.filter(wire => wire.type === 'syntax.clause');
  const traceBefore = new Set();
  const traceAfter = new Set();
  const sources = new Set();
  const observed = measurement();
  const linked = new Set();
  for (const [index, slice] of goalCircuits.entries()) {
    const before = bare.goalCircuits[index];
    check(isDeepStrictEqual(slice.wires.filter(wire => wire.type !== argumentType && before.get(wire.id)).map(withoutArguments), before.wires), 'base_slice_changed');
    for (const wire of before.byType('turn.lexical_span')) traceBefore.add(wire.id);
    for (const wire of slice.byType('turn.lexical_span')) traceAfter.add(wire.id);
    for (const dependent of slice.byType(dependentType)) {
      check(field(dependent, 'role') === 'unclassified', 'constraint_role_changed');
      observed.unclassifiedDependents++;
      const child = original.get(field(dependent, 'clause'));
      const turn = field(dependent, 'turn');
      const dependentSyntax = new Set([child.id]);
      for (const id of dependentSyntax) {
        sources.add(id);
        for (const token of Object.values(original.get(id).attrs).flat()) {
          const { kind, v } = readVal(token);
          if (kind === 'ref' && original.get(v)?.type.startsWith('syntax.')) dependentSyntax.add(v);
        }
      }
      sources.add(field(dependent, 'relation'));
      const attributed = new Set();
      for (const id of attrValues(dependent, evidenceSlot)) {
        const argument = slice.get(id);
        check(argument?.type === argumentType && !linked.has(id), 'argument_inventory');
        linked.add(id);
        check(field(argument, 'clause') === child.id && field(argument, 'turn') === turn, 'argument_parent');
        // Original references cannot point back to the newly allocated argument.
        for (const token of Object.values(argument.attrs).flat()) {
          const { kind, v } = readVal(token);
          if (kind === 'ref') check(original.has(v), 'argument_back_reference');
        }
        const role = field(argument, 'role');
        const nominal = original.get(field(argument, 'nominal'));
        check(roles.includes(role) && nominal?.type === 'syntax.nominal' && !attributed.has(nominal.id), 'argument_role');
        check(attrValues(child, role).includes(nominal.id), 'cross_role_argument');
        const owners = syntax.flatMap(clause => Object.keys(clause.attrs)
          .flatMap(slot => attrValues(clause, slot).filter(value => value === nominal.id).map(() => [clause.id, slot])));
        check(isDeepStrictEqual(owners, [[child.id, role]]), 'non_unique_nominal_owner');
        check(!input.some(wire => (wire.type === 'syntax.relation' && field(wire, 'to') === nominal.id)
          || (wire.type === 'syntax.coordination' && attrValues(wire, 'conjunct').includes(nominal.id))), 'competing_nominal_owner');
        attributed.add(nominal.id);
        observed[role]++;

        function auditSpan(id, slot) {
          const witness = original.get(id);
          const start = Number(field(witness, 'start'));
          const end = Number(field(witness, 'end'));
          const text = field(witness, 'text');
          const occurrence = Number(field(witness, 'occurrence'));
          check(witness?.type === 'turn.lexical_span' && field(witness, 'source') === nominal.id
            && field(witness, 'turn') === turn && field(witness, 'field') === slot, 'borrowed_lexical_span');
          check(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= source.length
            && source.slice(start, end) === text && attrValues(nominal, slot)[occurrence - 1] === text, 'unwitnessed_argument_text');
          const comparable = spans.filter(wire => field(wire, 'source') === nominal.id && field(wire, 'field') === slot
            && field(wire, 'occurrence') === field(witness, 'occurrence'));
          check(comparable.length === 1 && isDeepStrictEqual(slice.get(id), witness), 'ambiguous_lexical_witness');
        }
        auditSpan(field(argument, 'head_span'), 'head');
        observed.heads++;
        const modifiers = attrValues(argument, 'modifier_span');
        const originalModifiers = spans.filter(wire => field(wire, 'source') === nominal.id && field(wire, 'field') === 'dependent');
        check(isDeepStrictEqual(new Set(modifiers), new Set(originalModifiers.map(wire => wire.id)))
          && modifiers.length === originalModifiers.length, 'modifier_inventory');
        for (const id of modifiers) auditSpan(id, 'dependent');
        observed.modifiers += modifiers.length;
      }
    }
  }
  const argumentsInCircuit = circuit.byType(argumentType);
  check(argumentsInCircuit.length === linked.size && argumentsInCircuit.every(wire => linked.has(wire.id)), 'unattached_arguments');
  observed.directlyTraced = [...traceAfter].filter(id => !traceBefore.has(id)).length;
  check(observed.directlyTraced <= observed.heads + observed.modifiers, 'unexpected_trace_growth');
  const subordinate = spans.filter(span => sources.has(field(span, 'source')));
  observed.availableSubordinateSpans = subordinate.length;
  observed.baselineSubordinateTraces = subordinate.filter(span => traceBefore.has(span.id)).length;
  observed.enrichedSubordinateTraces = subordinate.filter(span => traceAfter.has(span.id)).length;
  check(observed.enrichedSubordinateTraces - observed.baselineSubordinateTraces === observed.directlyTraced, 'non_subordinate_trace_growth');
  return observed;
}

function controlled(auditCommon) {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  const results = {};
  let ordinal = 0;
  function run(name, text, syntax, verify) {
    const conversation = runtime.createConversation('governing-arguments-control:' + ordinal++);
    const { semantics } = conversation.turn({ text, parse: { status: 'parsed', candidateCount: 1, sop: syntax.join('\n') } });
    const input = structuredClone(semantics.wires);
    const bare = interpretLegacySemanticGoals(input, { strategy: 'governing-fallback' });
    const enriched = interpretLegacySemanticGoals(input, strategy);
    auditCommon(input, enriched);
    const measured = audit(input, bare, enriched);
    assert.equal(enriched.roots.length, 1, name);
    verify(enriched, measured, input, bare);
    results[name] = measured;
  }
  const command = [
    '@main syntax.clause form=imperative verb="Check"',
    '@child syntax.clause form=declarative verb="touches" subject=$left complement=$right',
    '@left syntax.nominal head="gauge" dependent="the" dependent="red"',
    '@right syntax.nominal head="gauge" dependent="the" dependent="red"',
    '@link syntax.relation from=$main to=$child marker="whether"',
  ];
  try {
    run('complement_modifiers', 'Prepare to inspect the red gauge.', [
      '@main syntax.clause form=imperative verb="Prepare"',
      '@child syntax.clause form=nonfinite verb="inspect" complement=$item',
      '@item syntax.nominal head="gauge" dependent="the" dependent="red"',
      '@link syntax.relation from=$main to=$child marker="to"',
    ], (result, measured) => {
      assert.equal(measured.complement, 1);
      assert.equal(measured.modifiers, 2);
      assert.equal(measured.directlyTraced, 3);
      assert.equal(measured.unclassifiedDependents, 1);
    });
    run('repeated_words_stay_with_original_role', 'Check whether the red gauge touches the red gauge.', command,
      (result, measured, input, bare) => {
        assert.equal(measured.subject, 1);
        assert.equal(measured.complement, 1);
        const [subject, complement] = roles.map(role => result.circuit.byType(argumentType).find(wire => field(wire, 'role') === role));
        const subjectHead = result.circuit.get(field(subject, 'head_span'));
        const complementHead = result.circuit.get(field(complement, 'head_span'));
        assert.equal(field(subjectHead, 'text'), field(complementHead, 'text'));
        assert.deepEqual([Number(field(subjectHead, 'start')), Number(field(complementHead, 'start'))], [22, 44]);
        const circuit = new Circuit(structuredClone(result.circuit.wires));
        circuit.rewriteWire(subject.id, { head_span: complement.attrs.head_span }, { replace: false });
        // Update the slice as well, so the cross-role witness is what fails.
        const replacement = new Circuit(structuredClone(result.goalCircuits[0].wires));
        replacement.rewriteWire(subject.id, { head_span: complement.attrs.head_span }, { replace: false });
        assert.throws(() => audit(input, bare, { ...result, circuit, goalCircuits: [replacement] }), /borrowed_lexical_span/u);
        const originalSlice = new Circuit(structuredClone(result.goalCircuits[0].wires));
        originalSlice.rewriteWire(subject.id, { dependent: ['$' + originalSlice.byType(dependentType)[0].id] }, { replace: false });
        assert.throws(() => audit(input, bare, { ...result, goalCircuits: [originalSlice] }), /argument_back_reference/u);
      });
    run('same_address_across_roles_abstains', 'Check whether the red gauge touches.', [
      command[0], command[1].replace('$right', '$left'), command[2], command[4],
    ], (result, measured) => {
      assert.equal(measured.subject, 0);
      assert.equal(measured.complement, 0);
      assert.equal(measured.unclassifiedDependents, 1);
    });
    run('relation_target_stays_unattributed', 'Check whether the red gauge touches the red gauge.', [
      ...command, '@competing syntax.relation from=$child to=$right',
    ], (result, measured) => {
      assert.equal(measured.subject, 1);
      assert.equal(measured.complement, 0);
    });
  } finally {
    runtime.close();
  }
  return results;
}

const counters = () => ({ turns: 0, unchangedRoots: 0, enrichedTurns: 0, recoveredTurns: 0, ...measurement() });

export function startArgumentEvaluation({ auditCommon, privateEvidence }) {
  const interventions = controlled(auditCommon);
  const all = counters();
  const byPool = {};
  const projectionHash = createHash('sha256');
  const eligible = [];
  return {
    observe({ input, semantics, fallback, recovered, pool, key, row, ordinal }) {
      const enriched = interpretLegacySemanticGoals(semantics, strategy);
      auditCommon(input, enriched);
      const measured = audit(input, fallback, enriched);
      if (!recovered) check(measured.heads === 0, 'enrichment_outside_fallback_scope');
      for (const report of [all, byPool[pool] ??= counters()]) {
        report.turns++;
        report.unchangedRoots += enriched.roots.length;
        if (recovered) report.recoveredTurns++;
        if (measured.heads) report.enrichedTurns++;
        for (const [name, count] of Object.entries(measured)) report[name] += count;
      }
      projectionHash.update(ordinal + '\0' + formatSop(enriched.circuit.wires.slice(input.length)) + '\0');
      if (privateEvidence && measured.heads) {
        const entry = argumentReviewEntry({ key, ordinal, source: row.text, fallback, enriched });
        if (entry) eligible.push(entry);
      }
    },
    summarize(failures) {
      return { all, byPool, interventions, projectionDigest: projectionHash.digest('hex'),
        ...(privateEvidence && !failures.length ? { privateReview: writeArgumentPacket(eligible) } : {}) };
    },
  };
}
