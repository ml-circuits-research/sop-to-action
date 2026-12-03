import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, parseSop, readVal, writeVal } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../../semantics/src/index.mjs';
import { instantiateNativeMethods } from '../../src/index.mjs';
import { defaultMethods } from './catalog.mjs';
import { type, verifyMethods } from './oracle.mjs';
import { handoffs } from './source.mjs';

const writing = `
@draft syntax.clause form=imperative verb="Draft" complement=$note
@note syntax.nominal dependent="a" head="note"
@compose syntax.clause form=imperative verb="compose" complement=$report
@report syntax.nominal head="report"
`;

function evaluate(syntax, { eventCatalog, catalog } = {}) {
  const a2 = interpretSemanticGoals(parseSop(syntax));
  const { baseline, framed } = handoffs(a2, { eventCatalog });
  const a3 = structuredClone(framed.circuit.wires);
  const result = instantiateNativeMethods(framed.circuit, catalog ? { catalog } : undefined);
  verifyMethods(framed, result, catalog ?? defaultMethods);
  const control = instantiateNativeMethods(baseline.circuit);
  verifyMethods(baseline, control, defaultMethods);
  assert.equal(control.candidates.length, 0);
  assert.deepEqual(framed.circuit.wires, a3);
  return { framed, result };
}

function resultView(circuit) {
  const [receipt] = circuit.byType(type.receipt);
  return { circuit, receipt, status: field(receipt, 'status'), candidates: circuit.byType(type.candidate),
    bindings: circuit.byType(type.binding), blockers: circuit.byType(type.blocker) };
}

test('a native mention supports a typed preparation without granting authority or mixing owners', () => {
  const { result } = evaluate(writing);
  assert.equal(result.candidates.length, 2);
  assert.equal(result.status, 'eligible');
  assert.ok(result.candidates.every(candidate => field(candidate, 'status') === 'eligible' && field(candidate, 'authority') === 'none'));
  assert.deepEqual([...new Set(result.candidates.map(candidate => field(candidate, 'result_kind')))], ['artifact_structure_specification']);
  for (const binding of result.bindings) {
    const event = result.circuit.get(field(binding, 'event'));
    const expected = field(event, 'clause') === 'draft' ? 'note' : 'report';
    assert.equal(field(binding, 'nominal'), expected);
  }
});

test('native question, negation, ambiguity and absent slots keep a method pending', () => {
  const { result } = evaluate(`
@ask syntax.clause form=interrogative verb="write" auxiliary="can" subject=$you complement=$outline
@you syntax.nominal head="you"
@outline syntax.nominal head="outline"
@stop syntax.clause form=imperative verb="draft" auxiliary="do" negation="not" complement=$chapter
@chapter syntax.nominal head="chapter"
@two syntax.clause form=imperative verb="compose" complement=$first complement=$second
@first syntax.nominal head="note"
@second syntax.nominal head="report"
@empty syntax.clause form=imperative verb="create"
`);
  assert.equal(result.candidates.length, 4);
  assert.equal(result.status, 'pending');
  assert.deepEqual(result.bindings.map(binding => field(binding, 'status')).sort(),
    ['ambiguous', 'bound', 'bound', 'open']);
  const reasons = result.blockers.map(blocker => field(blocker, 'reason')).sort();
  assert.deepEqual(reasons, [
    'negative_polarity', 'pending_required_parameter', 'pending_required_parameter', 'question_form',
  ]);
});

test('delivery operands do not verify a payload or recipient identity', () => {
  const { result } = evaluate(`
@send syntax.clause form=imperative verb="send" complement=$document
@document syntax.nominal head="message"
@to syntax.relation from=$send to=$person marker="to"
@person syntax.nominal head="Robin"
`);
  const [candidate] = result.candidates;
  assert.equal(result.candidates.length, 1);
  assert.equal(field(candidate, 'status'), 'pending');
  assert.equal(result.bindings.length, 2);
  assert.ok(result.bindings.every(binding => field(binding, 'status') === 'unverified'
    && field(binding, 'nominal') === undefined && attrValues(binding, 'option').length === 1));
  assert.ok(result.blockers.every(blocker => field(blocker, 'reason') === 'pending_required_parameter'));
});

test('local response constraints and dependent clauses remain method blockers', () => {
  const { result } = evaluate(`
@draft syntax.clause form=imperative verb="draft" complement=$note
@note syntax.nominal head="note"
@format syntax.relation from=$draft to=$markdown marker="in"
@markdown syntax.nominal head="Markdown"
@if syntax.relation marker="if" from=$draft to=$condition
@condition syntax.clause form=declarative verb="ends"
`);
  assert.equal(result.status, 'pending');
  assert.deepEqual([...new Set(result.blockers.map(blocker => field(blocker, 'reason')))].sort(),
    ['dependent_scope_open', 'response_constraint_unresolved']);
});

test('a new event and competing preparatory methods can be installed by declarations alone', () => {
  const syntax = '@mark syntax.clause form=imperative verb="Annotate" complement=$map\n@map syntax.nominal head="map"';
  const eventCatalog = parseSop(`
@sample.mark sem.command_frame verb="annotate"
@sample.role sem.command_role_requirement frame=$sample.mark role=theme port_kind=direct_complement
`);
  assert.equal(evaluate(syntax, { eventCatalog }).result.candidates.length, 0);
  const catalog = parseSop(`
@sample.prepare plan.native_method_declaration frame=$sample.mark purpose=preparatory result_kind=annotation_outline label="Prepare field outline"
@sample.prepare.theme plan.native_method_parameter method=$sample.prepare role=theme value_kind=nominal_mention required=true
@sample.prepare.optional plan.native_method_parameter method=$sample.prepare role=legend value_kind=nominal_mention required=false
@sample.requirements plan.native_method_declaration frame=$sample.mark purpose=preparatory result_kind=annotation_requirements label="List annotation requirements"
@sample.requirements.theme plan.native_method_parameter method=$sample.requirements role=theme value_kind=nominal_mention required=true
`);
  const { result } = evaluate(syntax, { eventCatalog, catalog });
  assert.equal(result.candidates.length, 2);
  assert.equal(result.status, 'eligible');
  assert.deepEqual(result.candidates.map(candidate => field(candidate, 'result_kind')).sort(),
    ['annotation_outline', 'annotation_requirements']);
  assert.deepEqual(result.bindings.map(binding => field(binding, 'status')).sort(), ['bound', 'bound', 'open']);
});

test('a direct mention of an unresolved participant remains visible but cannot make a method eligible', () => {
  const { result } = evaluate(`
@current dialogue.current speaker=user position=1
@draft syntax.clause form=imperative verb="draft" complement=$item
@item syntax.nominal head="it"
`);
  assert.equal(result.status, 'pending');
  assert.equal(field(result.bindings[0], 'status'), 'bound');
  assert.equal(field(result.bindings[0], 'nominal'), 'item');
  assert.equal(field(result.blockers[0], 'reason'), 'participant_reference_open');
  const site = result.circuit.get(field(result.blockers[0], 'witness'));
  assert.equal(site.type, 'sem.participant_site');
  assert.equal(field(site, 'nominal'), 'item');
});

test('a corrupted A3 cross-owner witness and invented payload both fail the admission contract', () => {
  const { framed } = evaluate(writing);
  const swapped = structuredClone(framed.circuit.wires);
  const records = swapped.filter(wire => wire.type === 'plan.goal_obligation');
  assert.equal(records.length, 2);
  records[0].attrs.event_role = [...records[1].attrs.event_role];
  assert.throws(() => instantiateNativeMethods(swapped), /invalid|owner|scope|event/iu);
  const raw = structuredClone(framed.circuit.wires);
  raw.push({ id: 'fabricated.payload', type: 'plan.payload', attrs: { text: ['"fake body"'] } });
  assert.throws(() => instantiateNativeMethods(raw), /invalid|unsupported|typed/iu);
});

test('the independent method oracle rejects corrupted bindings, authority and blocker witnesses', () => {
  const { framed, result } = evaluate(writing);
  const tampered = structuredClone(result.circuit.wires);
  const binding = tampered.find(wire => wire.type === type.binding && field(wire, 'nominal') === 'note');
  binding.attrs.nominal = ['$report'];
  assert.throws(() => verifyMethods(framed, resultView(new Circuit(tampered)), defaultMethods), /differs from its exact port witness/u);
  const inventedAuthority = structuredClone(result.circuit.wires);
  inventedAuthority.find(wire => wire.type === type.candidate).attrs.authority = ['write'];
  assert.throws(() => verifyMethods(framed, resultView(new Circuit(inventedAuthority)), defaultMethods), /non-authorizing/u);

  const pending = evaluate(`
@write syntax.clause form=imperative auxiliary="do" negation="not" verb="write" complement=$record
@record syntax.nominal head="note"
`);
  const forged = structuredClone(pending.result.circuit.wires);
  forged.find(wire => wire.type === type.blocker).attrs.witness = ['$record'];
  assert.throws(() => verifyMethods(pending.framed, resultView(new Circuit(forged)), defaultMethods),
    /unrelated method blocker witness/u);
});

function normalized(result, alias = id => id) {
  const { circuit } = result;
  return result.candidates.map(candidate => JSON.stringify({
    obligation: alias(field(candidate, 'obligation')),
    event: alias(field(candidate, 'event')),
    method: field(candidate, 'method'),
    result: field(candidate, 'result_kind'),
    status: field(candidate, 'status'),
    authority: field(candidate, 'authority'),
    bindings: attrValues(candidate, 'binding').map(id => {
      const binding = circuit.get(id);
      return JSON.stringify({
        parameter: field(binding, 'parameter'),
        status: field(binding, 'status'),
        nominal: alias(field(binding, 'nominal')) ?? null,
        roles: attrValues(binding, 'role').map(alias).sort(),
        options: attrValues(binding, 'option').map(alias).sort(),
      });
    }).sort(),
    blockers: attrValues(candidate, 'blocker').map(id => field(circuit.get(id), 'reason')).sort(),
  })).sort();
}

test('renamed and reordered valid A3 occurrence circuits retain equivalent methods and witness choice', () => {
  const { framed, result } = evaluate(writing);
  const orig = framed.circuit.wires;
  // Authored catalog constants are stable; all occurrence addresses are alpha-renamed.
  const names = new Map(orig.map((wire, index) => [wire.id,
    wire.type === 'sem.command_frame' || wire.type === 'sem.command_role_requirement' || wire.type === 'sem.command_head_class'
      ? wire.id : 'renamed.' + (index + 1),
  ]));
  const inverse = new Map([...names].map(([oldId, newId]) => [newId, oldId]));
  const wires = orig.slice().reverse().map(({ id, type, attrs }) => ({
    id: names.get(id), type,
    attrs: Object.fromEntries(Object.entries(attrs).reverse().map(([slot, tokens]) => [slot, tokens.map(token => {
      const value = readVal(token);
      return value.kind === 'ref' ? writeVal(names.get(value.v), 'ref') : token;
    })])),
  }));
  const circuit = new Circuit(wires);
  const renamedA3 = { circuit, status: framed.status, receipt: circuit.byType('plan.goal_preservation')[0],
    obligations: circuit.byType('plan.goal_obligation'), constraintAlternatives: circuit.byType('plan.goal_constraint_alternative') };
  const renamed = instantiateNativeMethods(circuit);
  verifyMethods(renamedA3, renamed, defaultMethods);
  assert.deepEqual(normalized(renamed, id => inverse.get(id)), normalized(result));
});

test('different English labels do not create two structurally identical methods', () => {
  const { framed } = evaluate(writing);
  const catalog = parseSop(`
@custom.one plan.native_method_declaration frame=$command.create purpose=preparatory result_kind=artifact_outline label="Prepare an outline"
@custom.one.theme plan.native_method_parameter method=$custom.one role=theme value_kind=nominal_mention required=true
@custom.two plan.native_method_declaration frame=$command.create purpose=preparatory result_kind=artifact_outline label="Outline the artifact"
@custom.two.theme plan.native_method_parameter method=$custom.two role=theme value_kind=nominal_mention required=true
`);
  assert.throws(() => instantiateNativeMethods(framed.circuit, { catalog }), /duplicate method signature/u);
});

test('an unresolved response property blocks only its actual obligation in a mixed turn', () => {
  const { result } = evaluate(writing + `
@format syntax.nominal head="JSON"
@format_edge syntax.relation from=$draft to=$format marker="in"
`);
  assert.equal(result.status, 'mixed');
  const cases = result.candidates.map(candidate => {
    const event = result.circuit.get(field(candidate, 'event'));
    return [field(event, 'clause'), field(candidate, 'status')];
  });
  assert.deepEqual(cases.sort(), [['compose', 'eligible'], ['draft', 'pending']]);
  assert.equal(result.blockers.length, 1);
  assert.equal(field(result.blockers[0], 'reason'), 'response_constraint_unresolved');
});
