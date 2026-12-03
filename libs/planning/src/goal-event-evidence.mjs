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

/** Each comparison cites the direct ports of one event requirement and its premise. */
export function validateEventRolePreferences(circuit, check) {
  const preferences = circuit.byType('sem.native_event_role_preference');
  const declarations = circuit.byType('sem.event_role_preference_policy');
  const classes = circuit.byType('sem.event_role_preference_head_class');
  const used = new Set();
  const comparisons = new Set();
  const get = (wire, slot) => circuit.get(field(wire, slot));

  for (const preference of preferences) {
    const event = get(preference, 'event');
    const role = get(preference, 'role');
    const favored = get(preference, 'favored_port');
    const alternative = get(preference, 'alternative_port');
    const policy = get(preference, 'policy');
    const headClass = get(preference, 'head_class');
    const anchor = get(preference, 'anchor');
    const favoredNominal = get(favored, 'nominal');
    const alternativeNominal = get(alternative, 'nominal');
    check(field(role, 'event') === event.id && field(role, 'status') === 'alternatives'
      && favoredNominal.id !== alternativeNominal.id
      && [favored, alternative].every(port => cites(role, 'port', port.id) && field(port, 'event') === event.id
        && field(port, 'requirement') === field(role, 'requirement') && field(port, 'kind') === 'direct_complement'
        && field(port, 'attachment') === 'direct'),
    'event preference cites ports outside its direct role scope');
    check(field(policy, 'frame') === field(event, 'frame') && field(policy, 'role') === field(role, 'role')
      && field(policy, 'favored_class') === headClass.id && field(policy, 'disfavored_class') === 'anchored_personal_head'
      && foldedContains(headClass, 'member', field(favoredNominal, 'head'))
      && !circuit.byType('source.conversation_pronoun').some(wire => field(wire, 'slot') === 'head'
        && field(wire, 'form') === 'personal' && cites(wire, 'surface', field(favoredNominal, 'head')))
      && !circuit.byType('sem.conversation_role').some(wire => field(wire, 'nominal') === favoredNominal.id
        && field(wire, 'slot') === 'head' && field(wire, 'form') === 'personal'),
    'event preference disagrees with its frame policy or favored evidence');
    const entry = get(anchor, 'entry');
    const current = get(anchor, 'current');
    const voice = get(anchor, 'voice');
    const speaker = field(current, 'speaker');
    const surface = field(alternativeNominal, 'head');
    check(field(anchor, 'nominal') === alternativeNominal.id && field(anchor, 'turn') === field(event, 'turn')
      && ['clause', 'owner'].every(slot => field(anchor, slot) === field(event, 'clause'))
      && field(anchor, 'port') === 'complement' && field(anchor, 'slot') === 'head' && field(anchor, 'form') === 'personal'
      && field(anchor, 'person') === 'first' && field(anchor, 'number') === 'singular' && field(anchor, 'perspective') === 'speaker'
      && field(anchor, 'status') === 'anchored_role' && field(anchor, 'participant') === speaker
      && field(voice, 'speaker') === speaker && field(anchor, 'surface') === surface
      && field(entry, 'slot') === 'head' && field(entry, 'form') === 'personal' && field(entry, 'person') === 'first'
      && field(entry, 'number') === 'singular' && cites(entry, 'surface', surface),
    'event preference cites an unrelated conversation anchor');
    const comparison = JSON.stringify([role.id, favored.id, alternative.id, anchor.id, policy.id]);
    check(!comparisons.has(comparison), 'duplicate event role preference');
    comparisons.add(comparison);
    used.add(policy.id);
    used.add(headClass.id);
  }
  check([...declarations, ...classes].every(wire => used.has(wire.id)), 'unused event preference declaration');
}
