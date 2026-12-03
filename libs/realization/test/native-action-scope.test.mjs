import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { executeNativeObservations } from '../../execution/src/index.mjs';
import { lowerNativeRefinement } from '../../lowering/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../planning/src/index.mjs';
import { interpretSemanticGoals, projectNativeEventFrames, projectNativeSemanticTurn } from '../../semantics/src/index.mjs';
import { realizeNativeObservations } from '../src/index.mjs';

const fixture = `
@request syntax.clause form=imperative verb="draft" complement=$artifact
@artifact syntax.nominal dependent="an" head="observatory shift log"
`;
const execute = a2 => {
  const a3 = preserveSemanticGoals(a2.circuit);
  const a4 = refinePlanningGoals(a3.circuit);
  const a5 = lowerNativeRefinement(a4.circuit);
  return executeNativeObservations(a5.circuit);
};
const action = source => execute(projectNativeSemanticTurn(parseSop(source)));

test('pending action names its exact own role mention with an authored connector', () => {
  const input = action(fixture + '\n@sibling syntax.clause form=imperative verb="draft"');
  const result = realizeNativeObservations(input.circuit);
  assert.equal(result.status, 'pending');
  assert.deepEqual(input.results, []);
  assert.deepEqual(result.circuit.wires.slice(0, input.circuit.wires.length), input.circuit.wires);
  const [scoped] = result.sentences.filter(wire => field(wire, 'template') === 'native_cnl.action_scope');
  const [generic] = result.sentences.filter(wire => field(wire, 'template') === 'native_cnl.action_named');
  assert.ok(scoped && generic);
  const source = result.circuit.get(field(scoped, 'source'));
  const obligation = result.circuit.get(field(scoped, 'obligation'));
  assert.equal(field(source, 'status'), 'pending');
  assert.equal(field(source, 'reason'), 'method_missing');
  assert.equal(field(obligation, 'clause'), 'request');
  assert.equal(field(result.circuit.get(field(generic, 'obligation')), 'clause'), 'sibling');
  const slots = attrValues(scoped, 'slot').map(id => result.circuit.get(id));
  const nominal = slots.find(wire => field(wire, 'name') === 'action_nominal');
  const connector = slots.find(wire => field(wire, 'name') === 'connector');
  const event = result.circuit.get(field(nominal, 'event'));
  const role = result.circuit.get(field(nominal, 'role'));
  const port = result.circuit.get(field(nominal, 'port'));
  assert.equal(field(event, 'goal'), field(obligation, 'goal'));
  assert.equal(field(role, 'event'), event.id);
  assert.equal(field(role, 'status'), 'supported');
  assert.equal(field(port, 'event'), event.id);
  assert.equal(field(port, 'attachment'), 'direct');
  assert.equal(field(port, 'nominal'), 'artifact');
  assert.equal(field(nominal, 'owner'), 'artifact');
  for (const slot of [nominal, connector]) {
    assert.equal(field(slot, 'source'), source.id);
    assert.equal(field(slot, 'role'), role.id);
  }
  assert.equal(field(nominal, 'value'), 'observatory shift log');
  assert.equal(field(connector, 'value'), 'for');
  assert.match(result.text, /“draft” request for “observatory shift log”/u);

  const alternate = realizeNativeObservations(input.circuit, {
    actionRoleCatalog: '@custom cnl.native_action_role_connector role=theme connector="concerning"',
  });
  assert.match(alternate.text, /“draft” request concerning “observatory shift log”/u);
  assert.ok(alternate.slots.some(wire => attrValues(wire, 'witness').includes('custom')));
  const ablated = realizeNativeObservations(input.circuit, { actionRoleCatalog: '' });
  assert.ok(ablated.sentences.every(wire => field(wire, 'template') === 'native_cnl.action_named'));
  assert.ok(ablated.slots.every(wire => field(wire, 'name') === 'predicate'));
});

test('negation, reference-only nouns and owned response constraints retain the verb-only fallback', () => {
  const cases = [
    { source: fixture.replace('verb="draft"', 'verb="draft" negation="not"'), evidence: 'negative' },
    { source: fixture.replace('dependent="an" head="observatory shift log"', 'head="it"'), evidence: 'reference' },
    { source: fixture + '\n@format syntax.nominal dependent="a" dependent="JSON" head="document"\n@as syntax.relation from=$request to=$format marker="as"',
      evidence: 'restriction' },
  ];
  for (const { source, evidence } of cases) {
    const input = action(source);
    if (evidence === 'restriction') assert.equal(input.circuit.byType('sem.owned_response_constraint_candidate').length, 1);
    if (evidence === 'negative') assert.equal(field(input.circuit.byType('sem.native_event_frame')[0], 'polarity'), 'explicit_negative');
    const result = realizeNativeObservations(input.circuit);
    assert.equal(result.status, 'pending');
    assert.deepEqual(result.sentences.map(wire => field(wire, 'template')), ['native_cnl.action_named']);
    assert.ok(result.slots.every(wire => field(wire, 'name') === 'predicate'));
  }
});

test('missing connectors cannot resolve multiple ports and an ambiguous attachment stays tentative', () => {
  const source = `
@send syntax.clause form=imperative verb="send" complement=$document
@document syntax.nominal head="report"
@recipient syntax.nominal head="Ada"
@address syntax.relation from=$send to=$recipient marker="to"
`;
  const themeOnly = '@theme cnl.native_action_role_connector role=theme connector="for"';
  const inputs = [
    { source, evidence: ['supported', 'supported'] },
    { source: source.replace('marker="to"', 'marker="to" attachment=ambiguous'), evidence: ['alternatives', 'supported'] },
    { source: fixture.replace('complement=$artifact', 'complement=$artifact complement=$other') + '\n@other syntax.nominal head="outline"',
      evidence: ['alternatives'] },
  ];
  for (const input of inputs) {
    const a6 = action(input.source);
    assert.deepEqual(a6.circuit.byType('sem.native_event_role').map(wire => field(wire, 'status')).sort(), input.evidence);
    const result = realizeNativeObservations(a6.circuit, { actionRoleCatalog: themeOnly });
    assert.equal(result.status, 'pending');
    assert.ok(result.slots.every(wire => field(wire, 'name') === 'predicate'));
  }
});

test('a new SOP role and prepositional port transfer without adding language to the renderer', () => {
  const source = parseSop(`
@request syntax.clause form=imperative verb="inventory"
@site syntax.nominal head="archive annexe"
@attachment syntax.relation from=$request to=$site marker="at"
  `);
  const catalog = parseSop(`
@frame sem.command_frame verb="inventory"
@role sem.command_role_requirement frame=$frame role=survey_location port_kind=prepositional_object marker="at"
  `);
  const a2 = projectNativeEventFrames(interpretSemanticGoals(source).circuit, { catalog });
  const a6 = execute(a2);
  assert.equal(field(realizeNativeObservations(a6.circuit).sentences[0], 'template'), 'native_cnl.action_named');
  const result = realizeNativeObservations(a6.circuit, {
    actionRoleCatalog: '@scope cnl.native_action_role_connector role=survey_location connector="at"',
  });
  assert.equal(result.status, 'pending');
  assert.equal(field(result.sentences[0], 'template'), 'native_cnl.action_scope');
  assert.match(result.text, /“inventory” request at “archive annexe”/u);
  const nominal = result.slots.find(wire => field(wire, 'name') === 'action_nominal');
  const port = result.circuit.get(field(nominal, 'port'));
  assert.equal(field(port, 'relation'), 'attachment');
  assert.equal(field(nominal, 'owner'), 'site');
});

test('the same CNL template uses each authored connector while preserving the observed role', () => {
  const source = parseSop(`
@request syntax.clause form=imperative verb="inventory"
@site syntax.nominal head="archive annexe"
@attachment syntax.relation from=$request to=$site marker="at"
  `);
  for (const [role, expected] of [['theme', 'for'], ['recipient', 'to'], ['target_language', 'into'], ['target_format', 'as']]) {
    const catalog = parseSop(`
@frame sem.command_frame verb="inventory"
@role sem.command_role_requirement frame=$frame role=${role} port_kind=prepositional_object marker="at"
    `);
    const a2 = projectNativeEventFrames(interpretSemanticGoals(source).circuit, { catalog });
    const result = realizeNativeObservations(execute(a2).circuit);
    const connector = result.slots.find(wire => field(wire, 'name') === 'connector');
    assert.equal(field(result.sentences[0], 'template'), 'native_cnl.action_scope');
    assert.equal(field(connector, 'value'), expected);
    assert.equal(field(result.circuit.get(field(connector, 'role')), 'role'), role);
  }
});

test('a higher-priority blocker keeps its wording and independently supported action scope', () => {
  const input = action(fixture + `
@dependent syntax.clause form=declarative verb="arrive" subject=$shipment
@shipment syntax.nominal head="supplies"
@condition syntax.relation from=$request to=$dependent marker="if"
  `);
  const ablated = realizeNativeObservations(input.circuit, { actionRoleCatalog: '' });
  const result = realizeNativeObservations(input.circuit);
  assert.equal(result.status, 'pending');
  assert.equal(result.text, ablated.text);
  const [sentence] = result.sentences;
  assert.equal(field(sentence, 'template'), 'native_cnl.dependent');
  assert.deepEqual(attrValues(sentence, 'blocker'), attrValues(ablated.sentences[0], 'blocker'));
  const reasons = attrValues(sentence, 'blocker').map(id => field(result.circuit.get(id), 'reason')).sort();
  assert.deepEqual(reasons, ['dependent_scope_open', 'method_missing']);
  assert.deepEqual(attrValues(sentence, 'slot'), []);
  const contextual = attrValues(sentence, 'context_slot').map(id => result.circuit.get(id));
  assert.deepEqual(contextual.map(wire => field(wire, 'name')).sort(), ['action_nominal', 'connector']);
  assert.ok(contextual.every(wire => field(wire, 'source') === field(sentence, 'source') && field(wire, 'owner') === 'artifact'));
});
