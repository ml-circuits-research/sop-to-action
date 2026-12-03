import { attrFirst as field, attrValues } from '../../kernel/src/sop.mjs';

export const eventCatalogTypes = new Set(['sem.command_frame', 'sem.command_head_class', 'sem.command_role_requirement']);
const frameType = 'sem.native_event_frame';
const roleType = 'sem.native_event_role';
const portType = 'sem.native_event_port';
const requirementType = 'sem.command_role_requirement';

const members = (wires, slot) => Map.groupBy(wires, wire => field(wire, slot));
const cites = (wire, slot, id) => attrValues(wire, slot).includes(id);
const foldedContains = (wire, slot, value) => attrValues(wire, slot)
  .some(candidate => candidate.toLowerCase() === value?.toLowerCase());

/** Verify event provenance and ownership without asking the A2 producer to replay. */
export function validateEventEvidence(circuit, currentSyntax, check) {
  const frames = circuit.byType(frameType);
  const roles = circuit.byType(roleType);
  const ports = circuit.byType(portType);
  if (!frames.length && !roles.length && !ports.length) return;

  const current = type => circuit.byType(type).filter(wire => currentSyntax.has(wire.id));
  const clauses = current('syntax.clause');
  const relations = current('syntax.relation');
  const coordinations = current('syntax.coordination');
  const requirements = members(circuit.byType(requirementType), 'frame');
  const rolesByFrame = members(roles, 'event');
  const portsByFrame = members(ports, 'event');
  const coveredFrames = new Set();

  for (const event of frames) {
    const goal = circuit.get(field(event, 'goal'));
    const clause = circuit.get(field(event, 'clause'));
    const candidate = circuit.get(field(event, 'candidate'));
    const frame = circuit.get(field(event, 'frame'));
    check(['turn', 'clause', 'candidate'].every(slot => field(event, slot) === field(goal, slot))
      && currentSyntax.has(clause.id)
      && !relations.some(relation => field(relation, 'to') === clause.id)
      && !coordinations.some(coordination => cites(coordination, 'conjunct', clause.id)),
    'event frame must cite its own standalone goal clause');
    const predicate = field(clause, 'verb');
    check(predicate === field(candidate, 'observed_verb') && predicate === field(event, 'predicate')
      && foldedContains(frame, 'verb', predicate)
      && field(event, 'form') === field(candidate, 'form') && field(event, 'form') === field(clause, 'form')
      && field(event, 'polarity') === (attrValues(clause, 'negation').length ? 'explicit_negative' : 'unmarked')
      && !field(clause, 'ellipsis'), 'event frame disagrees with its native predicate or catalog');
    const key = JSON.stringify([goal.id, frame.id]);
    check(!coveredFrames.has(key), 'duplicate frame hypothesis for one goal and catalog frame');
    coveredFrames.add(key);

    const declared = requirements.get(frame.id) ?? [];
    const ownedRoles = rolesByFrame.get(event.id) ?? [];
    const ownedPorts = members(portsByFrame.get(event.id) ?? [], 'requirement');
    const citedRequirements = new Set(ownedRoles.map(role => field(role, 'requirement')));
    check(ownedRoles.length === declared.length && citedRequirements.size === declared.length
      && declared.every(requirement => citedRequirements.has(requirement.id))
      && [...ownedPorts.keys()].every(id => citedRequirements.has(id)), 'event roles disagree with the event catalog');
    for (const role of ownedRoles) {
      const requirement = circuit.get(field(role, 'requirement'));
      const evidence = ownedPorts.get(requirement.id) ?? [];
      const linked = attrValues(role, 'port');
      const witnesses = new Set(evidence.map(port => JSON.stringify(['kind', 'nominal', 'relation'].map(slot => field(port, slot)))));
      check(field(role, 'role') === field(requirement, 'role') && linked.length === evidence.length
        && witnesses.size === evidence.length
        && new Set(linked).size === evidence.length && evidence.every(port => linked.includes(port.id)),
      'event role cites a port or declaration outside its frame requirement');
      const status = !evidence.length ? 'open'
        : evidence.length === 1 && field(evidence[0], 'attachment') === 'direct' ? 'supported' : 'alternatives';
      check(field(role, 'status') === status, 'event role status disagrees with its ports');
      for (const port of evidence) {
        validatePort(circuit, port, clause, requirement, { currentSyntax, clauses, relations, coordinations }, check);
      }
    }
  }
}

function validatePort(circuit, port, clause, requirement, native, check) {
  const { currentSyntax, clauses, relations, coordinations } = native;
  const kind = field(port, 'kind');
  const nominal = circuit.get(field(port, 'nominal'));
  const relation = circuit.get(field(port, 'relation'));
  const classId = field(port, 'head_class');
  check(kind === field(requirement, 'port_kind') && currentSyntax.has(nominal.id)
    && classId === field(requirement, 'head_class')
    && (!classId || foldedContains(circuit.get(classId), 'member', field(nominal, 'head'))),
  'event port disagrees with its native owner or catalog class');

  const complement = cites(clause, 'complement', nominal.id);
  if (kind === 'direct_complement') {
    check(complement && !relation, 'event complement must belong to its own clause');
  } else {
    check(relation && currentSyntax.has(relation.id) && field(relation, 'from') === clause.id
      && field(relation, 'to') === nominal.id && attrValues(relation, 'marker').length === 1
      && foldedContains(requirement, 'marker', field(relation, 'marker'))
      && !attrValues(relation, 'negation').length, 'event marked port must use its own native clause relation');
  }

  if (field(port, 'attachment') === 'direct') {
    const competing = relations.some(edge => edge.id !== relation?.id && field(edge, 'to') === nominal.id)
      || clauses.some(owner => cites(owner, 'subject', nominal.id)
        || owner.id !== clause.id && cites(owner, 'complement', nominal.id))
      || coordinations.some(group => cites(group, 'conjunct', nominal.id));
    check(!field(requirement, 'order') && !field(relation, 'attachment') && !(relation && complement) && !competing,
      'event port overstates a tentative attachment');
  }
}
