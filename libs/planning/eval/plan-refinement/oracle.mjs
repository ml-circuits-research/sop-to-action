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

function supportedJoin(obligation, scope, source, id) {
  const lexeme = source.get(ref(scope, 'lexeme'));
  const evidence = source.get(id);
  const request = source.get(ref(evidence, 'request'));
  const receipt = source.get(ref(evidence, 'receipt'));
  const edge = source.get(ref(evidence, 'edge'));
  const subject = field(receipt, 'subject');
  const namespace = field(lexeme, 'namespace');
  if (lexeme?.type !== 'relation.lexeme' || evidence?.type !== 'sem.native_relation_evidence'
      || request?.type !== 'sem.native_relation_request' || receipt?.type !== 'sem.native_relation_receipt'
      || edge?.type !== 'kb.edge' || !refs(obligation, 'relation_evidence').includes(id)
      || !refs(obligation, 'relation_request').includes(request.id) || !refs(obligation, 'relation_receipt').includes(receipt.id)
      || ref(request, 'scope') !== scope.id || ref(receipt, 'request') !== request.id
      || field(receipt, 'status') !== 'supported' || !refs(receipt, 'edge').includes(edge.id)
      || typeof namespace !== 'string' || typeof subject !== 'string' || !subject.startsWith(namespace)
      || field(edge, 'subject') !== subject || field(edge, 'predicate') !== field(lexeme, 'predicate')
      || field(edge, 'source') !== field(lexeme, 'source') || !field(edge, 'source_id')) return null;
  return { id, subject, request: request.id, receipt: receipt.id, edge: edge.id };
}

function scopeObservations(obligation, scope, source) {
  if (scope?.type !== 'sem.native_relation_scope' || ref(scope, 'goal') !== ref(obligation, 'goal')) return [];
  return refs(obligation, 'relation_evidence').map(id => supportedJoin(obligation, scope, source, id)).filter(Boolean);
}

function tiedProof(obligation, scope, source) {
  const assessment = refs(obligation, 'relation_assessment').map(id => source.get(id))
    .find(wire => wire?.type === 'sem.native_relation_assessment' && ref(wire, 'scope') === scope?.id
      && field(wire, 'status') === 'tied');
  if (!assessment) return null;
  const joined = scopeObservations(obligation, scope, source);
  if (new Set(joined.map(row => row.subject)).size < 2) return null;
  const scopedRequests = refs(obligation, 'relation_request').map(id => source.get(id))
    .filter(wire => wire?.type === 'sem.native_relation_request' && ref(wire, 'scope') === scope.id);
  const complete = scopedRequests.length > 1 && scopedRequests.every(request => {
    const receipts = refs(obligation, 'relation_receipt').map(id => source.get(id))
      .filter(wire => wire?.type === 'sem.native_relation_receipt' && ref(wire, 'request') === request.id);
    return receipts.length === 1 && field(receipts[0], 'status') === 'supported'
      && refs(receipts[0], 'edge').length > 0
      && refs(receipts[0], 'edge').every(edge => joined.some(row => row.receipt === receipts[0].id && row.edge === edge));
  });
  return { assessment, joined, complete };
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
  assert.equal(predicate, field(lexeme, 'predicate'));
  assert.ok(typeof subject === 'string' && subject.startsWith(field(lexeme, 'namespace')));
  const witnesses = refs(step, 'evidence');
  assert.ok(witnesses.length, 'Read step requires observed evidence');
  const edges = witnesses.map(id => {
    const joined = supportedJoin(obligation, scope, source, id);
    assert.ok(joined, 'Read step cites invalid or unscoped evidence');
    assert.equal(joined.subject, subject);
    return joined.edge;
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
    relation_selection_unresolved: 'relation_scope',
    budget_exceeded: 'relation_receipt',
    dependent_scope_open: 'dependent_relation',
  };
  if (Object.hasOwn(evidenceFields, reason)) {
    assert.ok(refs(obligation, evidenceFields[reason]).includes(witnessId));
    if (reason === 'relation_evidence_open') {
      assert.ok(!tiedProof(obligation, witness, source)?.complete,
        'Complete tied observations cannot be diagnosed as missing evidence');
      assert.equal(scopeObservations(obligation, witness, source).length, 0, 'Observed evidence cannot be diagnosed as missing');
    }
    if (reason === 'relation_selection_unresolved') {
      const joined = scopeObservations(obligation, witness, source);
      assert.ok(joined.length, 'Unresolved selection lacks observations');
      assert.ok(!tiedProof(obligation, witness, source), 'Supported tied observations require an owner tie');
      sameRefs(blocker, 'evidence', joined.map(row => row.id));
    }
    if (reason === 'relation_owner_tied') {
      assert.equal(field(witness, 'status'), 'tied');
      const scope = source.get(ref(witness, 'scope'));
      const tied = tiedProof(obligation, scope, source);
      if (tied) sameRefs(blocker, 'evidence', tied.joined.map(row => row.id));
      else sameRefs(blocker, 'evidence', []);
    }
  }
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

function directPorts(clause) {
  return [...refs(clause, 'subject'), ...refs(clause, 'complement')];
}

function compositeProof(subgoal, obligation, source, native) {
  assert.equal(field(obligation, 'refinement'), 'composite_relationship');
  assert.equal(field(subgoal, 'activation'), 'pending');
  const member = ref(subgoal, 'clause');
  const candidate = source.get(ref(obligation, 'candidate'));
  assert.ok(refs(candidate, 'request_form_clause').includes(member), 'Extrapolated composite member');
  const anchor = source.get(member);
  assert.ok(['imperative', 'interrogative'].includes(field(anchor, 'form')), 'Promoted non-request member');
  const dependencies = refs(obligation, 'dependent_relation').filter(id => ref(source.get(id), 'from') === member);
  const clauses = native.filter(wire => wire.type === 'syntax.clause');
  const ports = new Set(clauses.flatMap(directPorts));
  const otherPorts = new Set(clauses.filter(clause => clause.id !== member).flatMap(directPorts));
  const conjuncts = new Set(native.filter(wire => wire.type === 'syntax.coordination').flatMap(wire => refs(wire, 'conjunct')));
  const ownedNominal = id => directPorts(anchor).includes(id) && !otherPorts.has(id) && !conjuncts.has(id)
    && source.get(id)?.type === 'syntax.nominal';
  const qualifiers = [];
  const incident = [];
  for (const id of refs(obligation, 'coordination_relation')) {
    const link = source.get(id);
    const start = ref(link, 'from');
    const end = ref(link, 'to');
    if (start === member || end === member) incident.push(id);
    else if (ownedNominal(start) && !otherPorts.has(end) && source.get(end)?.type === 'syntax.nominal'
        && field(link, 'attachment') === undefined
        && !native.some(wire => wire.type === 'syntax.relation' && wire.id !== id && ref(wire, 'to') === end)) {
      qualifiers.push(id);
    }
  }
  sameRefs(subgoal, 'relation', [...new Set([...dependencies, ...incident, ...qualifiers])]);
  sameRefs(subgoal, 'nominal_qualifier', qualifiers);
  const restrictions = refs(obligation, 'owned_constraint').filter(id => {
    const restriction = source.get(id);
    if (restriction?.type !== 'sem.owned_response_constraint_candidate' || ref(restriction, 'goal') !== ref(obligation, 'goal')
        || ref(restriction, 'producer') !== member || ref(restriction, 'clause') !== member) return false;
    const edge = source.get(ref(restriction, 'relation'));
    const from = ref(edge, 'from');
    const operand = ref(restriction, 'operand');
    return edge?.type === 'syntax.relation' && ref(edge, 'to') === operand
      && (from === member || (refs(anchor, 'complement').includes(from) && ownedNominal(from)))
      && field(edge, 'attachment') === undefined && !edge.attrs.negation?.length
      && !ports.has(operand) && !conjuncts.has(operand)
      && !native.some(wire => wire.type === 'syntax.relation' && wire.id !== edge.id && ref(wire, 'to') === operand);
  });
  sameRefs(subgoal, 'owned_constraint', restrictions);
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
  const outcome = source.get(ref(inputReceipt, 'outcome'));
  const native = refs(outcome, 'syntax').map(id => source.get(id));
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
    for (const id of refs(obligation, 'relation_scope')) {
      const tied = tiedProof(obligation, source.get(id), source);
      if (!tied?.complete) continue;
      assert.ok(relatedBlockers.some(blocker => field(blocker, 'reason') === 'relation_owner_tied'
        && ref(blocker, 'witness') === tied.assessment.id), 'Supported tied owners lost their tie diagnosis');
      assert.equal(status, 'pending');
      assert.equal(readSteps.length, 0);
    }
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
        return compositeProof(child, obligation, source, native);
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
