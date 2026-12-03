import assert from 'node:assert/strict';
import { attrFirst as field, readVal } from '../../../kernel/src/sop.mjs';

const refinementType = 'plan.goal_refinement';
const receiptType = 'plan.refinement_receipt';
const stepType = 'plan.declarative_read_step';
const subgoalType = 'plan.provisional_subgoal';
const blockerType = 'plan.refinement_blocker';
const admitted = new Set([refinementType, receiptType, stepType, subgoalType, blockerType]);
const byType = (wires, type) => wires.filter(wire => wire.type === type);

function refs(wire, slot) {
  return (wire?.attrs?.[slot] ?? []).map(token => {
    const { kind, v } = readVal(token);
    assert.equal(kind, 'ref', 'Expected typed reference for ' + slot);
    return v;
  });
}

function ref(wire, slot) {
  const values = refs(wire, slot);
  assert.ok(values.length <= 1, 'Expected singleton ' + slot);
  return values[0];
}

function setOf(values, label) {
  const unique = new Set(values);
  assert.equal(unique.size, values.length, 'Duplicate ' + label);
  return unique;
}

function sameRefs(wire, slot, expected) {
  assert.deepEqual(setOf(refs(wire, slot), slot), new Set(expected), 'Changed scope for ' + slot);
}

function checkView(result, fieldName, outputs) {
  const values = result[fieldName];
  assert.deepEqual(setOf(values.map(wire => wire.id), fieldName), new Set(outputs.map(wire => wire.id)));
  for (const wire of values) assert.deepEqual(result.circuit.get(wire.id), wire);
}

function relationProof(step, obligation, source) {
  const demand = source.get(ref(step, 'value_demand'));
  assert.equal(field(step, 'result_role'), 'candidate_evidence');
  assert.ok(refs(obligation, 'information_demand').includes(demand?.id), 'Read loss of demand ownership');
  assert.equal(demand.type, 'sem.information_demand');
  assert.equal(ref(demand, 'goal'), ref(obligation, 'goal'));
  assert.equal(ref(demand, 'clause'), ref(obligation, 'clause'));
  assert.equal(field(demand, 'kind'), 'value');
  assert.equal(field(demand, 'scope'), 'matrix');
  assert.equal(refs(obligation, 'information_demand').map(id => source.get(id))
    .filter(wire => field(wire, 'scope') === 'matrix' && ref(wire, 'clause') === ref(obligation, 'clause')).length, 1);
  const scope = source.get(ref(step, 'scope'));
  const assessment = source.get(ref(step, 'assessment'));
  assert.ok(refs(obligation, 'relation_scope').includes(scope?.id), 'Step used another obligation’s relation scope');
  assert.ok(refs(obligation, 'relation_assessment').includes(assessment?.id), 'Step used another obligation’s assessment');
  assert.equal(scope.type, 'sem.native_relation_scope');
  assert.equal(assessment.type, 'sem.native_relation_assessment');
  assert.equal(ref(scope, 'goal'), ref(obligation, 'goal'));
  assert.equal(ref(assessment, 'scope'), scope.id);
  assert.equal(field(assessment, 'status'), 'supported');
  const lexeme = source.get(ref(scope, 'lexeme'));
  assert.equal(lexeme?.type, 'relation.lexeme');
  const subject = field(step, 'subject');
  const predicate = field(step, 'predicate');
  const release = field(lexeme, 'source');
  assert.equal(predicate, field(lexeme, 'predicate'));
  assert.ok(typeof subject === 'string' && subject.startsWith(field(lexeme, 'namespace')));
  const witnesses = refs(step, 'evidence');
  assert.ok(witnesses.length, 'Read step requires observed evidence');
  const edges = witnesses.map(id => {
    assert.ok(refs(obligation, 'relation_evidence').includes(id), 'Unlicensed evidence reference');
    const evidence = source.get(id);
    assert.equal(evidence.type, 'sem.native_relation_evidence');
    const request = source.get(ref(evidence, 'request'));
    const receipt = source.get(ref(evidence, 'receipt'));
    const edge = source.get(ref(evidence, 'edge'));
    assert.ok(refs(obligation, 'relation_request').includes(request?.id));
    assert.ok(refs(obligation, 'relation_receipt').includes(receipt?.id));
    assert.equal(ref(request, 'scope'), scope.id);
    assert.equal(ref(receipt, 'request'), request.id);
    assert.equal(field(receipt, 'status'), 'supported');
    assert.equal(field(receipt, 'subject'), subject);
    assert.ok(refs(receipt, 'edge').includes(edge?.id));
    assert.equal(edge.type, 'kb.edge');
    assert.equal(field(edge, 'subject'), subject);
    assert.equal(field(edge, 'predicate'), predicate);
    assert.equal(field(edge, 'source'), release);
    assert.ok(field(edge, 'source_id'), 'Verified edge lost release provenance');
    return edge.id;
  });
  sameRefs(step, 'edge', edges);
  return edges.map(id => scope.id + '\0' + id);
}

function blockerProof(blocker, obligation, alternatives, source) {
  const reason = field(blocker, 'reason');
  const witnessId = ref(blocker, 'witness');
  const witness = source.get(witnessId);
  const evidenceFields = {
    goal_role_unresolved: 'goal_role_alternative',
    relation_owner_tied: 'relation_assessment',
    relation_scope_ambiguous: 'relation_scope',
    relation_evidence_open: 'relation_scope',
    budget_exceeded: 'relation_receipt',
    dependent_scope_open: 'dependent_relation',
  };
  if (Object.hasOwn(evidenceFields, reason)) assert.ok(refs(obligation, evidenceFields[reason]).includes(witnessId));
  else if (reason === 'response_target_unresolved') {
    assert.ok(alternatives.some(alternative => alternative.id === witnessId
      && [ref(alternative, 'source'), ...refs(alternative, 'target')].includes(obligation.id)));
  } else if (reason === 'composite_activation_unresolved') {
    assert.equal(witnessId, ref(obligation, 'candidate'));
    assert.equal(field(witness, 'activation'), 'unresolved');
  } else if (reason === 'predicate_missing') {
    assert.equal(witnessId, ref(obligation, 'candidate'));
    assert.equal(field(witness, 'predicate_status'), 'missing');
  } else {
    assert.ok(['method_missing', 'value_demand_missing'].includes(reason));
    assert.equal(witnessId, undefined);
  }
}

function compositeProof(subgoal, obligation, source) {
  assert.equal(field(obligation, 'refinement'), 'composite_relationship');
  assert.equal(field(subgoal, 'activation'), 'pending');
  const member = ref(subgoal, 'clause');
  const candidate = source.get(ref(obligation, 'candidate'));
  assert.ok(refs(candidate, 'request_form_clause').includes(member), 'Extrapolated composite member');
  const anchor = source.get(member);
  assert.ok(['imperative', 'interrogative'].includes(field(anchor, 'form')), 'Promoted non-request member');
  const incident = [...new Set([...refs(obligation, 'dependent_relation'), ...refs(obligation, 'coordination_relation')])]
    .filter(id => {
      const link = source.get(id);
      return ref(link, 'from') === member || ref(link, 'to') === member;
    });
  sameRefs(subgoal, 'relation', incident);
  return member;
}

/** Verify relations and obligations without depending on generated A4 IDs or wire order. */
export function verifyRefinement(input, result) {
  const source = new Map(input.map(wire => [wire.id, wire]));
  const outputs = new Map(result.circuit.wires.map(wire => [wire.id, wire]));
  assert.equal(outputs.size, result.circuit.wires.length, 'Duplicate A4 address');
  for (const [id, wire] of source) assert.deepEqual(outputs.get(id), wire, 'A4 changed A3 evidence or dependency');
  const additions = result.circuit.wires.filter(wire => !source.has(wire.id));
  for (const wire of additions) {
    assert.ok(admitted.has(wire.type), 'A4 emitted execution, authorization or an answer');
    for (const [slot, tokens] of Object.entries(wire.attrs)) {
      assert.doesNotMatch(slot, /(?:authoriz|execut|answer|tool|credential|write|command)/iu);
      for (const token of tokens) {
        const { kind, v } = readVal(token);
        if (kind === 'ref') assert.ok(outputs.has(v), 'Dangling A4 reference');
      }
    }
  }
  const [inputReceipt, ...otherInputs] = byType(input, 'plan.goal_preservation');
  const [receipt, ...otherReceipts] = byType(additions, receiptType);
  assert.ok(inputReceipt && !otherInputs.length && receipt && !otherReceipts.length);
  const turn = ref(inputReceipt, 'turn');
  assert.equal(ref(receipt, 'turn'), turn);
  assert.equal(ref(receipt, 'preservation'), inputReceipt.id);
  assert.deepEqual(result.receipt, receipt);

  const obligations = byType(input, 'plan.goal_obligation');
  const inputAlternatives = byType(input, 'plan.goal_constraint_alternative');
  const refinements = byType(additions, refinementType);
  const steps = byType(additions, stepType);
  const subgoals = byType(additions, subgoalType);
  const blockers = byType(additions, blockerType);
  checkView(result, 'refinements', refinements);
  checkView(result, 'steps', steps);
  checkView(result, 'provisionalSubgoals', subgoals);
  sameRefs(receipt, 'refinement', refinements.map(wire => wire.id));
  assert.equal(refinements.length, obligations.length);
  assert.deepEqual(setOf(refinements.map(wire => ref(wire, 'obligation')), 'refinement obligation'),
    new Set(obligations.map(wire => wire.id)), 'A4 merged or invented an obligation');

  const counts = { inputStatus: field(inputReceipt, 'status'), status: result.status, obligations: obligations.length,
    pending: 0, refined: 0, steps: steps.length, subgoals: subgoals.length, blockers: blockers.length, edgeJoins: 0, reasons: {} };
  for (const refinement of refinements) {
    const obligation = source.get(ref(refinement, 'obligation'));
    assert.equal(ref(refinement, 'turn'), turn);
    const status = field(refinement, 'status');
    assert.ok(status === 'pending' || status === 'refined');
    counts[status]++;
    const method = field(refinement, 'method');
    const reason = field(refinement, 'reason');
    if (reason) counts.reasons[reason] = (counts.reasons[reason] ?? 0) + 1;
    if (status === 'pending') assert.ok(reason, 'Pending obligation lacks diagnostic reason');
    const readSteps = steps.filter(wire => ref(wire, 'obligation') === obligation.id);
    const children = subgoals.filter(wire => ref(wire, 'obligation') === obligation.id);
    const relatedBlockers = blockers.filter(wire => ref(wire, 'obligation') === obligation.id);
    sameRefs(refinement, 'blocker', relatedBlockers.map(wire => wire.id));
    sameRefs(refinement, 'step', readSteps.map(wire => wire.id));
    sameRefs(refinement, 'provisional_subgoal', children.map(wire => wire.id));
    for (const blocker of relatedBlockers) blockerProof(blocker, obligation, inputAlternatives, source);
    if (status === 'pending') assert.ok(relatedBlockers.some(blocker => field(blocker, 'reason') === reason));
    if (readSteps.length) {
      assert.equal(field(obligation, 'refinement'), 'information_question');
      assert.equal(method, 'observed_relation_read');
      assert.equal(status, 'refined');
      assert.equal(children.length, 0);
      assert.ok(!refs(obligation, 'goal_role_alternative').length, 'Read step interpreted an unresolved goal role');
      assert.ok(!inputAlternatives.some(wire => [ref(wire, 'source'), ...refs(wire, 'target')].includes(obligation.id)),
        'Read step chose through an unresolved response target');
      const gaps = refs(obligation, 'gap').map(id => field(source.get(id), 'reason'));
      assert.ok(!gaps.some(gap => ['dependent_scope_open', 'predicate_missing'].includes(gap)), 'Read step ignored a blocking gap');
      const edges = readSteps.flatMap(step => {
        assert.equal(ref(step, 'turn'), turn);
        return relationProof(step, obligation, source);
      });
      counts.edgeJoins += setOf(edges, 'edge observation').size;
    }
    if (children.length) {
      assert.equal(method, 'provisional_composite');
      const members = children.map(child => {
        assert.equal(ref(child, 'turn'), turn);
        return compositeProof(child, obligation, source);
      });
      setOf(members, 'provisional member');
    }
    if (field(obligation, 'refinement') === 'composite_relationship') {
      const candidate = source.get(ref(obligation, 'candidate'));
      const group = source.get(ref(obligation, 'coordination'));
      const members = refs(candidate, 'request_form_clause').filter(id => refs(group, 'conjunct').includes(id));
      assert.deepEqual(new Set(children.map(child => ref(child, 'clause'))), new Set(members));
      assert.equal(status, 'pending');
    }
    if (status === 'refined') assert.ok(readSteps.length || children.length, 'Refinement lacks witness');
    if (method) assert.ok(['observed_relation_read', 'provisional_composite'].includes(method), 'Unexpected method claim');
  }
  for (const item of [...steps, ...subgoals, ...blockers]) {
    assert.ok(obligations.some(obligation => obligation.id === ref(item, 'obligation')), 'A4 produced evidence for a nonexistent obligation');
  }
  const expectedStatus = !obligations.length ? counts.inputStatus
    : counts.refined === obligations.length ? 'refined' : counts.refined ? 'mixed' : 'pending';
  assert.equal(field(receipt, 'status'), expectedStatus);
  assert.equal(result.status, expectedStatus);
  return counts;
}

export function verifyControl(counts, control) {
  if (control.assessment === 'supported' && control.permitsRead !== false) {
    assert.equal(counts.refined, 1, 'Supported SQLite observation did not refine');
    assert.equal(counts.pending, control.pending ?? 0);
    assert.ok(counts.steps > 0);
    assert.equal(counts.edgeJoins, control.edges, 'Supported refinement lost verified observations');
  } else {
    assert.equal(counts.pending, 1, 'Ambiguous or unproved SQLite control left pending state');
    assert.equal(counts.steps, 0, 'Unresolved evidence licensed a read observation');
    assert.equal(counts.edgeJoins, 0);
    assert.equal(counts.reasons[control.pendingReason], 1, 'Expected scoped blocker reason');
  }
}
