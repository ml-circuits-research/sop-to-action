import { isDeepStrictEqual } from 'node:util';
import { attrFirst as field, attrValues, readVal } from '../../../kernel/src/sop.mjs';

const nativeTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const requestForms = new Set(['imperative', 'interrogative']);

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

export function measure(input, result) {
  const { circuit, outcome, roots, goalCircuits, status } = result;
  const syntax = nativeSyntax(input);
  const clauses = syntax.filter(wire => wire.type === 'syntax.clause');
  const incoming = new Set(syntax.filter(wire => wire.type === 'syntax.relation').map(wire => field(wire, 'to')));
  const coordinated = new Set(syntax.filter(wire => wire.type === 'syntax.coordination').flatMap(wire => attrValues(wire, 'conjunct')));
  const requests = clauses.filter(wire => requestForms.has(field(wire, 'form')));
  const eligible = requests.filter(wire => attrValues(wire, 'verb').length === 1 && !field(wire, 'ellipsis')
    && !incoming.has(wire.id) && !coordinated.has(wire.id));
  const assistant = input.some(wire => wire.type === 'dialogue.current' && field(wire, 'speaker') === 'assistant');
  check(isDeepStrictEqual(circuit.wires.filter(wire => nativeTypes.has(wire.type)), syntax), 'native_syntax_changed');
  check(isDeepStrictEqual(circuit.byType('sem.interpretation_outcome'), [outcome]), 'native_outcome_inventory');
  check(isDeepStrictEqual(circuit.byType('sem.request_goal'), roots), 'native_root_inventory');
  check(roots.length === goalCircuits.length && roots.length === Number(!assistant && eligible.length === 1), 'native_root_cardinality');
  check(status === (!syntax.length ? 'missing_syntax' : roots.length ? 'goal_hypotheses' : 'no_licensed_goal')
    && field(outcome, 'status') === status, 'native_outcome_status');
  check(sameIDs(attrValues(outcome, 'syntax'), syntax.map(wire => wire.id)), 'native_outcome_syntax');
  check(sameIDs(attrValues(outcome, 'clause'), clauses.map(wire => wire.id)), 'native_outcome_clauses');
  check(isDeepStrictEqual(attrValues(outcome, 'goal'), roots.map(wire => wire.id)), 'native_outcome_roots');
  check(circuit.wires.every(wire => !['turn.lexical_span', 'turn.passage', 'dialogue.message'].includes(wire.type)
    && (!['turn.input', 'turn.syntax_input'].includes(wire.type) || !Object.keys(wire.attrs).length)), 'raw_source_in_native_output');
  if (status === 'no_licensed_goal') check(field(outcome, 'reason') === (assistant ? 'assistant_turn'
    : eligible.length > 1 ? 'competing_clauses' : 'no_independent_request_form'), 'native_abstention_reason');
  const [root] = roots;
  let family = 'none';
  let unresolvedClauses = 0;
  let unresolvedRequestForms = 0;
  let dependentRelations = 0;
  let unattachedClauses = 0;
  if (root) {
    const [matrix] = eligible;
    const [slice] = goalCircuits;
    const candidate = circuit.get(field(root, 'candidate'));
    const unresolved = clauses.filter(wire => wire.id !== matrix.id);
    family = field(matrix, 'form');
    unresolvedClauses = unresolved.length;
    unresolvedRequestForms = unresolved.filter(wire => requestForms.has(field(wire, 'form'))).length;
    check(candidate?.type === 'sem.syntax_goal_candidate' && field(candidate, 'form') === family
      && field(candidate, 'observed_verb') === field(matrix, 'verb') && field(candidate, 'illocution') === 'unknown', 'native_candidate_hypothesis');
    check(field(root, 'clause') === matrix.id && field(candidate, 'clause') === matrix.id
      && field(root, 'turn') === field(candidate, 'turn') && field(root, 'turn') === field(outcome, 'turn'), 'native_candidate_provenance');
    check(sameIDs(attrValues(candidate, 'unresolved_clause'), unresolved.map(wire => wire.id)), 'native_unresolved_inventory');
    const relations = syntax.filter(wire => wire.type === 'syntax.relation');
    const expectedRelations = new Set();
    const attachable = new Set([matrix.id]);
    for (const origin of attachable) {
      for (const edge of relations.filter(wire => field(wire, 'from') === origin)) {
        const target = field(edge, 'to');
        if (field(edge, 'attachment') || !unresolved.some(wire => wire.id === target) || coordinated.has(target)
          || relations.filter(wire => field(wire, 'to') === target).length !== 1) continue;
        expectedRelations.add(edge.id);
        attachable.add(target);
      }
    }
    check(sameIDs(attrValues(candidate, 'dependent_relation'), expectedRelations), 'unverified_native_dependency');
    const unattached = attrValues(candidate, 'unattached_clause');
    check(sameIDs(unattached, unresolved.filter(wire => !attachable.has(wire.id)).map(wire => wire.id)), 'native_unattached_inventory');
    dependentRelations = expectedRelations.size;
    unattachedClauses = unattached.length;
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
    }
    check(sameIDs(visited, slice.wires.map(wire => wire.id)), 'native_goal_unreachable_wire');
  }
  return { status, reason: field(outcome, 'reason'), family, clauses: clauses.length, requestForms: requests.length, eligible: eligible.length,
    embeddedRequestForms: requests.filter(wire => incoming.has(wire.id)).length,
    coordinatedRequestForms: requests.filter(wire => coordinated.has(wire.id)).length,
    unresolvedClauses, unresolvedRequestForms, dependentRelations, unattachedClauses };
}
