import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { SchemaValidator } from '../../../kernel/src/schema-validator.mjs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, readVal } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { interpretGoverningSemanticGoals } from '../../src/governing-goals.mjs';
import { interpretLegacySemanticGoals } from '../../src/interpret-legacy-goals.mjs';

export class GateError extends Error {}

function check(condition, code) {
  if (!condition) throw new GateError(code);
}

const schema = new SchemaValidator([new URL('../../../../knowledge/schema/semantic/governing-goals.sop', import.meta.url)]);
const refs = wire => Object.values(wire.attrs).flatMap(tokens =>
  tokens.map(readVal).filter(({ kind }) => kind === 'ref').map(({ v }) => v));

function closure(root, graph) {
  const seen = new Set();
  const visit = id => {
    if (seen.has(id)) return;
    const wire = graph.get(id);
    check(wire, 'dangling_goal_reference');
    seen.add(id);
    for (const target of refs(wire)) visit(target);
  };
  visit(root.id);
  return seen;
}

function span(original, id, turn, owner, slot) {
  const witness = original.get(id);
  check(witness?.type === 'turn.lexical_span' && field(witness, 'turn') === turn.id, 'span_owner');
  const start = Number(field(witness, 'start'));
  const end = Number(field(witness, 'end'));
  const text = field(witness, 'text');
  const source = field(turn, 'text');
  check(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= source.length, 'span_bounds');
  check(source.slice(start, end) === text, 'span_source_text');
  const syntax = original.get(field(witness, 'source'));
  const key = field(witness, 'field');
  const occurrence = Number(field(witness, 'occurrence'));
  check(syntax?.type.startsWith('syntax.') && attrValues(syntax, key)[occurrence - 1] === text, 'span_field_text');
  if (owner) check(syntax.id === owner && key === slot, 'span_syntax_binding');
  return { start, end };
}

export function audit(input, result) {
  const { circuit, roots, goalCircuits, status } = result;
  check(isDeepStrictEqual(circuit.wires.slice(0, input.length), input), 'original_evidence_changed');
  const added = circuit.wires.slice(input.length);
  check(roots.length <= 1 && goalCircuits.length === roots.length, 'goal_cardinality');
  if (!roots.length) {
    check(status === 'unsupported' && added.length === 0, 'unsupported_projection');
    return { subordinateCount: 0, subordinateSpans: 0, tracedSubordinateSpans: 0 };
  }
  check(status === 'goal_hypotheses', 'status_with_root');
  const times = circuit.byType('turn.input');
  check(times.length === 1 && input.some(wire => wire.id === times[0].id), 'synthetic_turn');
  const [turn] = times;
  const original = new Map(input.map(wire => [wire.id, wire]));
  check(new Set(added.map(wire => wire.id)).size === added.length && added.every(wire => !original.has(wire.id)), 'address_collision');
  check(added.every(wire => ['sem.governing_request', 'sem.governing_dependent'].includes(wire.type)), 'unexpected_derived_type');
  check(schema.validate(added, { referenceWires: circuit.wires, strictUnknownTypes: true }).ok, 'schema');
  const [root] = roots;
  const [slice] = goalCircuits;
  check(root.type === 'sem.governing_request' && isDeepStrictEqual(circuit.get(root.id), root), 'root_type');
  check(isDeepStrictEqual(new Set(slice.wires.map(wire => wire.id)), closure(root, circuit)), 'goal_slice_closure');
  check(slice.wires.every(wire => isDeepStrictEqual(circuit.get(wire.id), wire)), 'slice_evidence_changed');
  check(added.every(wire => slice.get(wire.id)), 'unreachable_projection');
  const clause = original.get(field(root, 'clause'));
  const current = original.get(field(root, 'current'));
  const form = field(root, 'form');
  check(field(root, 'turn') === turn.id && current?.type === 'dialogue.current' && field(current, 'speaker') === 'user', 'root_turn');
  check(!input.some(wire => wire.type === 'turn.passage'), 'supplied_passage_projected');
  check(clause?.type === 'syntax.clause' && ['imperative', 'interrogative'].includes(form) && field(clause, 'form') === form, 'root_purpose');
  const opening = span(original, field(root, 'opening_span'), turn);
  const matrix = span(original, field(root, 'verb_span'), turn, clause.id, 'verb');
  const source = field(turn, 'text');
  check(/^\s*$/u.test(source.slice(0, opening.start)) && matrix.start >= opening.start, 'root_source_opening');
  if (form === 'interrogative') check(/\?\s*$/u.test(source), 'question_terminal');

  const clauses = input.filter(wire => wire.type === 'syntax.clause').map(wire => wire.id);
  const dependents = attrValues(root, 'dependent').map(id => circuit.get(id));
  const byClause = new Map();
  const dependentSources = new Set();
  check(dependents.length > 0 && dependents.length === clauses.length - 1, 'dependent_inventory');
  for (const dependent of dependents) {
    check(dependent?.type === 'sem.governing_dependent' && field(dependent, 'turn') === turn.id, 'dependent_turn');
    check(field(dependent, 'role') === 'unclassified', 'dependent_semantic_promotion');
    const child = field(dependent, 'clause');
    const parent = field(dependent, 'governor');
    check(child !== clause.id && !byClause.has(child) && clauses.includes(child) && clauses.includes(parent), 'dependent_clause');
    byClause.set(child, parent);
    const relation = original.get(field(dependent, 'relation'));
    check(relation?.type === 'syntax.relation' && field(relation, 'from') === parent && field(relation, 'to') === child, 'dependent_relation');
    const dependentVerb = span(original, field(dependent, 'verb_span'), turn, child, 'verb');
    check(dependentVerb.start >= matrix.end, 'dependent_verb_precedes_matrix');
    if (field(relation, 'marker')) {
      const marker = span(original, field(dependent, 'marker_span'), turn, relation.id, 'marker');
      check(marker.start >= matrix.end, 'dependent_marker_precedes_matrix');
    }
    dependentSources.add(relation.id);
    for (const address of closure(original.get(child), circuit)) {
      if (original.get(address)?.type.startsWith('syntax.')) dependentSources.add(address);
    }
  }
  for (const node of byClause.keys()) {
    const path = new Set([node]);
    let parent = byClause.get(node);
    while (parent !== clause.id) {
      check(byClause.has(parent) && !path.has(parent), 'dependent_tree');
      path.add(parent);
      parent = byClause.get(parent);
    }
  }
  const subordinateSpans = input.filter(wire => wire.type === 'turn.lexical_span' && dependentSources.has(field(wire, 'source')));
  return { subordinateCount: dependents.length, subordinateSpans: subordinateSpans.length,
    tracedSubordinateSpans: subordinateSpans.filter(wire => slice.get(wire.id)).length };
}

const commandText = 'List the items that contain nickel.';
const command = [
  '@main syntax.clause form=imperative verb="List" complement=$items',
  '@items syntax.nominal head="items" dependent="the"',
  '@child syntax.clause form=declarative verb="contain" complement=$material',
  '@material syntax.nominal head="nickel"',
  '@link syntax.relation from=$main to=$child marker="that"',
];
const questionText = 'Did they stop when the bell rang?';
const question = [
  '@main syntax.clause form=interrogative auxiliary="Did" verb="stop" subject=$actor',
  '@actor syntax.nominal head="they"',
  '@child syntax.clause form=declarative verb="rang" subject=$bell',
  '@bell syntax.nominal head="bell" dependent="the"',
  '@link syntax.relation from=$main to=$child marker="when"',
];

export function controlled() {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  const cases = {};
  function checkCase(name, text, syntax, expected, verify) {
    const dialogue = runtime.createConversation('govern-gate:' + name);
    const { semantics } = dialogue.turn({ text, parse: { status: 'parsed', candidateCount: 1, sop: syntax.join('\n') } });
    const original = structuredClone(semantics.wires);
    const result = interpretGoverningSemanticGoals(semantics.wires);
    const { subordinateCount } = audit(original, result);
    assert.deepEqual(semantics.wires, original, name);
    assert.deepEqual(result.roots.map(root => [field(root, 'clause'), field(root, 'form')]), expected, name);
    verify?.(result, original);
    cases[name] = { canonicalRoots: interpretLegacySemanticGoals(semantics, { strategy: 'evidence-first' }).roots.length, governingRoots: result.roots.length, subordinateCount };
  }
  try {
    checkCase('matrix_command', commandText, command, [['main', 'imperative']], (result, original) => {
      assert.ok(result.goalCircuits[0].get('material'));
      assert.equal(result.goalCircuits[0].byType('sem.governing_dependent').length, 1);
      const protectedInput = new Circuit(original);
      const start = commandText.indexOf('that');
      protectedInput.addWire(protectedInput.makeWire('fixture.passage', 'turn.passage', {
        turn: 'turn.input', boundary: 'fixture', directive_end: start - 1,
        start, end: commandText.length, text: commandText.slice(start),
      }, { turn: 'ref', boundary: 'string', text: 'string' }));
      const protectedResult = interpretGoverningSemanticGoals(protectedInput.wires);
      audit(protectedInput.wires, protectedResult);
      assert.equal(protectedResult.roots.length, 0, 'typed_supplied_passage');
      cases.typed_supplied_passage = { governingRoots: 0, subordinateCount: 0 };

      const staleInput = new Circuit(structuredClone(original));
      const childVerb = staleInput.byType('turn.lexical_span').find(wire =>
        field(wire, 'source') === 'child' && field(wire, 'field') === 'verb');
      staleInput.rewriteWire(childVerb.id, { start: ['0'] }, { replace: false });
      const staleResult = interpretGoverningSemanticGoals(staleInput.wires);
      audit(staleInput.wires, staleResult);
      assert.equal(staleResult.roots.length, 0, 'stale_child_verb_span');
      cases.stale_child_verb_span = { governingRoots: 0, subordinateCount: 0 };
    });
    checkCase('matrix_question', questionText, question, [['main', 'interrogative']]);
    checkCase('matrix_command_with_nonfinite_dependent', 'Plan to train.', [
      '@main syntax.clause form=imperative verb="Plan"',
      '@child syntax.clause form=nonfinite verb="train"',
      '@link syntax.relation from=$main to=$child marker="to"',
    ], [['main', 'imperative']]);
    checkCase('embedded_interrogation_stays_dependent', 'Explain why metal rusts.', [
      '@main syntax.clause form=imperative verb="Explain"',
      '@child syntax.clause form=interrogative verb="rusts" subject=$material',
      '@material syntax.nominal head="metal"',
      '@link syntax.relation from=$main to=$child marker="why"',
    ], [['main', 'imperative']]);
    checkCase('syntax_wire_order_independent', commandText, command.toReversed(), [['main', 'imperative']]);
    checkCase('competing_independent_requests', 'List the items. Display the material.', [
      ...command.slice(0, 2),
      '@other syntax.clause form=imperative verb="Display" complement=$material',
      '@material syntax.nominal head="material" dependent="the"',
    ], []);
    checkCase('unlinked_dependent', commandText, command.slice(0, -1), []);
    checkCase('reversed_relation', commandText, [...command.slice(0, -1), '@link syntax.relation from=$child to=$main marker="that"'], []);
    checkCase('ambiguous_relation', commandText, [...command.slice(0, -1), command.at(-1) + ' attachment=ambiguous'], []);
    checkCase('quoted_opening', '“' + commandText + '”', command, []);
    checkCase('supplied_content', 'List the items:\n\n' + '```text\n' + 'That contain nickel.\n' + '```', command, []);
    checkCase('declarative_report', 'They say list the items.', [
      '@main syntax.clause form=declarative verb="say" subject=$speaker',
      '@speaker syntax.nominal head="They"',
      '@child syntax.clause form=imperative verb="list" complement=$items',
      command[1],
      '@link syntax.relation from=$main to=$child',
    ], []);
  } finally {
    runtime.close();
  }
  return cases;
}
