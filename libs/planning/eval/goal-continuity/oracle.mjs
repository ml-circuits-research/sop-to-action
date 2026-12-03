import assert from 'node:assert/strict';
import { attrFirst as field, readVal } from '../../../kernel/src/sop.mjs';

const obligationType = 'plan.goal_obligation';
const alternativeType = 'plan.goal_constraint_alternative';
const receiptType = 'plan.goal_preservation';
const gapType = 'plan.goal_gap';
const admitted = new Set([obligationType, alternativeType, receiptType, gapType]);
const byType = (wires, type) => wires.filter(wire => wire.type === type);

function refs(wire, slot) {
  return (wire?.attrs?.[slot] ?? []).map(token => {
    const { kind, v } = readVal(token);
    assert.equal(kind, 'ref', 'Expected a typed reference for ' + slot);
    return v;
  });
}

function ref(wire, slot) {
  const values = refs(wire, slot);
  assert.ok(values.length <= 1, 'Expected a single reference for ' + slot);
  return values[0];
}

function sameRefs(wire, slot, evidence) {
  const obtained = refs(wire, slot);
  assert.equal(new Set(obtained).size, obtained.length, 'Duplicate ' + slot + ' evidence');
  assert.deepEqual(new Set(obtained), new Set(evidence), 'Changed scope for ' + slot);
}

const statusNames = new Set(['goal_hypotheses', 'no_licensed_goal', 'missing_syntax']);
const evidenceFields = new Set(['goal', 'turn', 'candidate', 'clause', 'coordination', 'dependent_relation',
  'coordination_relation', 'information_demand', 'owned_constraint', 'participant_site',
  'participant_option', 'participant_preference', 'conversation_role', 'disposition', 'refinement', 'gap',
  'relation_scope', 'relation_assessment', 'relation_request', 'relation_receipt', 'relation_evidence', 'goal_role_alternative']);
const alternativeFields = new Set(['evidence', 'goal_group', 'turn', 'source', 'target', 'scope', 'disposition']);
const receiptFields = new Set(['outcome', 'turn', 'goal_group', 'obligation', 'constraint_alternative', 'status', 'reason']);

function verifySlots(wire, fields) {
  assert.ok(Object.keys(wire.attrs).every(slot => fields.has(slot)), 'Unexpected authority or evidence field on ' + wire.type);
}

function owned(input, type, ownerField, expected) {
  return byType(input, type).filter(wire => expected.has(ref(wire, ownerField))).map(wire => wire.id);
}

/** Compare meaning and ownership, ignoring A3 wire identities and output order. */
export function verifyContinuity(input, result) {
  const original = new Map(input.map(wire => [wire.id, wire]));
  const outputs = new Map(result.circuit.wires.map(wire => [wire.id, wire]));
  assert.equal(outputs.size, result.circuit.wires.length, 'Duplicate output address');
  for (const [id, wire] of original) assert.deepEqual(outputs.get(id), wire, 'A3 changed original A2 evidence');
  const additions = result.circuit.wires.filter(wire => !original.has(wire.id));
  assert.ok(additions.every(wire => admitted.has(wire.type)), 'A3 emitted action or execution authority');
  for (const wire of additions) {
    for (const token of Object.values(wire.attrs).flat()) {
      const { kind, v } = readVal(token);
      if (kind === 'ref') assert.ok(outputs.has(v), 'A3 emitted a dangling reference');
    }
  }

  const [outcome, ...outcomeVariants] = byType(input, 'sem.interpretation_outcome');
  const [receipt, ...receiptVariants] = byType(additions, receiptType);
  assert.ok(outcome && !outcomeVariants.length && receipt && !receiptVariants.length);
  verifySlots(receipt, receiptFields);
  const status = field(outcome, 'status');
  assert.ok(statusNames.has(status));
  assert.equal(result.status, status);
  assert.equal(field(receipt, 'status'), status);
  assert.equal(field(receipt, 'reason'), field(outcome, 'reason'));
  assert.equal(ref(receipt, 'outcome'), outcome.id);
  const turn = ref(outcome, 'turn');
  assert.equal(ref(receipt, 'turn'), turn);
  const groupId = ref(outcome, 'goal_group');
  const currentClauses = new Set(refs(outcome, 'clause'));
  assert.equal(ref(receipt, 'goal_group'), groupId);
  assert.deepEqual(result.receipt, receipt);

  const goals = byType(input, 'sem.request_goal');
  const records = byType(additions, obligationType);
  const obligations = new Map(records.map(wire => [ref(wire, 'goal'), wire]));
  assert.equal(records.length, goals.length, 'Expected one obligation per existing A2 goal');
  assert.equal(obligations.size, goals.length, 'A3 merged or duplicated goals');
  assert.equal(goals.length > 0, status === 'goal_hypotheses');
  assert.deepEqual(new Set(goals.map(wire => wire.id)), new Set(refs(outcome, 'goal')));
  sameRefs(receipt, 'obligation', records.map(wire => wire.id));
  assert.deepEqual(new Set(result.obligations.map(wire => wire.id)), new Set(records.map(wire => wire.id)));
  for (const wire of result.obligations) assert.deepEqual(outputs.get(wire.id), wire);
  if (groupId) {
    const group = original.get(groupId);
    assert.equal(group.type, 'sem.syntax_goal_group');
    assert.deepEqual(new Set(refs(group, 'goal')), new Set(obligations.keys()), 'A3 lost a group member');
  }

  const counts = { status, goals: goals.length, groups: Number(Boolean(groupId)), composite: 0, gaps: 0,
    alternatives: 0, demands: 0, ownedConstraints: 0, sites: 0, options: 0, preferences: 0, roles: 0,
    roleAlternatives: 0, relationScopes: 0, relationAssessments: 0, relationRequests: 0, relationReceipts: 0, relationEvidence: 0 };
  for (const goal of goals) {
    const obligation = obligations.get(goal.id);
    assert.ok(obligation);
    verifySlots(obligation, evidenceFields);
    const candidate = original.get(ref(goal, 'candidate'));
    assert.ok(candidate);
    assert.equal(ref(obligation, 'candidate'), candidate.id);
    assert.equal(ref(obligation, 'turn'), turn);
    assert.equal(field(obligation, 'disposition'), 'open');

    const clause = ref(goal, 'clause'), coordination = ref(goal, 'coordination');
    assert.notEqual(Boolean(clause), Boolean(coordination));
    assert.equal(ref(obligation, 'clause'), clause);
    assert.equal(ref(obligation, 'coordination'), coordination);
    counts.composite += Number(Boolean(coordination));
    const form = field(original.get(clause), 'form');
    const refinement = coordination ? 'composite_relationship' : form === 'interrogative' ? 'information_question' : 'requested_action';
    assert.equal(field(obligation, 'refinement'), refinement);
    const relations = refs(candidate, 'dependent_relation');
    const clauses = new Set(coordination ? refs(candidate, 'scoped_clause')
      : [clause, ...relations.map(id => ref(original.get(id), 'to'))]);
    const direct = new Set([goal.id]);
    const scoped = (type, additionallyInScope = () => true) => byType(input, type)
      .filter(wire => direct.has(ref(wire, 'goal')) && clauses.has(ref(wire, 'clause')) && additionallyInScope(wire))
      .map(wire => wire.id);
    const sites = scoped('sem.participant_site');
    const gaps = refs(obligation, 'gap').map(id => {
      const record = outputs.get(id);
      assert.equal(record.type, gapType);
      verifySlots(record, new Set(['goal', 'reason']));
      assert.equal(ref(record, 'goal'), goal.id);
      return field(record, 'reason');
    });
    assert.equal(gaps.length, new Set(gaps).size);
    const expectedGaps = [
      ...(field(candidate, 'predicate_status') === 'missing' ? ['predicate_missing'] : []),
      ...(refs(candidate, 'unattached_clause').length ? ['unattached_clauses'] : []),
      ...(relations.length ? ['dependent_scope_open'] : []),
      ...(sites.length ? ['participant_reference_open'] : []),
    ];
    assert.deepEqual(new Set(gaps), new Set(expectedGaps));
    counts.gaps += gaps.length;

    sameRefs(obligation, 'dependent_relation', relations);
    sameRefs(obligation, 'coordination_relation', refs(candidate, 'coordination_relation'));
    const demands = scoped('sem.information_demand');
    const constraints = byType(input, 'sem.owned_response_constraint_candidate')
      .filter(wire => ref(wire, 'goal') === goal.id && currentClauses.has(ref(wire, 'clause')) && clauses.has(ref(wire, 'producer')))
      .map(wire => wire.id);
    const options = owned(input, 'sem.participant_option', 'site', new Set(sites));
    const preferences = owned(input, 'sem.participant_preference', 'option', new Set(options));
    const roles = byType(input, 'sem.conversation_role').filter(wire => ref(wire, 'turn') === turn
      && clauses.has(ref(wire, 'clause'))).map(wire => wire.id);
    const roleAlternatives = owned(input, 'sem.goal_role_alternative', 'goal', direct);
    const scopes = scoped('sem.native_relation_scope');
    const assessments = owned(input, 'sem.native_relation_assessment', 'scope', new Set(scopes));
    const requests = owned(input, 'sem.native_relation_request', 'scope', new Set(scopes));
    const receipts = owned(input, 'sem.native_relation_receipt', 'request', new Set(requests));
    const observations = owned(input, 'sem.native_relation_evidence', 'request', new Set(requests));
    for (const [slot, key, list] of [
      ['information_demand', 'demands', demands], ['owned_constraint', 'ownedConstraints', constraints],
      ['participant_site', 'sites', sites], ['participant_option', 'options', options],
      ['participant_preference', 'preferences', preferences], ['conversation_role', 'roles', roles],
      ['goal_role_alternative', 'roleAlternatives', roleAlternatives], ['relation_scope', 'relationScopes', scopes],
      ['relation_assessment', 'relationAssessments', assessments], ['relation_request', 'relationRequests', requests],
      ['relation_receipt', 'relationReceipts', receipts], ['relation_evidence', 'relationEvidence', observations],
    ]) {
      sameRefs(obligation, slot, list);
      counts[key] += list.length;
    }
  }
  assert.equal(byType(additions, gapType).length, counts.gaps, 'Unowned planning gap');

  const semanticAlternatives = byType(input, 'sem.response_constraint_candidate');
  const alternatives = byType(additions, alternativeType);
  const byEvidence = new Map(alternatives.map(wire => [ref(wire, 'evidence'), wire]));
  assert.equal(alternatives.length, semanticAlternatives.length);
  assert.equal(byEvidence.size, semanticAlternatives.length);
  sameRefs(receipt, 'constraint_alternative', alternatives.map(wire => wire.id));
  assert.deepEqual(new Set(result.constraintAlternatives.map(wire => wire.id)), new Set(alternatives.map(wire => wire.id)));
  for (const wire of result.constraintAlternatives) assert.deepEqual(outputs.get(wire.id), wire);
  for (const evidence of semanticAlternatives) {
    const alternative = byEvidence.get(evidence.id);
    assert.ok(alternative, 'Unresolved constraint alternative lost');
    verifySlots(alternative, alternativeFields);
    assert.equal(ref(alternative, 'goal_group'), ref(evidence, 'group'));
    assert.equal(ref(alternative, 'goal_group'), groupId);
    assert.equal(ref(alternative, 'turn'), turn);
    assert.equal(ref(alternative, 'source'), obligations.get(ref(evidence, 'source')).id);
    sameRefs(alternative, 'target', refs(evidence, 'target').map(goal => obligations.get(goal).id));
    assert.equal(field(alternative, 'scope'), field(evidence, 'scope'));
    assert.equal(field(alternative, 'disposition'), 'open');
  }
  counts.alternatives = alternatives.length;
  return counts;
}
