import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { interpretSemanticGoals, projectNativeRelationEvidence } from '../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../planning/src/index.mjs';
import { lowerNativeRefinement } from '../src/index.mjs';
import { admitNativeLowering } from '../src/native-lowering-contract.mjs';

const namespace = 'http://www.wikidata.org/entity/';
const predicate = 'http://www.wikidata.org/prop/direct/P36';
const query = (id, owner) => `
@${id} syntax.clause form=interrogative verb="is" subject=$${id}.property complement=$${id}.what
@${id}.what syntax.nominal head="What"
@${id}.property syntax.nominal head="capital"
@${id}.owner syntax.nominal head="${owner}"
@${id}.edge syntax.relation from=$${id}.property to=$${id}.owner marker="of"`;

function handoff(a2) {
  return refinePlanningGoals(preserveSemanticGoals(a2.circuit).circuit);
}

function readHandoff(source) {
  const c = new Circuit();
  const edge = (id, subject, object) => c.makeWire(id, 'kb.edge', {
    subject: namespace + subject, predicate, object: namespace + object,
    source: 'wikidata5m', source_id: 'frozen:' + id,
  }, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' });
  const store = openKnowledgeStore({
    storage: 'memory',
    aliases: [[namespace + 'A', 'Country Alpha'], [namespace + 'B', 'Country Beta']],
    edges: [edge('alpha.first', 'A', 'A1'), edge('alpha.second', 'A', 'A2'), edge('beta.first', 'B', 'B1')],
  });
  try {
    return handoff(projectNativeRelationEvidence(parseSop(source), { knowledgeStore: store }));
  } finally { store.close(); }
}

const plain = source => handoff(interpretSemanticGoals(parseSop(source)));
const withAttributes = (wires, id, attrs) => wires.map(wire =>
  wire.id === id ? { ...wire, attrs: { ...wire.attrs, ...attrs } } : wire);

function bindings(a5, invocation) {
  return Object.fromEntries(attrValues(invocation, 'argument').map(id => {
    const wire = a5.circuit.get(id);
    return [field(a5.circuit.get(field(wire, 'port')), 'name'), wire];
  }));
}

test('a captured multi-value read lowers to a local candidate-evidence invocation with exact inputs', () => {
  const a4 = readHandoff(query('lookup', 'Country Alpha'));
  const a5 = lowerNativeRefinement(a4.circuit);
  const [step] = a4.steps;
  const [invocation] = a5.invocations;
  assert.equal(a5.status, 'lowered');
  assert.equal(a5.invocations.length, 1);
  assert.deepEqual(a5.circuit.wires.slice(0, a4.circuit.wires.length), a4.circuit.wires);
  const signature = a5.circuit.get(field(invocation, 'signature'));
  assert.equal(field(signature, 'operation'), 'project_relation_observations');
  assert.equal(field(signature, 'purity'), 'local_projection');
  assert.equal(field(invocation, 'step'), step.id);
  assert.equal(field(invocation, 'refinement'), a4.refinements[0].id);
  const args = bindings(a5, invocation);
  assert.equal(field(args.subject, 'text'), namespace + 'A');
  assert.equal(field(args.predicate, 'text'), predicate);
  assert.deepEqual(attrValues(args.evidence, 'reference'), attrValues(step, 'evidence'));
  assert.deepEqual(attrValues(args.edges, 'reference'), attrValues(step, 'edge'));
  assert.deepEqual(attrValues(args.edges, 'reference').sort(), ['alpha.first', 'alpha.second']);

  const destination = a5.circuit.get(field(invocation, 'destination'));
  assert.equal(field(destination, 'scope'), field(step, 'scope'));
  assert.equal(field(destination, 'value_demand'), field(step, 'value_demand'));
  assert.equal(field(destination, 'obligation'), field(step, 'obligation'));
  assert.equal(field(destination, 'result_role'), 'candidate_evidence');
  assert.equal(field(a5.dispositions[0], 'status'), 'lowered');
  assert.equal(field(a5.dispositions[0], 'invocation'), invocation.id);
  assert.ok(a5.circuit.wires.every(wire => !wire.type.startsWith('tool.') && !wire.type.startsWith('exec.')));
});

test('mixed and pending plans retain each obligation and carry original unresolved reasons', () => {
  const a4 = readHandoff(query('lookup', 'Country Alpha') + '\n@act syntax.clause form=imperative verb="pause"');
  const a5 = lowerNativeRefinement(a4.circuit);
  assert.equal(a5.status, 'mixed');
  assert.equal(a5.invocations.length, 1);
  assert.deepEqual(a5.dispositions.map(wire => field(wire, 'status')).sort(), ['lowered', 'pending']);
  const pending = a5.dispositions.find(wire => field(wire, 'status') === 'pending');
  const upstream = a5.circuit.get(field(pending, 'refinement'));
  assert.equal(field(pending, 'reason'), field(upstream, 'reason'));
  assert.equal(field(pending, 'obligation'), field(upstream, 'obligation'));
  assert.equal(field(pending, 'invocation'), undefined);

  const composite = plain(`
@first syntax.clause form=imperative verb="describe"
@second syntax.clause form=imperative verb="report"
@joint syntax.coordination conjunct=$first conjunct=$second conjunction="or"`);
  const pendingA5 = lowerNativeRefinement(composite.circuit);
  assert.equal(pendingA5.status, 'pending');
  assert.deepEqual(pendingA5.invocations, []);
  assert.equal(field(pendingA5.dispositions[0], 'reason'), 'composite_activation_unresolved');
  assert.equal(pendingA5.circuit.byType('plan.provisional_subgoal').length, 2);
});

test('missing syntax and unlicensed goals retain distinct receipts with empty invocation inventories', () => {
  for (const [source, expected] of [['', 'missing_syntax'], ['@x syntax.clause form=declarative verb="occurred"', 'no_licensed_goal']]) {
    const a4 = plain(source);
    const a5 = lowerNativeRefinement(a4.circuit);
    assert.equal(a5.status, expected);
    assert.equal(field(a5.receipt, 'refinement'), a4.receipt.id);
    assert.deepEqual(a5.invocations, []);
    assert.deepEqual(a5.dispositions, []);
    assert.deepEqual(a5.destinations, []);
  }
});

test('forged cross-owner scopes, partial observations and unsupported refined method claims are rejected', () => {
  const a4 = readHandoff(query('left', 'Country Alpha') + '\n' + query('right', 'Country Beta'));
  const [step, other] = a4.steps;
  assert.throws(() => lowerNativeRefinement(withAttributes(a4.circuit.wires, step.id, { scope: other.attrs.scope })),
    /read scope does not uniquely belong/u);
  assert.throws(() => lowerNativeRefinement(withAttributes(a4.circuit.wires, step.id, { evidence: other.attrs.evidence, edge: other.attrs.edge })),
    /differ from its scoped observations/u);
  const alpha = a4.steps.find(wire => field(wire, 'subject') === namespace + 'A');
  assert.throws(() => lowerNativeRefinement(withAttributes(a4.circuit.wires, alpha.id, { edge: alpha.attrs.edge.slice(0, 1) })),
    /differ from its scoped observations/u);
  assert.throws(() => lowerNativeRefinement(withAttributes(a4.circuit.wires, a4.refinements[0].id, { method: ['provisional_composite'] })),
    /refined read must cite its own available information obligation/u);
  assert.throws(() => lowerNativeRefinement([...a4.circuit.wires, ...parseSop('@unlicensed tool.invoke operation=execute')]),
    /typed A3 wire/u);
});

test('renamed and reordered A4 input, including a policy-name collision, keeps the original observation set', () => {
  const a4 = readHandoff(query('lookup', 'Country Alpha'));
  const [step] = a4.steps;
  const a4Types = new Set(['plan.refinement_receipt', 'plan.goal_refinement', 'plan.declarative_read_step']);
  const names = new Map(a4.circuit.wires.filter(wire => a4Types.has(wire.type)).map((wire, index) =>
    [wire.id, wire.id === step.id ? 'native_lowering.captured_read' : 'caller.refinement.' + index]));
  const renamed = a4.circuit.wires.map(wire => ({
    id: names.get(wire.id) ?? wire.id, type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).reverse().map(([key, tokens]) => [key, tokens.map(token =>
      token.startsWith('$') && names.has(token.slice(1)) ? '$' + names.get(token.slice(1)) : token).reverse()])),
  })).reverse();
  const original = structuredClone(renamed);
  const a5 = lowerNativeRefinement(renamed);
  const [invocation] = a5.invocations;
  assert.equal(a5.status, 'lowered');
  assert.deepEqual(renamed, original);
  assert.deepEqual(a5.circuit.wires.slice(0, renamed.length), renamed);
  assert.equal(field(invocation, 'step'), names.get(step.id));
  assert.notEqual(field(invocation, 'signature'), names.get(step.id));
  assert.deepEqual(attrValues(bindings(a5, invocation).edges, 'reference'), attrValues(step, 'edge').reverse());
});

test('a missing signature reports the admitted step and disappears when the SOP catalog binds it', () => {
  const a4 = readHandoff(query('lookup', 'Country Alpha'));
  const original = structuredClone(a4.circuit.wires);
  const missing = lowerNativeRefinement(a4.circuit, { catalog: [] });
  const [gap] = missing.capabilityGaps;
  assert.equal(a4.status, 'refined');
  assert.deepEqual(a4.capabilityGaps, []);
  assert.equal(missing.status, 'unsupported_method');
  assert.equal(missing.capabilityGaps.length, 1);
  assert.equal(field(gap, 'kind'), 'signature_missing');
  assert.equal(field(gap, 'required_signature_method'), field(a4.refinements[0], 'method'));
  assert.equal(field(gap, 'step'), a4.steps[0].id);
  assert.equal(field(gap, 'parameter'), field(a4.steps[0], 'value_demand'));
  assert.deepEqual(attrValues(gap, 'evidence'), attrValues(a4.steps[0], 'evidence'));
  assert.deepEqual(admitNativeLowering(missing.circuit).capabilityGaps, [gap]);
  assert.throws(() => admitNativeLowering(withAttributes(missing.circuit.wires, gap.id, {
    required_signature_method: ['another_method'],
  })), /capability gap changes/u);

  const catalog = parseSop(`
@local.capture lower.native_signature method=observed_relation_read operation=project_relation_observations purity=local_projection
@local.capture.evidence lower.native_port signature=$local.capture name=evidence source_slot=evidence kind=reference
@local.capture.edges lower.native_port signature=$local.capture name=edges source_slot=edge kind=reference
@local.capture.subject lower.native_port signature=$local.capture name=subject source_slot=subject kind=string
@local.capture.predicate lower.native_port signature=$local.capture name=predicate source_slot=predicate kind=string
  `);
  const restored = lowerNativeRefinement(a4.circuit, { catalog });
  assert.equal(restored.status, 'lowered');
  assert.deepEqual(restored.capabilityGaps, []);
  assert.equal(field(restored.invocations[0], 'signature'), 'local.capture');
  assert.deepEqual(a4.circuit.wires, original);
});

test('method gaps preserve evidence and follow their blocker even when another reason ranks first', () => {
  const a4 = plain(`
@ask syntax.clause form=interrogative verb="is" subject=$place complement=$what
@place syntax.nominal head="meeting point"
@what syntax.nominal head="What"
@act syntax.clause form=imperative verb="pause"
@condition syntax.clause form=declarative verb="agree"
@guard syntax.relation from=$act to=$condition marker="if"
  `);
  assert.equal(a4.capabilityGaps.length, 2);
  assert.equal(field(a4.refinements.find(wire => field(wire, 'reason') === 'dependent_scope_open'), 'status'), 'pending');
  assert.ok(a4.capabilityGaps.some(gap => attrValues(gap, 'other_blocker').some(id =>
    field(a4.circuit.get(id), 'reason') === 'dependent_scope_open')));
  for (const gap of a4.capabilityGaps) {
    const obligation = a4.circuit.get(field(gap, 'obligation'));
    const blocker = a4.circuit.get(field(gap, 'blocker'));
    assert.equal(field(gap, 'goal'), field(obligation, 'goal'));
    assert.equal(field(gap, 'candidate'), field(obligation, 'candidate'));
    assert.equal(field(blocker, 'reason'), 'method_missing');
    assert.deepEqual(attrValues(gap, 'parameter'), attrValues(obligation, 'information_demand'));
  }
  const [first, second] = a4.capabilityGaps;
  assert.throws(() => lowerNativeRefinement(withAttributes(a4.circuit.wires, first.id, { goal: second.attrs.goal })),
    /capability gap changes/u);
  assert.deepEqual(lowerNativeRefinement(a4.circuit).capabilityGaps, []);
});
