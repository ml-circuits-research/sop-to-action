import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { openConversationHistory } from '../../memory/src/history.mjs';
import { interpretSemanticGoals } from '../../semantics/src/interpret-goals.mjs';
import { projectNativeRelationEvidence } from '../../semantics/src/native-relation-evidence.mjs';
import { createNativeSemanticSession } from '../../semantics/src/native-session.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../src/index.mjs';

const browserPack = new URL('../../../knowledge/data/browser.sqlite', import.meta.url);
const entity = 'http://www.wikidata.org/entity/';
const predicate = 'http://www.wikidata.org/prop/direct/P';
const fromA2 = a2 => refinePlanningGoals(preserveSemanticGoals(a2.circuit).circuit);
const native = source => fromA2(interpretSemanticGoals(parseSop(source)));
const ids = wires => wires.map(wire => wire.id).sort();

function query(property, owner, { demand = 'value', extra = '' } = {}) {
  const complement = {
    value: 'complement=$q',
    yes_no: '',
    reason: 'modifier="why"',
    quantity: 'complement=$amount',
  }[demand];
  return parseSop(`
@current dialogue.current position=3 speaker=user
@property syntax.nominal head="${property}"
@owner syntax.nominal head="${owner}"
@q syntax.nominal head="What"
@amount syntax.nominal dependent="how" dependent="many" head="copies"
@lookup syntax.clause form=interrogative verb="is" subject=$property ${complement}
@edge syntax.relation from=$property to=$owner marker="of"
${extra}`);
}

function memory() {
  const factory = new Circuit();
  const make = (id, subject, object) => factory.makeWire('fixture.' + id, 'kb.edge', {
    subject: entity + subject, predicate: predicate + '36', object: entity + object,
    source: 'wikidata5m', source_id: 'fixture:' + id,
  }, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' });
  return openKnowledgeStore({
    storage: 'memory',
    aliases: [[entity + 'QCountryA', 'Country Alpha'], [entity + 'QCountryB', 'Country Beta'], [entity + 'QMany', 'Many matches']],
    edges: [make('a', 'QCountryA', 'QCityA'), make('b', 'QCountryB', 'QCityB'),
      make('other-a', 'QCountryA', 'QOtherCity'),
      ...Array.from({ length: 17 }, (_, index) => make(String(index), 'QMany', 'QCity' + index))],
  });
}

function blockers(result, refinement) {
  return attrValues(refinement, 'blocker').map(id => result.circuit.get(id));
}

test('a verified value demand produces only its own exact observed relation evidence', t => {
  const knowledgeStore = memory();
  t.after(() => knowledgeStore.close());
  const a2 = projectNativeRelationEvidence(query('capital', 'Country Alpha',
    { extra: '@independent syntax.clause form=imperative verb="pause"' }), { knowledgeStore });
  const a3 = preserveSemanticGoals(a2.circuit);
  const result = refinePlanningGoals(a3.circuit);
  assert.equal(result.status, 'mixed');
  const [step] = result.steps;
  assert.ok(step);
  assert.equal(result.steps.length, 1);
  assert.equal(field(step, 'subject'), entity + 'QCountryA');
  assert.equal(field(step, 'predicate'), predicate + '36');
  assert.equal(field(step, 'result_role'), 'candidate_evidence');
  assert.equal(field(step, 'value_demand'), a2.informationDemands[0].id);
  const [prepared] = result.informationPreparations;
  assert.equal(result.informationPreparations.length, 1);
  assert.equal(field(prepared, 'demand'), field(step, 'value_demand'));
  assert.equal(field(prepared, 'obligation'), field(step, 'obligation'));
  assert.equal(field(prepared, 'authority'), 'none');
  assert.deepEqual(attrValues(prepared, 'blocker'), []);
  assert.equal(field(step, 'obligation'), a3.obligations.find(wire => field(wire, 'clause') === 'lookup').id);
  assert.deepEqual(attrValues(step, 'evidence').sort(), ids(a2.relationEvidence));
  assert.deepEqual(attrValues(step, 'edge').sort(), ids(a2.circuit.byType('kb.edge')));
  assert.equal(attrValues(step, 'edge').length, 2);
  assert.equal(result.refinements.find(wire => field(wire, 'status') === 'pending').attrs.reason[0], 'method_missing');
  assert.deepEqual(result.circuit.wires.slice(0, a3.circuit.wires.length), a3.circuit.wires);
  assert.deepEqual(result.circuit.byType('plan.step'), []);
});

test('mentioning an evidenced property in yes/no, reason or quantity questions leaves the read pending', t => {
  const knowledgeStore = memory();
  t.after(() => knowledgeStore.close());
  for (const [demand, expectedKind] of [['yes_no', undefined], ['reason', 'reason'], ['quantity', 'quantity']]) {
    const a2 = projectNativeRelationEvidence(query('capital', 'Country Alpha', { demand }), { knowledgeStore });
    assert.equal(field(a2.relationAssessments[0], 'status'), 'supported');
    assert.equal(field(a2.informationDemands[0], 'kind'), expectedKind);
    const result = fromA2(a2);
    assert.equal(result.status, 'pending');
    assert.equal(field(result.refinements[0], 'reason'), 'value_demand_missing');
    assert.deepEqual(result.steps, []);
  }
});

test('unsupported, tied, and over-budget owner evidence retain distinguishable pending witnesses', t => {
  const knowledgeStore = memory();
  t.after(() => knowledgeStore.close());
  const frames = (...labels) => labels.map((label, index) => ({
    id: 'previous-' + index, position: index + 1, speaker: 'assistant',
    syntax: parseSop(`@country syntax.nominal head="${label}"
      @mention syntax.clause form=declarative verb="appeared" subject=$country`),
  }));
  for (const [owner, priorFrames, reason] of [
    ['No such owner', [], 'relation_evidence_open'],
    ['it', frames('Country Alpha', 'Country Beta'), 'relation_owner_tied'],
    ['Many matches', [], 'budget_exceeded'],
    ['it', frames('Country Alpha', 'Many matches'), 'budget_exceeded'],
  ]) {
    const a2 = projectNativeRelationEvidence(query('capital', owner), { knowledgeStore, priorFrames });
    const result = fromA2(a2);
    const [refinement] = result.refinements;
    assert.equal(field(refinement, 'reason'), reason);
    const reasons = blockers(result, refinement);
    assert.ok(reasons.some(wire => field(wire, 'reason') === reason && field(wire, 'witness')));
    if (reason === 'relation_owner_tied') {
      assert.deepEqual(reasons.map(wire => field(wire, 'reason')), ['relation_owner_tied']);
      assert.deepEqual(attrValues(reasons[0], 'evidence').sort(), ids(a2.relationEvidence));
      const owners = new Set(attrValues(reasons[0], 'evidence').map(id => {
        const proof = result.circuit.get(id);
        return field(result.circuit.get(field(proof, 'edge')), 'subject');
      }));
      assert.deepEqual([...owners].sort(), [entity + 'QCountryA', entity + 'QCountryB']);
    }
    if (owner === 'Many matches') assert.ok(reasons.some(wire => field(wire, 'reason') === 'relation_evidence_open'));
    if (owner === 'it' && reason === 'budget_exceeded') assert.ok(!reasons.some(wire => field(wire, 'reason') === 'relation_evidence_open'));
    assert.deepEqual(result.steps, []);
    if (owner === 'it' && reason === 'budget_exceeded') {
      const preservation = preserveSemanticGoals(a2.circuit);
      const budgetReceipt = a2.relationReceipts.find(wire => field(wire, 'status') === 'budget_exceeded');
      const narrower = preservation.circuit.wires.map(wire => wire.type === 'plan.goal_obligation'
        ? { ...wire, attrs: { ...wire.attrs, relation_receipt: wire.attrs.relation_receipt.filter(ref => ref !== '$' + budgetReceipt.id) } }
        : wire);
      const checked = refinePlanningGoals(narrower);
      assert.equal(field(checked.refinements[0], 'reason'), 'budget_exceeded');
      assert.deepEqual(checked.steps, []);
    }
  }
});

test('scoped read remains pending under an unresolved response target or condition', t => {
  const knowledgeStore = memory();
  t.after(() => knowledgeStore.close());
  for (const [extra, reason] of [
    [`@format syntax.clause form=imperative verb="reply"
@size syntax.nominal head="sentences" dependent="only" dependent="3"
@limit syntax.relation from=$format to=$size marker="in"`, 'response_target_unresolved'],
    [`@condition syntax.clause form=declarative verb="agree"
@guard syntax.relation from=$lookup to=$condition marker="if"`, 'dependent_scope_open'],
  ]) {
    const a2 = projectNativeRelationEvidence(query('capital', 'Country Alpha', { extra }), { knowledgeStore });
    assert.ok(a2.relationEvidence.length);
    const result = fromA2(a2);
    const lookup = result.refinements.find(wire =>
      field(result.circuit.get(field(wire, 'obligation')), 'clause') === 'lookup');
    assert.equal(field(lookup, 'reason'), reason);
    assert.deepEqual(result.steps, []);
  }
});

test('composite methods decompose direct request forms provisionally and preserve original conditions', () => {
  const result = native(`
@action syntax.clause form=imperative verb="describe"
@question syntax.clause form=interrogative verb="know"
@condition syntax.clause form=declarative verb="agree"
@coordination syntax.coordination conjunct=$action conjunct=$question conjunction="or"
@guard syntax.relation from=$question to=$condition marker="if"`);
  assert.equal(result.status, 'pending');
  const [refinement] = result.refinements;
  assert.equal(field(refinement, 'method'), 'provisional_composite');
  assert.equal(field(refinement, 'reason'), 'composite_activation_unresolved');
  assert.deepEqual(result.provisionalSubgoals.map(wire => field(wire, 'clause')).sort(), ['action', 'question']);
  assert.ok(result.provisionalSubgoals.every(wire => field(wire, 'activation') === 'pending'));
  const question = result.provisionalSubgoals.find(wire => field(wire, 'clause') === 'question');
  assert.deepEqual(attrValues(question, 'relation'), ['guard']);
  assert.equal(field(result.circuit.get('coordination'), 'conjunction'), 'or');
  assert.deepEqual(result.steps, []);
});

test('preserves no-reading and unlicensed receipts, and rejects forged A3 or injected methods', () => {
  assert.equal(native('').status, 'missing_syntax');
  assert.equal(native('@x syntax.clause form=declarative verb="appeared"').status, 'no_licensed_goal');
  const a2 = interpretSemanticGoals(parseSop('@action syntax.clause form=imperative'));
  const a3 = preserveSemanticGoals(a2.circuit);
  assert.equal(field(refinePlanningGoals(a3.circuit).refinements[0], 'reason'), 'predicate_missing');
  assert.throws(() => refinePlanningGoals(a2.circuit), /preservation receipt/u);
  const withMethod = [...a3.circuit.wires, ...parseSop('@forged plan.method operation=execute')];
  assert.throws(() => refinePlanningGoals(withMethod), /typed A3 wire/u);
  const forged = a3.circuit.wires.map(wire => wire.type === 'plan.goal_obligation'
    ? { ...wire, attrs: { ...wire.attrs, refinement: ['information_question'] } } : wire);
  assert.throws(() => refinePlanningGoals(forged), /changes its goal anchor/u);
});

test('reopening SQLite history retains the exact graph witness across several property methods', {
  skip: !existsSync(browserPack),
}, t => {
  const directory = mkdtempSync(join(tmpdir(), 'native-refinement-'));
  const path = join(directory, 'conversation.sqlite');
  const knowledgeStore = openKnowledgeStore({ path: browserPack });
  let history = openConversationHistory({ storage: 'sqlite', path });
  t.after(() => { history.close(); knowledgeStore.close(); rmSync(directory, { recursive: true, force: true }); });
  const open = sessionId => createNativeSemanticSession({ history, sessionId, knowledgeStore });
  for (const [property, mention, code] of [
    ['capital', 'Portuguese Republic', '36'], ['currency', 'Kingdom of Bhutan', '38'], ['author', 'Pride and Prejudice', '50'],
  ]) {
    open(property).turn({ position: 1, speaker: 'assistant', syntax: parseSop(`
      @subject syntax.nominal head="${mention}"
      @mention syntax.clause form=declarative subject=$subject verb="appeared"`) });
    history.close();
    history = openConversationHistory({ storage: 'sqlite', path });
    const a2 = open(property).turn({ position: 2, speaker: 'user', syntax: query(property, 'it').filter(wire => wire.type !== 'dialogue.current') });
    assert.equal(field(a2.relationRequests[0], 'origin'), 'history');
    const result = fromA2(a2);
    assert.equal(result.status, 'refined');
    const [step] = result.steps;
    assert.equal(field(step, 'predicate'), predicate + code);
    assert.deepEqual(attrValues(step, 'evidence').sort(), ids(a2.relationEvidence));
    assert.deepEqual(attrValues(step, 'edge').sort(), ids(a2.circuit.byType('kb.edge')));
  }
});

test('A4 accepts renamed, reordered A3 wires and rejects a sibling’s reattached evidence', t => {
  const knowledgeStore = memory();
  t.after(() => knowledgeStore.close());
  const a2 = projectNativeRelationEvidence(query('capital', 'Country Alpha', {
    extra: '@independent syntax.clause form=imperative verb="pause"',
  }), { knowledgeStore });
  const a3 = preserveSemanticGoals(a2.circuit);
  const planIds = new Map(a3.circuit.wires.filter(wire => wire.type.startsWith('plan.'))
    .map((wire, index) => [wire.id, 'alternate.plan.' + (index + 1)]));
  const renamed = a3.circuit.wires.map(wire => {
    if (!planIds.has(wire.id)) return wire;
    return { id: planIds.get(wire.id), type: wire.type, attrs: Object.fromEntries(
      Object.entries(wire.attrs).map(([slot, tokens]) => [slot, tokens.map(token =>
        token.startsWith('$') && planIds.has(token.slice(1)) ? '$' + planIds.get(token.slice(1)) : token)]),
    ) };
  }).reverse();
  const result = refinePlanningGoals(renamed);
  assert.equal(result.status, 'mixed');
  const [step] = result.steps;
  const a3Lookup = a3.obligations.find(wire => field(wire, 'clause') === 'lookup');
  assert.equal(field(step, 'obligation'), planIds.get(a3Lookup.id));
  assert.deepEqual(attrValues(step, 'evidence').sort(), ids(a2.relationEvidence));

  const option = a2.relationEvidence[0];
  const forged = renamed.map(wire => wire.type === 'plan.goal_obligation' && field(wire, 'clause') === 'independent'
    ? { ...wire, attrs: { ...wire.attrs, relation_evidence: ['$' + option.id] } } : wire);
  assert.throws(() => refinePlanningGoals(forged), /outside its source: relation_evidence/u);
});

test('an answer-option role alternative keeps its own possible request pending', () => {
  const a2 = interpretSemanticGoals(parseSop(`
@query syntax.clause form=interrogative verb="holds" subject=$which
@which syntax.nominal dependent="Which" head="ordering"
@possible syntax.clause form=imperative verb="sort" complement=$first complement=$second
@first syntax.nominal head="wax"
@first_end syntax.nominal head="wood"
@first_edge syntax.relation from=$first to=$first_end marker="→"
@second syntax.nominal head="clay"
@second_end syntax.nominal head="stone"
@second_edge syntax.relation from=$second to=$second_end marker="→"
@third syntax.nominal head="sponge"
@third_end syntax.nominal head="cotton"
@third_edge syntax.relation from=$third to=$third_end marker="→"`));
  assert.equal(a2.goalRoleAlternatives.length, 1);
  const result = fromA2(a2);
  const refinement = result.refinements.find(wire =>
    field(result.circuit.get(field(wire, 'obligation')), 'clause') === 'possible');
  assert.equal(field(refinement, 'reason'), 'goal_role_unresolved');
  assert.ok(blockers(result, refinement).some(wire => field(wire, 'witness') === a2.goalRoleAlternatives[0].id));
  assert.deepEqual(result.steps, []);
});

test('qualifiers reached through a unique nominal port remain on its own provisional member', () => {
  const source = `
@describe syntax.clause form=imperative verb="describe" complement=$process
@process syntax.nominal head="procedure"
@detail syntax.nominal head="steps"
@by syntax.relation from=$process to=$detail marker="by"
@review syntax.clause form=imperative verb="review"
@join syntax.coordination conjunct=$describe conjunct=$review conjunction="and"`;
  const result = native(source);
  const describe = result.provisionalSubgoals.find(wire => field(wire, 'clause') === 'describe');
  const review = result.provisionalSubgoals.find(wire => field(wire, 'clause') === 'review');
  assert.deepEqual(attrValues(describe, 'nominal_qualifier'), ['by']);
  assert.deepEqual(attrValues(describe, 'relation'), ['by']);
  assert.deepEqual(attrValues(review, 'nominal_qualifier'), []);
  assert.deepEqual(attrValues(describe, 'owned_constraint'), []);
  assert.equal(field(result.circuit.get('by'), 'marker'), 'by');

  for (const foil of [
    source.replace('marker="by"', 'marker="by" attachment=ambiguous'),
    source.replace('verb="review"', 'verb="review" complement=$process'),
    source.replace('verb="review"', 'verb="review" complement=$detail'),
    source + '\n@second syntax.relation from=$review to=$detail marker="with"',
  ]) {
    const unresolved = native(foil);
    assert.ok(unresolved.circuit.get('by'));
    assert.ok(unresolved.provisionalSubgoals.every(wire => !attrValues(wire, 'nominal_qualifier').length));
  }
});

test('a typed restriction follows a same-member native path and ambiguous or sibling constraints stay on the parent', () => {
  const run = (source, located) => {
    const a2 = interpretSemanticGoals(parseSop(source));
    const [restriction] = a2.ownedResponseConstraints;
    assert.ok(restriction, 'Keep the original A2 restriction available');
    const a4 = fromA2(a2);
    assert.ok(a4.circuit.get(restriction.id));
    for (const member of a4.provisionalSubgoals) {
      const expected = field(member, 'clause') === located ? [restriction.id] : [];
      assert.deepEqual(attrValues(member, 'owned_constraint'), expected);
      assert.equal(field(member, 'activation'), 'pending');
    }
  };
  const direct = `
@draft syntax.clause form=imperative verb="draft" complement=$report
@report syntax.nominal head="report"
@size syntax.nominal head="paragraphs" dependent="three"
@limit syntax.relation from=$report to=$size marker="in"
@check syntax.clause form=imperative verb="check"
@join syntax.coordination conjunct=$draft conjunct=$check conjunction="and"`;
  run(direct, 'draft');
  run(direct.replace('marker="in"', 'marker="in" attachment=ambiguous'));
  run(`
@draft syntax.clause form=imperative verb="draft" complement=$report
@report syntax.nominal head="report"
@wrap syntax.clause form=imperative verb="wrap" complement=$output
@output syntax.nominal dependent="your" head="reply"
@format syntax.nominal dependent="JSON" head="format"
@limit syntax.relation from=$wrap to=$format marker="in"
@join syntax.coordination conjunct=$draft conjunct=$wrap conjunction="and"`);
});
