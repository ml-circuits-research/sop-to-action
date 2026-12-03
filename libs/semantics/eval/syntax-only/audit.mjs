import { isDeepStrictEqual } from 'node:util';
import { attrFirst as field, attrValues, readVal } from '../../../kernel/src/sop.mjs';

const nativeTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const requestForms = new Set(['imperative', 'interrogative']);
const inverseOwnership = [
  ['sem.request_goal', 'sem.participant_site', 'goal'],
  ['sem.request_goal', 'sem.information_demand', 'goal'],
  ['sem.participant_site', 'sem.participant_option', 'site'],
  ['sem.participant_option', 'sem.participant_preference', 'option'],
  ['syntax.nominal', 'sem.conversation_role', 'nominal'],
  ['sem.conversation_role', 'sem.conversation_possessive', 'possessor'],
];

export class SyntaxOnlyError extends Error {}

function check(condition, code) {
  if (!condition) throw new SyntaxOnlyError(code);
}

export function nativeSyntax(wires) {
  return wires.filter(wire => nativeTypes.has(wire.type));
}

export function selectNativeInput(wires) {
  return wires.flatMap(wire => {
    if (wire.type === 'turn.input' || wire.type === 'turn.syntax_input') return [{ ...wire, attrs: {} }];
    return nativeTypes.has(wire.type) || wire.type === 'dialogue.current' || wire.type === 'turn.context' ? [wire] : [];
  });
}

function sameIDs(left, right) {
  return isDeepStrictEqual([...left].sort(), [...right].sort());
}

export function projection(result) {
  return { status: result.status, outcome: result.outcome, roots: result.roots,
    reachable: result.goalCircuits.map(slice => slice.wires) };
}

export function assertSameNativeResult(left, right) {
  check(isDeepStrictEqual(left.circuit.wires, right.circuit.wires)
    && isDeepStrictEqual(projection(left), projection(right)), 'source_changed_native_projection');
}

function dependencyClosure(matrix, clauses, relations, coordinated) {
  const ownedClauses = new Set([matrix]);
  const edges = new Set();
  for (const origin of ownedClauses) {
    for (const edge of relations) {
      if (field(edge, 'from') !== origin || field(edge, 'attachment')) continue;
      const target = field(edge, 'to');
      if (!clauses.has(target) || ownedClauses.has(target) || coordinated.has(target)
        || relations.filter(wire => field(wire, 'to') === target).length !== 1) continue;
      edges.add(edge.id);
      ownedClauses.add(target);
    }
  }
  return { ownedClauses, edges };
}

function auditSlice(circuit, slice, root, group, siblingRoots) {
  const visited = new Set([root.id]);
  for (const id of visited) {
    const target = circuit.get(id);
    check(target && isDeepStrictEqual(slice.get(id), target), 'native_goal_dangling_or_modified_reference');
    check(!['turn.lexical_span', 'turn.passage'].includes(target.type)
      && !(target.type === 'turn.input' && Object.hasOwn(target.attrs, 'text')), 'raw_source_in_native_goal');
    check(!/^(?:plan|tool|exec|ground\.plan)\./u.test(target.type), 'downstream_state_in_native_goal');
    for (const token of Object.values(target.attrs).flat()) {
      const value = readVal(token);
      if (value.kind === 'ref') visited.add(value.v);
    }
    for (const [ownerType, type, slot] of inverseOwnership) {
      if (target.type !== ownerType) continue;
      for (const child of circuit.byType(type)) if (field(child, slot) === id) visited.add(child.id);
    }
  }
  check(sameIDs(visited, slice.wires.map(wire => wire.id)), 'native_goal_unreachable_wire');
  if (group) check(!visited.has(group.id), 'native_root_cites_unresolved_group');
  for (const sibling of siblingRoots) {
    if (sibling.id === root.id) continue;
    check(![sibling.id, field(sibling, 'candidate'), field(sibling, 'clause')].some(id => visited.has(id)), 'native_goal_cites_sibling');
  }
}

export function measure(input, result) {
  const { circuit, outcome, roots, goalCircuits, status } = result;
  const syntax = nativeSyntax(input);
  const clauses = syntax.filter(wire => wire.type === 'syntax.clause');
  const clauseIDs = new Set(clauses.map(wire => wire.id));
  const relations = syntax.filter(wire => wire.type === 'syntax.relation');
  const incoming = new Set(relations.map(wire => field(wire, 'to')));
  const coordinated = new Set(syntax.filter(wire => wire.type === 'syntax.coordination').flatMap(wire => attrValues(wire, 'conjunct')));
  const requests = clauses.filter(wire => requestForms.has(field(wire, 'form')));
  const eligible = requests.filter(wire => !field(wire, 'ellipsis') && !incoming.has(wire.id) && !coordinated.has(wire.id));
  const historicalMatrices = eligible.filter(wire => attrValues(wire, 'verb').length === 1);
  const assistant = input.some(wire => wire.type === 'dialogue.current' && field(wire, 'speaker') === 'assistant');
  const historicalMatrix = !assistant && historicalMatrices.length === 1 ? historicalMatrices[0].id : undefined;
  const archived = new Set(circuit.byType('sem.participant_frame').flatMap(frame => attrValues(frame, 'syntax')));
  check(isDeepStrictEqual(circuit.wires.filter(wire => nativeTypes.has(wire.type) && !archived.has(wire.id)), syntax),
    'native_syntax_changed');
  check(selectNativeInput(input).every(wire => isDeepStrictEqual(circuit.get(wire.id), wire)), 'typed_native_input_changed');
  check(isDeepStrictEqual(circuit.byType('sem.interpretation_outcome'), [outcome]), 'native_outcome_inventory');
  check(isDeepStrictEqual(circuit.byType('sem.request_goal'), roots), 'native_root_inventory');
  check(roots.length === goalCircuits.length && sameIDs(roots.map(root => field(root, 'clause')),
    assistant ? [] : eligible.map(wire => wire.id)), 'native_root_cardinality_or_matrix');
  check(!historicalMatrix || roots.some(root => field(root, 'clause') === historicalMatrix), 'prior_single_matrix_displaced');
  check(status === (!syntax.length ? 'missing_syntax' : roots.length ? 'goal_hypotheses' : 'no_licensed_goal')
    && field(outcome, 'status') === status, 'native_outcome_status');
  check(sameIDs(attrValues(outcome, 'syntax'), syntax.map(wire => wire.id)), 'native_outcome_syntax');
  check(sameIDs(attrValues(outcome, 'clause'), clauseIDs), 'native_outcome_clauses');
  check(sameIDs(attrValues(outcome, 'goal'), roots.map(wire => wire.id)), 'native_outcome_roots');
  check(circuit.wires.every(wire => !['turn.lexical_span', 'turn.passage', 'dialogue.message'].includes(wire.type)
    && (!['turn.input', 'turn.syntax_input'].includes(wire.type) || !Object.keys(wire.attrs).length)), 'raw_source_in_native_output');
  if (status === 'no_licensed_goal') check(field(outcome, 'reason') === (assistant ? 'assistant_turn' : 'no_independent_request_form'), 'native_abstention_reason');

  const groups = circuit.byType('sem.syntax_goal_group');
  const [group] = groups;
  const grouped = roots.length > 1;
  check(groups.length === Number(grouped) && field(outcome, 'goal_group') === group?.id, 'native_unresolved_group_inventory');
  if (group) {
    check(field(group, 'turn') === field(outcome, 'turn') && field(group, 'status') === 'relationship_unresolved'
      && sameIDs(attrValues(group, 'goal'), roots.map(wire => wire.id)), 'native_unresolved_group_membership');
  }

  const families = { imperative: 0, interrogative: 0 };
  const groupOwned = new Set();
  let unresolvedClauses = 0;
  let unresolvedRequestForms = 0;
  let dependentRelations = 0;
  let unattachedClauses = 0;
  let missingPredicates = 0;
  for (const [index, root] of roots.entries()) {
    const matrix = circuit.get(field(root, 'clause'));
    const candidate = circuit.get(field(root, 'candidate'));
    const family = field(matrix, 'form');
    families[family]++;
    const verb = field(matrix, 'verb');
    if (!verb) missingPredicates++;
    check(candidate?.type === 'sem.syntax_goal_candidate' && field(candidate, 'form') === family
      && field(candidate, 'observed_verb') === verb && field(candidate, 'illocution') === 'unknown'
      && (field(candidate, 'predicate_status') === 'missing') === !verb, 'native_candidate_hypothesis');
    check(field(candidate, 'clause') === matrix.id && field(root, 'turn') === field(candidate, 'turn')
      && field(root, 'turn') === field(outcome, 'turn'), 'native_candidate_provenance');
    const { ownedClauses, edges } = dependencyClosure(matrix.id, clauseIDs, relations, coordinated);
    const unresolved = clauses.filter(wire => wire.id !== matrix.id && (!grouped || ownedClauses.has(wire.id)));
    check(sameIDs(attrValues(candidate, 'unresolved_clause'), unresolved.map(wire => wire.id)), 'native_unresolved_inventory');
    check(sameIDs(attrValues(candidate, 'dependent_relation'), edges), 'unverified_native_dependency');
    const unattached = attrValues(candidate, 'unattached_clause');
    check(sameIDs(unattached, grouped ? [] : unresolved.filter(wire => !ownedClauses.has(wire.id)).map(wire => wire.id)), 'native_unattached_inventory');
    for (const id of ownedClauses) {
      check(!groupOwned.has(id), 'native_shared_clause_ownership');
      groupOwned.add(id);
    }
    unresolvedClauses += unresolved.length;
    unresolvedRequestForms += unresolved.filter(wire => requestForms.has(field(wire, 'form'))).length;
    dependentRelations += edges.size;
    unattachedClauses += unattached.length;
    auditSlice(circuit, goalCircuits[index], root, group, roots);
  }
  const groupUnattached = group ? clauses.filter(wire => !groupOwned.has(wire.id)) : [];
  if (group) check(sameIDs(attrValues(group, 'unattached_clause'), groupUnattached.map(wire => wire.id)), 'native_group_unattached_inventory');
  return { status, reason: field(outcome, 'reason'), families, historicalMatrix, roots: roots.length, grouped,
    missingPredicates, clauses: clauses.length, requestForms: requests.length, eligible: eligible.length,
    embeddedRequestForms: requests.filter(wire => incoming.has(wire.id)).length,
    coordinatedRequestForms: requests.filter(wire => coordinated.has(wire.id)).length,
    unresolvedClauses, unresolvedRequestForms, dependentRelations, unattachedClauses,
    groupUnattached: groupUnattached.length, groupUnattachedRequestForms: groupUnattached.filter(wire => requestForms.has(field(wire, 'form'))).length };
}
