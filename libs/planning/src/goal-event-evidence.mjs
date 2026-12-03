import { Circuit } from '../../kernel/src/circuit.mjs';
import { conversationRoleType, deriveConversationRoles } from '../../semantics/src/conversation-roles.mjs';
import { attrFirst as field, attrValues } from '../../kernel/src/sop.mjs';
import { deriveNativeEventRolePreferences } from '../../semantics/src/native-event-role-preferences.mjs';
import { deriveNativeEventPortQualifiers } from '../../semantics/src/native-event-frames.mjs';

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

  const qualified = ports.filter(port => attrValues(port, 'qualifier').length);
  if (qualified.length) {
    const licensed = new Map(deriveNativeEventPortQualifiers(circuit.wires, currentSyntax)
      .map(port => [port.id, new Set(attrValues(port, 'qualifier'))]));
    for (const port of qualified) {
      const refs = attrValues(port, 'qualifier');
      check(new Set(refs).size === refs.length && refs.every(id => licensed.get(port.id)?.has(id)),
        'event port cites an unlicensed or duplicate local qualifier');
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

// Compare role references to their declaration content so independent address
// allocation does not weaken or invalidate an otherwise equivalent witness.
function conversationRoleSignature(role, circuit) {
  const citedDeclarations = new Set(['entry', 'voice']);
  return JSON.stringify(Object.keys(role.attrs).sort().map(slot => [slot, attrValues(role, slot).map(value => {
    if (!citedDeclarations.has(slot)) return value;
    const declaration = circuit.get(value);
    return [declaration.type, Object.keys(declaration.attrs).sort()
      .map(key => [key, attrValues(declaration, key).sort()])];
  })]));
}

function validatePreferenceAnchors(circuit, preferences, check) {
  const currents = circuit.byType('dialogue.current');
  check(currents.length === 1, 'event preference requires one current dialogue');
  const [current] = currents;
  const [outcome] = circuit.byType('sem.interpretation_outcome');
  const syntax = attrValues(outcome, 'syntax').map(id => circuit.get(id));
  const seed = new Circuit(syntax);
  const scope = seed.makeWire(seed.nextId('a3.conversation_input.'), 'ground.syntax_goal_input', {
    turn: field(outcome, 'turn'), current: current.id, speaker: field(current, 'speaker'),
  }, { turn: 'ref', current: 'ref' });
  const trusted = new Circuit(deriveConversationRoles(syntax, scope));
  const licensed = new Set(trusted.byType(conversationRoleType).map(role => conversationRoleSignature(role, trusted)));
  for (const preference of preferences) {
    const anchor = circuit.get(field(preference, 'anchor'));
    check(licensed.has(conversationRoleSignature(anchor, circuit)),
      'event preference lacks a trusted current conversation anchor');
  }
}

/** Verify the declared comparisons by their content, independently of allocation order. */
export function validateEventRolePreferences(circuit, check) {
  const preferences = circuit.byType('sem.native_event_role_preference');
  const declarations = [...circuit.byType('sem.event_role_preference_policy'), ...circuit.byType('sem.event_role_preference_head_class')];
  if (!preferences.length && !declarations.length) return;
  if (preferences.length) validatePreferenceAnchors(circuit, preferences, check);
  const signature = wire => JSON.stringify(Object.keys(wire.attrs).sort().map(slot => [slot, attrValues(wire, slot)]));
  const licensed = new Set(deriveNativeEventRolePreferences(circuit.wires).map(signature));
  const used = new Set();
  for (const preference of preferences) {
    check(licensed.delete(signature(preference)), 'unlicensed or duplicate event preference outside its direct role scope');
    used.add(field(preference, 'policy'));
    used.add(field(preference, 'head_class'));
  }
  check(declarations.every(wire => used.has(wire.id)), 'unused event preference declaration');
}
