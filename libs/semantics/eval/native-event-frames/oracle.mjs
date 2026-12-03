import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues, parseSop, readVal } from '../../../kernel/src/sop.mjs';
import { digest } from './source.mjs';

const path = new URL('../../../../knowledge/stages/command-roles/catalog.sop', import.meta.url);
const bytes = readFileSync(path);
export const defaultCatalog = parseSop(bytes.toString('utf8'));
export const defaultCatalogSha256 = digest(bytes);
const emitted = new Map([
  ['sem.native_event_frame', 'eventFrames'],
  ['sem.native_event_role', 'eventRoles'],
  ['sem.native_event_port', 'eventPorts'],
]);

const folded = value => value?.toLowerCase();
const values = (wire, name) => attrValues(wire, name);
const sameSet = (left, right, message) => {
  assert.equal(left.length, new Set(left).size, message);
  assert.deepEqual([...left].sort(), [...new Set(right)].sort(), message);
};

function inventory(wires) {
  const byId = new Map(wires.map(wire => [wire.id, wire]));
  assert.equal(byId.size, wires.length, 'Duplicate wire ID');
  return byId;
}

export function goalEligibility(a2, catalog = defaultCatalog) {
  const lexical = new Set(catalog.filter(wire => wire.type === 'sem.command_frame')
    .flatMap(wire => values(wire, 'verb').map(folded)));
  return new Map(a2.roots.map(goal => {
    const clause = a2.circuit.get(field(goal, 'clause'));
    const candidate = a2.circuit.get(field(goal, 'candidate'));
    const reason = field(goal, 'coordination') ? 'composite'
      : candidate?.type !== 'sem.syntax_goal_candidate' ? 'non_native_matrix'
      : !field(candidate, 'observed_verb') ? 'missing_predicate'
      : !lexical.has(folded(field(clause, 'verb'))) ? 'predicate_outside_catalog'
      : null;
    return [goal.id, reason];
  }));
}

function checkPort(port, requirement, clause, current, all, catalog) {
  const nominal = current.get(field(port, 'nominal'));
  assert.equal(nominal?.type, 'syntax.nominal', 'A role requires a current native nominal');
  const kind = field(port, 'kind');
  assert.equal(kind, field(requirement, 'port_kind'));
  const relation = current.get(field(port, 'relation'));
  if (kind === 'direct_complement') {
    assert.equal(field(port, 'relation'), undefined);
    assert.ok(values(clause, 'complement').includes(nominal.id), 'Complement came from outside the frame clause');
  } else {
    assert.equal(kind, 'prepositional_object');
    assert.equal(relation?.type, 'syntax.relation');
    assert.equal(field(relation, 'from'), clause.id, 'Relation came from outside the frame clause');
    assert.equal(field(relation, 'to'), nominal.id, 'Relation does not govern the nominated operand');
    assert.equal(values(relation, 'negation').length, 0, 'A negated marker licensed a port');
    const markers = values(relation, 'marker').map(folded);
    assert.equal(markers.length, 1);
    assert.ok(values(requirement, 'marker').map(folded).includes(markers[0]), 'Catalog marker did not license the port');
  }
  const classId = field(requirement, 'head_class');
  assert.equal(field(port, 'head_class'), classId, 'Expected the catalog head-class witness');
  if (classId) {
    const headClass = catalog.get(classId);
    assert.equal(headClass?.type, 'sem.command_head_class');
    assert.ok(values(headClass, 'member').map(folded).includes(folded(field(nominal, 'head'))));
    assert.deepEqual(all.get(classId), headClass, 'Head-class witness missing or modified');
  }
  const shared = [...current.values()].some(other => {
    if (other.type === 'syntax.clause') return field(other, 'subject') === nominal.id
      || (other.id !== clause.id || relation) && values(other, 'complement').includes(nominal.id);
    if (other.type === 'syntax.coordination') return values(other, 'conjunct').includes(nominal.id);
    if (other.type === 'syntax.relation') return other.id !== relation?.id && field(other, 'to') === nominal.id;
    return false;
  });
  const uncertain = shared || field(relation, 'attachment') === 'ambiguous';
  assert.equal(field(port, 'attachment'), uncertain ? 'tentative' : 'direct', 'Unresolved native ownership became certain');
}

export function verifyEventFrames(a2, result, catalog = defaultCatalog) {
  const original = inventory(a2.circuit.wires);
  const indexedCatalog = inventory(catalog);
  const all = inventory(result.circuit.wires);
  const outcomeSyntax = new Set(values(a2.outcome, 'syntax'));
  const current = new Map([...original].filter(([id]) => outcomeSyntax.has(id)));
  const eligibility = goalEligibility(a2, catalog);
  const goals = new Map(a2.roots.map((goal, index) => [goal.id, { goal, slice: a2.goalCircuits[index] }]));
  for (const [id, wire] of original) assert.deepEqual(all.get(id), wire, 'Opt-in projection changed an existing A2 record');
  const additions = result.circuit.wires.filter(({ id }) => !original.has(id));
  for (const wire of additions) {
    if (!emitted.has(wire.type)) {
      assert.deepEqual(wire, indexedCatalog.get(wire.id), 'Unexpected execution, call, or undeclared output');
    }
    for (const token of Object.values(wire.attrs).flat()) {
      const value = readVal(token);
      if (value.kind === 'ref') assert.ok(all.has(value.v), 'Dangling event projection reference');
    }
  }
  for (const [type, view] of emitted) {
    assert.deepEqual(result[view], result.circuit.byType(type), 'Public view differs from the event circuit');
  }

  const checkedFrames = new Set();
  const checkedPorts = new Set();
  const checkedRoles = new Set();
  for (const frame of result.eventFrames) {
    const goalId = field(frame, 'goal');
    assert.equal(eligibility.get(goalId), null, 'Frame attached to an ineligible or nonexistent A2 goal');
    const { goal, slice } = goals.get(goalId);
    assert.ok(values(a2.outcome, 'goal').includes(goal.id), 'Goal absent from current semantic outcome');
    assert.equal(field(frame, 'turn'), field(goal, 'turn'), 'Frame changed turn');
    assert.equal(field(frame, 'turn'), field(a2.outcome, 'turn'));
    assert.equal(field(frame, 'clause'), field(goal, 'clause'), 'Frame changed licensed clause anchor');
    assert.equal(field(frame, 'candidate'), field(goal, 'candidate'), 'Frame changed licensed candidate');
    const clause = current.get(field(frame, 'clause'));
    const candidate = original.get(field(frame, 'candidate'));
    assert.equal(clause?.type, 'syntax.clause');
    assert.deepEqual(slice.get(clause.id), clause, 'Frame clause is outside its licensed goal circuit');
    assert.deepEqual(slice.get(candidate.id), candidate, 'Frame candidate is outside its licensed goal circuit');
    assert.equal(field(frame, 'predicate'), field(clause, 'verb'));
    assert.equal(field(frame, 'predicate'), field(candidate, 'observed_verb'));
    assert.equal(field(frame, 'form'), field(clause, 'form'), 'Event modality differs from native clause form');
    assert.equal(field(frame, 'polarity'), values(clause, 'negation').length ? 'explicit_negative' : 'unmarked',
      'Event polarity differs from native negation');
    assert.equal(field(frame, 'status'), 'hypothesis', 'Frame cannot settle user intent');
    const declaration = indexedCatalog.get(field(frame, 'frame'));
    assert.equal(declaration?.type, 'sem.command_frame', 'Frame has no installed declaration');
    assert.deepEqual(all.get(declaration.id), declaration, 'Frame declaration missing or modified');
    assert.ok(values(declaration, 'verb').map(folded).includes(folded(field(frame, 'predicate'))));
    const key = JSON.stringify([goal.id, declaration.id]);
    assert.ok(!checkedFrames.has(key), 'Duplicate frame hypothesis for one goal and declaration');
    checkedFrames.add(key);

    const declaredRoles = catalog.filter(wire => wire.type === 'sem.command_role_requirement'
      && field(wire, 'frame') === declaration.id);
    const roles = result.eventRoles.filter(wire => field(wire, 'event') === frame.id);
    sameSet(roles.map(wire => field(wire, 'requirement')), declaredRoles.map(wire => wire.id),
      'Each declared requirement must be represented, including absent slots');
    for (const role of roles) {
      checkedRoles.add(role.id);
      const requirement = indexedCatalog.get(field(role, 'requirement'));
      assert.deepEqual(all.get(requirement.id), requirement, 'Requirement witness missing or modified');
      assert.equal(field(role, 'role'), field(requirement, 'role'));
      const ports = result.eventPorts.filter(wire => field(wire, 'event') === frame.id
        && field(wire, 'requirement') === requirement.id);
      sameSet(values(role, 'port'), ports.map(wire => wire.id), 'Role discarded or misattributed alternative ports');
      const identities = new Set();
      for (const port of ports) {
        checkedPorts.add(port.id);
        const identity = JSON.stringify([field(port, 'nominal'), field(port, 'kind'), field(port, 'relation')]);
        assert.ok(!identities.has(identity), 'Duplicate native port witness');
        identities.add(identity);
        checkPort(port, requirement, clause, current, all, indexedCatalog);
      }
      const status = !ports.length ? 'open' : ports.length === 1 && field(ports[0], 'attachment') === 'direct'
        ? 'supported' : 'alternatives';
      assert.equal(field(role, 'status'), status, 'Role state disagrees with its unique, unresolved, or absent ports');
    }
  }
  assert.equal(checkedPorts.size, result.eventPorts.length, 'A port escaped its role and event');
  assert.equal(checkedRoles.size, result.eventRoles.length, 'A role escaped its event and requirement');
  return { eligibility, additions };
}
