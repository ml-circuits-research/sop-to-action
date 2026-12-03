import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { attrFirst as field, attrValues, readVal } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { interpretLegacySemanticGoals } from '../../src/interpret-legacy-goals.mjs';
import { interpretScopedSemanticGoals } from '../../src/scoped-goals.mjs';

export class GateError extends Error {}

function check(condition, code) {
  if (!condition) throw new GateError(code);
}

const references = wire => Object.values(wire.attrs).flatMap(tokens =>
  tokens.map(readVal).filter(value => value.kind === 'ref').map(value => value.v));
const interval = wire => [Number(field(wire, 'start')), Number(field(wire, 'end'))];

function independentlyClose(root, graph) {
  const seen = new Set();
  const visit = id => {
    if (seen.has(id)) return;
    const wire = graph.get(id);
    check(wire, 'dangling_goal_reference');
    seen.add(id);
    for (const target of references(wire)) visit(target);
  };
  visit(root.id);
  return seen;
}

export function audit(input, { status, circuit, roots, scopes, goalCircuits }) {
  const turn = input.find(wire => wire.type === 'turn.input');
  const source = field(turn, 'text');
  const original = new Map(input.map(wire => [wire.id, wire]));
  check(isDeepStrictEqual(circuit.wires.slice(0, input.length), input), 'original_evidence_changed');
  check(circuit.byType('turn.input').length === 1, 'synthetic_turn');
  const added = circuit.wires.slice(input.length);
  check(added.every(wire => /^sem\./u.test(wire.type)), 'unexpected_derived_type');
  check(isDeepStrictEqual(scopes, circuit.byType('sem.clause_scope')), 'scope_inventory');
  check(isDeepStrictEqual(roots, circuit.byType('sem.request_goal')), 'root_inventory');
  check(roots.length === goalCircuits.length, 'goal_slice_cardinality');
  check(new Set(added.map(wire => wire.id)).size === added.length && added.every(wire => !original.has(wire.id)), 'address_collision');

  if (status === 'unsupported') {
    check(added.length === 0 && !scopes.length && !roots.length, 'unsupported_projection');
    return;
  }
  check(scopes.length >= 2 && roots.length > 0 && roots.length <= scopes.length, 'multiple_original_scopes');
  const expectedStatus = roots.length === scopes.length ? 'complete' : 'partial';
  check(status === expectedStatus, 'status_disagrees_with_coverage');
  const scopeIDs = new Set(scopes.map(scope => scope.id));
  const clauseIDs = new Set(scopes.map(scope => field(scope, 'clause')));
  check(clauseIDs.size === scopes.length, 'repeated_clause');
  const ownedSyntax = new Set();
  const ownedSpans = new Set();
  let previous = 0;
  for (const scope of scopes) {
    const [start, end] = interval(scope);
    const text = field(scope, 'text');
    const clause = original.get(field(scope, 'clause'));
    check(field(scope, 'turn') === turn.id && clause?.type === 'syntax.clause', 'scope_owner');
    const current = original.get(field(scope, 'current'));
    check(current?.type === 'dialogue.current' && field(current, 'speaker') === 'user', 'scope_speaker');
    check(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= previous && end > start && end <= source.length, 'scope_range');
    check(/^\s*$/u.test(source.slice(previous, start)) && source.slice(start, end) === text, 'source_coverage');
    check(/[.!?]$/u.test(text), 'sentence_terminal');
    previous = end;
    const syntax = new Set(attrValues(scope, 'syntax'));
    check(syntax.has(clause.id), 'missing_scope_clause');
    for (const id of syntax) {
      const member = original.get(id);
      check(member?.type.startsWith('syntax.') && !ownedSyntax.has(id), 'overlapping_scope_syntax');
      check(references(member).every(ref => syntax.has(ref)), 'cross_scope_syntax_reference');
      ownedSyntax.add(id);
    }
    const spans = attrValues(scope, 'span');
    check(spans.length > 0 && new Set(spans).size === spans.length, 'scope_span_inventory');
    const opening = original.get(field(scope, 'opening'));
    check(spans.includes(opening?.id) && interval(opening)[0] === start, 'scope_opening');
    for (const id of spans) {
      const span = original.get(id);
      check(span?.type === 'turn.lexical_span' && field(span, 'turn') === turn.id && !ownedSpans.has(id), 'span_owner');
      ownedSpans.add(id);
      const [spanStart, spanEnd] = interval(span);
      check(Number.isSafeInteger(spanStart) && Number.isSafeInteger(spanEnd) && spanStart >= start && spanEnd <= end && spanStart < spanEnd, 'span_range');
      check(source.slice(spanStart, spanEnd) === field(span, 'text'), 'source_span_text');
      const owner = original.get(field(span, 'source'));
      check(syntax.has(owner?.id), 'span_sibling_owner');
      const occurrence = Number(field(span, 'occurrence'));
      check(attrValues(owner, field(span, 'field'))[occurrence - 1] === field(span, 'text'), 'span_field_text');
    }
    check(spans.some(id => field(original.get(id), 'source') === clause.id && field(original.get(id), 'field') === 'verb'), 'missing_anchored_verb');
  }
  check(/^\s*$/u.test(source.slice(previous)), 'unaccounted_source_tail');
  check(input.filter(wire => wire.type === 'turn.lexical_span').every(wire => ownedSpans.has(wire.id)), 'unaccounted_lexical_span');

  const rooted = new Set();
  for (const [index, root] of roots.entries()) {
    const clause = field(root, 'clause');
    const scope = circuit.get(field(root, 'scope'));
    const candidate = circuit.get(field(root, 'candidate'));
    check(scopeIDs.has(scope?.id) && !rooted.has(scope.id), 'root_scope');
    rooted.add(scope.id);
    check(field(scope, 'clause') === clause && field(root, 'turn') === turn.id, 'root_original_scope');
    check(['sem.command_candidate', 'sem.question_candidate'].includes(candidate?.type)
      && field(candidate, 'turn') === turn.id && field(candidate, 'clause') === clause, 'root_candidate');
    const spans = attrValues(scope, 'span');
    check(spans.includes(field(candidate, 'verb_span')), 'candidate_verb_custody');
    const slice = goalCircuits[index];
    check(isDeepStrictEqual(new Set(slice.wires.map(wire => wire.id)), independentlyClose(root, circuit)), 'goal_slice_closure');
    for (const wire of slice.wires) {
      check(isDeepStrictEqual(circuit.get(wire.id), wire), 'slice_evidence_changed');
      check((!scopeIDs.has(wire.id) || wire.id === scope.id) && (!clauseIDs.has(wire.id) || wire.id === clause), 'sibling_scope_leak');
      check(wire.type !== 'sem.request_goal' || wire.id === root.id, 'sibling_root_leak');
      if (wire.type === 'turn.lexical_span') check(spans.includes(wire.id), 'sibling_span_leak');
    }
  }
}

const command = [
  '@cmd syntax.clause form=imperative verb="Inspect" complement=$gauge',
  '@gauge syntax.nominal head="gauge" dependent="the"',
  '@bench syntax.nominal head="bench" dependent="the"',
  '@near syntax.relation from=$cmd to=$bench marker="near"',
];
const question = [
  '@ask syntax.clause form=interrogative modifier="Where" auxiliary="did" verb="unseal" subject=$crew complement=$sample',
  '@crew syntax.nominal head="they"',
  '@sample syntax.nominal head="samples"',
  '@warehouse syntax.nominal head="work"',
  '@at syntax.relation from=$ask to=$warehouse marker="at"',
];
const fact = [
  '@fact syntax.clause form=declarative verb="flashes" subject=$indicator',
  '@indicator syntax.nominal head="indicator" dependent="The"',
];
const commandText = 'Inspect the gauge near the bench.';
const questionText = 'Where did they unseal samples at work?';
const factText = 'The indicator flashes.';

function names(result) {
  return result.roots.map(root => field(root, 'clause'));
}

export function controlled() {
  const runtime = createDialogueSemantics({ knowledgeStore: null });
  const records = {};
  function checkCase(name, text, syntax, status, clauses, verify) {
    const conversation = runtime.createConversation('scopes:controlled:' + name);
    const { semantics } = conversation.turn({ text, parse: { status: 'parsed', candidateCount: 1, sop: syntax.join('\n') } });
    const original = structuredClone(semantics.wires);
    const canonical = interpretLegacySemanticGoals(semantics, { strategy: 'evidence-first' });
    const result = interpretScopedSemanticGoals(semantics);
    audit(original, result);
    assert.deepEqual(semantics.wires, original, name);
    assert.equal(result.status, status, name);
    assert.deepEqual(names(result), clauses, name);
    verify?.(result);
    records[name] = { status, canonicalRoots: canonical.roots.length, scopedRoots: clauses.length };
  }
  const related = result => {
    const commandSlice = result.goalCircuits.find(slice => slice.get('cmd'));
    const questionSlice = result.goalCircuits.find(slice => slice.get('ask'));
    const commandRoot = commandSlice.byType('sem.request_goal')[0];
    const ports = attrValues(commandRoot, 'port').map(id => commandSlice.get(id));
    assert.ok(ports.some(port => field(port, 'nominal') === 'gauge' && field(port, 'role') === 'direct_complement'));
    assert.ok(ports.some(port => field(port, 'relation') === 'near' && field(port, 'nominal') === 'bench'));
    assert.equal(field(questionSlice.byType('sem.question_candidate')[0], 'target'), 'unknown_value');
    assert.deepEqual(questionSlice.byType('sem.question_relation').map(relation => field(relation, 'edge')), ['at']);
    assert.equal(commandSlice.get('at'), null);
    assert.equal(questionSlice.get('near'), null);
  };
  try {
    checkCase('command_then_question', commandText + ' ' + questionText, [...command, ...question], 'complete', ['cmd', 'ask'], related);
    // Swap the source order while leaving the parser wire order fixed.
    checkCase('question_then_command', questionText + ' ' + commandText, [...command, ...question], 'complete', ['ask', 'cmd'], related);
    checkCase('command_then_fact', commandText + ' ' + factText, [...command, ...fact], 'partial', ['cmd'], result => {
      const unresolved = result.scopes.find(scope => field(scope, 'clause') === 'fact');
      assert.equal(field(unresolved, 'text'), factText);
      assert.equal(result.goalCircuits[0].get(unresolved.id), null);
    });
    checkCase('quoted_sentence', commandText + ' “' + questionText + '”', [...command, ...question], 'unsupported', []);
    checkCase('reported_sentence', commandText + ' They asked where we unsealed samples.', [...command,
      '@report syntax.clause form=declarative verb="asked" subject=$reporter',
      '@reporter syntax.nominal head="They"',
      '@embedded syntax.clause form=interrogative modifier="where" verb="unsealed" subject=$group complement=$sample',
      '@group syntax.nominal head="we"',
      '@sample syntax.nominal head="samples"',
      '@embed syntax.relation from=$report to=$embedded marker="where"'], 'unsupported', []);
    checkCase('ambiguous_clause_owner', commandText + ' ' + questionText, [...command, ...question,
      command[0].replace('@cmd', '@competing')], 'unsupported', []);
    checkCase('distinct_occurrences_of_same_argument', 'Inspect the gauge. Calibrate the gauge.', [...command.slice(0, 2),
      '@second syntax.clause form=imperative verb="Calibrate" complement=$other',
      '@other syntax.nominal head="gauge" dependent="the"'], 'complete', ['cmd', 'second'], result => {
      for (const [index, id] of ['gauge', 'other'].entries()) {
        const slice = result.goalCircuits[index];
        const [port] = slice.byType('sem.command_port');
        assert.equal(field(port, 'nominal'), id);
        const span = slice.get(field(port, 'head_span'));
        assert.equal(field(span, 'text'), 'gauge');
        assert.equal(Number(field(span, 'start')), [12, 33][index]);
        assert.equal(slice.get(id === 'gauge' ? 'other' : 'gauge'), null);
      }
    });
    checkCase('shared_nominal_owner', commandText + ' Calibrate the gauge.', [...command,
      '@second syntax.clause form=imperative verb="Calibrate" complement=$gauge'], 'unsupported', []);
  } finally {
    runtime.close();
  }
  return records;
}
