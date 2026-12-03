import assert from 'node:assert/strict';
import { attrFirst as field, attrValues, readVal } from '../../../kernel/src/sop.mjs';

const type = {
  method: 'plan.native_method_declaration', parameter: 'plan.native_method_parameter',
  candidate: 'plan.native_method_candidate', binding: 'plan.native_method_binding',
  blocker: 'plan.native_method_blocker', receipt: 'plan.native_method_receipt',
};
export { type };

function inventory(wires) {
  const map = new Map(wires.map(wire => [wire.id, wire]));
  assert.equal(map.size, wires.length, 'Duplicate method circuit address');
  return map;
}

function same(wire, fieldName, expected) {
  const values = attrValues(wire, fieldName);
  assert.equal(values.length, new Set(values).size, 'Duplicate ' + fieldName + ' witness');
  assert.deepEqual(new Set(values), new Set(expected), 'Missing or unrelated ' + fieldName + ' witness');
}

function own(obligation, event, role, index) {
  assert.equal(role?.type, 'sem.native_event_role');
  assert.equal(field(role, 'event'), event.id, 'Role belongs to another frame occurrence');
  assert.ok(attrValues(obligation, 'event_role').includes(role.id), 'Role is not owned by the A3 obligation');
  for (const id of attrValues(role, 'port')) {
    const port = index.get(id);
    assert.equal(port?.type, 'sem.native_event_port');
    assert.equal(field(port, 'event'), event.id);
    assert.equal(field(port, 'requirement'), field(role, 'requirement'));
  }
}

function verifyBinding(binding, parameter, obligation, event, source) {
  assert.equal(field(binding, 'parameter'), parameter.id);
  assert.equal(field(binding, 'obligation'), obligation.id, 'Method binding crossed an obligation');
  assert.equal(field(binding, 'event'), event.id, 'Method binding crossed an event');
  const roles = attrValues(obligation, 'event_role').map(id => source.get(id))
    .filter(role => field(role, 'event') === event.id && field(role, 'role') === field(parameter, 'role'));
  same(binding, 'role', roles.map(role => role.id));
  const options = roles.flatMap(role => {
    own(obligation, event, role, source);
    return attrValues(role, 'port');
  });
  same(binding, 'option', options);
  const status = field(binding, 'status');
  const nominal = field(binding, 'nominal');
  assert.ok(['open', 'ambiguous', 'unverified', 'bound'].includes(status), 'Unknown method binding state');
  const competing = roles.length > 1 || roles.some(role => field(role, 'status') === 'alternatives');
  const unique = roles.length === 1 && field(roles[0], 'status') === 'supported' && options.length === 1
    && field(source.get(options[0]), 'attachment') === 'direct';
  const expected = competing ? 'ambiguous' : !options.length ? 'open'
    : field(parameter, 'value_kind') === 'nominal_mention' ? 'bound' : 'unverified';
  assert.equal(status, expected, 'Binding confused unresolved roles, mentions, or verified payloads');
  if (!competing && options.length) assert.ok(unique, 'Catalog binding lacks one supported direct witness');
  if (status === 'bound') {
    assert.equal(field(parameter, 'value_kind'), 'nominal_mention', 'A native mention does not validate a payload or identity');
    assert.ok(unique, 'Binding selected among competing or tentative role ports');
    assert.equal(nominal, field(source.get(options[0]), 'nominal'), 'Bound nominal differs from its exact port witness');
  } else {
    assert.equal(nominal, undefined, 'Unresolved binding chose a nominal');
  }
}

function verifyBlockers(blockers, bindings, obligation, event, method, a3, source, declarations) {
  const actual = [];
  for (const blocker of blockers) {
    assert.equal(field(blocker, 'obligation'), obligation.id, 'Blocker belongs to another obligation');
    assert.equal(field(blocker, 'event'), event.id, 'Blocker belongs to another event');
    assert.equal(field(blocker, 'method'), method.id, 'Blocker belongs to another method');
    actual.push(JSON.stringify([field(blocker, 'reason'), field(blocker, 'witness')]));
  }
  const expected = [];
  const record = (reason, refs) => expected.push(...refs.map(ref => JSON.stringify([reason, ref])));
  if (field(event, 'form') === 'interrogative') record('question_form', [event.id]);
  if (field(event, 'polarity') === 'explicit_negative') record('negative_polarity', [event.id]);
  record('goal_role_unresolved', attrValues(obligation, 'goal_role_alternative'));
  record('response_constraint_unresolved', attrValues(obligation, 'owned_constraint'));
  record('response_target_unresolved', a3.constraintAlternatives.filter(wire =>
    field(wire, 'disposition') === 'open'
      && [field(wire, 'source'), ...attrValues(wire, 'target')].includes(obligation.id)).map(wire => wire.id));
  const sourceCandidate = source.get(field(obligation, 'candidate'));
  record('dependent_scope_open', attrValues(sourceCandidate, 'dependent_relation'));
  record('pending_required_parameter', bindings.filter(binding =>
    field(declarations.get(field(binding, 'parameter')), 'required') === 'true'
      && field(binding, 'status') !== 'bound').map(binding => binding.id));
  const requiredMentions = new Set(bindings.filter(binding => field(binding, 'status') === 'bound'
    && field(declarations.get(field(binding, 'parameter')), 'required') === 'true').map(binding => field(binding, 'nominal')));
  record('participant_reference_open', attrValues(obligation, 'participant_site')
    .filter(id => requiredMentions.has(field(source.get(id), 'nominal'))));
  assert.equal(actual.length, new Set(actual).size, 'Duplicate method blocker');
  assert.deepEqual(new Set(actual), new Set(expected), 'Missing or unrelated method blocker witness');
}

/** Check evidence joins without prescribing generated identifiers or order. */
export function verifyMethods(a3, result, catalog) {
  const source = inventory(a3.circuit.wires);
  const output = inventory(result.circuit.wires);
  const declarations = inventory(catalog);
  for (const [id, original] of source) assert.deepEqual(output.get(id), original, 'Method projection altered the A3 handoff');
  const additions = result.circuit.wires.filter(wire => !source.has(wire.id));
  const kinds = new Set(Object.values(type));
  for (const wire of additions) {
    assert.ok(kinds.has(wire.type), 'Method projection emitted execution, action authority, or an unexpected wire');
    if ([type.method, type.parameter].includes(wire.type)) {
      assert.deepEqual(wire, declarations.get(wire.id), 'Method output invented declaration data');
    }
    for (const token of Object.values(wire.attrs).flat()) {
      const value = readVal(token);
      if (value.kind === 'ref') assert.ok(output.has(value.v), 'Dangling method witness reference');
    }
  }
  const [receipt, ...extra] = additions.filter(wire => wire.type === type.receipt);
  assert.ok(receipt && !extra.length, 'Expected one advisory method receipt');
  assert.deepEqual(result.receipt, receipt);
  assert.equal(field(receipt, 'preservation'), a3.receipt.id);
  assert.equal(field(receipt, 'turn'), field(a3.receipt, 'turn'));
  same(receipt, 'candidate', result.candidates.map(wire => wire.id));
  const status = !a3.obligations.length ? a3.status : !result.candidates.length ? 'no_candidates'
    : result.candidates.every(wire => field(wire, 'status') === 'eligible') ? 'eligible'
    : result.candidates.every(wire => field(wire, 'status') === 'pending') ? 'pending' : 'mixed';
  assert.equal(field(receipt, 'status'), status);
  assert.equal(result.status, status);
  const views = { candidates: type.candidate, bindings: type.binding, blockers: type.blocker };
  for (const [name, wireType] of Object.entries(views)) assert.deepEqual(result[name], result.circuit.byType(wireType));
  const obligations = inventory(a3.obligations);
  const seen = new Set(), signatures = new Set(), bindings = new Set(), blockers = new Set();
  for (const candidate of result.candidates) {
    const obligation = obligations.get(field(candidate, 'obligation'));
    assert.ok(obligation, 'Method candidate lacks an original A3 obligation');
    assert.equal(field(obligation, 'disposition'), 'open', 'Method instantiation acquired action authority');
    assert.equal(field(candidate, 'authority'), 'none', 'Method candidate must remain non-authorizing');
    const event = source.get(field(candidate, 'event'));
    assert.equal(event?.type, 'sem.native_event_frame');
    assert.equal(field(event, 'goal'), field(obligation, 'goal'), 'Event belongs to another obligation');
    assert.equal(field(event, 'turn'), field(obligation, 'turn'));
    assert.equal(field(event, 'clause'), field(obligation, 'clause'));
    assert.ok(attrValues(obligation, 'event_frame').includes(event.id), 'Event is not authorized as obligation evidence');
    assert.equal(field(event, 'status'), 'hypothesis');
    const method = declarations.get(field(candidate, 'method'));
    assert.equal(method?.type, type.method, 'Method candidate lacks its declaration');
    assert.equal(field(method, 'purpose'), 'preparatory');
    assert.ok(field(method, 'result_kind'), 'Preparatory declaration has no typed result');
    assert.equal(field(candidate, 'result_kind'), field(method, 'result_kind'), 'Candidate result differs from its declaration');
    assert.equal(field(method, 'frame'), field(event, 'frame'), 'Method declaration describes a different event frame');
    assert.deepEqual(output.get(method.id), method);
    const key = JSON.stringify([obligation.id, event.id, method.id]);
    assert.ok(!seen.has(key), 'Method candidate duplicates a declaration on one event');
    seen.add(key);

    const parameters = catalog.filter(wire => wire.type === type.parameter && field(wire, 'method') === method.id);
    const signature = JSON.stringify([obligation.id, event.id, field(method, 'result_kind'), parameters.map(parameter =>
      JSON.stringify(['role', 'value_kind', 'required'].map(slot => field(parameter, slot)))).sort()]);
    assert.ok(!signatures.has(signature), 'Alternatives differ only in their labels');
    signatures.add(signature);
    const linkedBindings = attrValues(candidate, 'binding').map(id => output.get(id));
    assert.ok(linkedBindings.every(wire => wire?.type === type.binding), 'Candidate binding points outside the binding projection');
    same(candidate, 'binding', result.bindings.filter(wire => field(wire, 'obligation') === obligation.id
      && field(wire, 'event') === event.id && parameters.some(parameter => parameter.id === field(wire, 'parameter')))
      .map(wire => wire.id));
    assert.equal(linkedBindings.length, parameters.length, 'Parameter absence must remain a visible binding state');
    assert.deepEqual(new Set(linkedBindings.map(wire => field(wire, 'parameter'))),
      new Set(parameters.map(wire => wire.id)), 'Lost or substituted a declared parameter');
    for (const binding of linkedBindings) {
      const parameter = declarations.get(field(binding, 'parameter'));
      assert.deepEqual(output.get(parameter.id), parameter);
      verifyBinding(binding, parameter, obligation, event, source);
      bindings.add(binding.id);
    }
    const linkedBlockers = attrValues(candidate, 'blocker').map(id => output.get(id));
    assert.ok(linkedBlockers.every(wire => wire?.type === type.blocker), 'Candidate blocker points outside the blocker projection');
    verifyBlockers(linkedBlockers, linkedBindings, obligation, event, method, a3, source, declarations);
    for (const blocker of linkedBlockers) blockers.add(blocker.id);
    const status = field(candidate, 'status');
    assert.equal(status, linkedBlockers.length ? 'pending' : 'eligible', 'Candidate ignored a method blocker');
    const requiredOpen = linkedBindings.some(binding => field(declarations.get(field(binding, 'parameter')), 'required') === 'true'
      && field(binding, 'status') !== 'bound');
    if (status === 'eligible') {
      assert.equal(field(event, 'form'), 'imperative');
      assert.equal(field(event, 'polarity'), 'unmarked');
      assert.equal(requiredOpen, false, 'Method eligibility ignored an unresolved required parameter');
      assert.equal(attrValues(obligation, 'goal_role_alternative').length, 0, 'Method eligibility resolved a disputed goal role');
      assert.equal(attrValues(obligation, 'owned_constraint').length, 0, 'Method eligibility ignored an unresolved owned constraint');
      assert.ok(!a3.constraintAlternatives.some(wire => [field(wire, 'source'), ...attrValues(wire, 'target')].includes(obligation.id)),
        'Method eligibility chose an unresolved response target');
      const gaps = attrValues(obligation, 'gap').map(id => field(source.get(id), 'reason'));
      assert.ok(!gaps.includes('dependent_scope_open'), 'Method eligibility ignored dependent scope');
    }
  }
  const compatible = a3.obligations.flatMap(obligation => attrValues(obligation, 'event_frame').flatMap(id =>
    catalog.filter(wire => wire.type === type.method && field(wire, 'frame') === field(source.get(id), 'frame'))
      .map(method => JSON.stringify([obligation.id, id, method.id]))));
  assert.deepEqual(seen, new Set(compatible), 'The projection lost or invented an event/method declaration alternative');
  assert.equal(bindings.size, result.bindings.length, 'A binding escaped its actual method candidate');
  assert.equal(blockers.size, result.blockers.length, 'A blocker escaped its actual method candidate');
  return additions;
}
