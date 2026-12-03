import test from 'node:test';
import assert from 'node:assert/strict';
import { attrFirst as field, attrValues, parseSop, readVal, writeVal } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { interpretSemanticGoals, projectNativeSemanticTurn, projectNativeRecordEvidence } from '../../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../src/index.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { executeNativeObservations } from '../../../execution/src/index.mjs';
import { admitNativeObservations } from '../../../execution/src/native-observations-contract.mjs';
import { realizeNativeObservations } from '../../../realization/src/index.mjs';

const compile = (topics, options = {}) => topics.map((head, i) =>
  `@q${i} syntax.clause form=interrogative verb="${options.verb ?? "is"}" subject=$${options.topicSubject ? "topic" : "select"}${i} complement=$${options.topicSubject ? "select" : "topic"}${i}
@select${i} syntax.nominal head="${options.question ?? 'What'}"
@topic${i} syntax.nominal head="${head}"`).join('\n');
const result = (topics, store, options = {}) => {
  const input = parseSop(compile(topics, options) + (options.extra ?? ''));
  return projectNativeRecordEvidence(interpretSemanticGoals(input, { priorFrames: options.priorFrames }).circuit, {
    knowledgeStore: store, ...(options.catalog && { catalog: options.catalog }),
  });
};
const record = (id, label, relation) => parseSop(
  `@${id} kb.record label="${label}" relation=${relation} value="A stored candidate record" source=fixture source_id="fixture:${id}"`,
)[0];
const store = { lookup(label, { relation }) {
  return relation === 'description' ? [record(label.toLowerCase(), label, relation)] : [];
} };
const preserved = (circuit, type) => circuit.byType(type).map(wire => wire.id);
const replace = (wires, id, key, tokens) => wires.map(wire => wire.id === id
  ? { ...wire, attrs: { ...wire.attrs, [key]: tokens } } : wire);

function beyond(a2) {
  const a3 = preserveSemanticGoals(a2.circuit);
  const a4 = refinePlanningGoals(a3.circuit);
  assert.deepEqual(a3.circuit.wires.slice(0, a2.circuit.wires.length), a2.circuit.wires);
  assert.deepEqual(a4.circuit.wires.slice(0, a3.circuit.wires.length), a3.circuit.wires);
  assert.equal(a4.steps.length, a3.obligations.filter(wire => attrValues(wire, 'record_evidence').length).length);
  const a5 = lowerNativeRefinement(a4.circuit);
  const a6 = executeNativeObservations(a5.circuit);
  assert.equal(a5.invocations.length, a4.steps.length);
  assert.equal(a6.results.flatMap(wire => attrValues(wire, 'evidence')).length, a2.evidence.length);
  admitNativeObservations(a6.circuit);
  assert.ok(a2.evidence.every(wire => field(wire, 'relevance') === 'unresolved'));
  assert.ok(a3.obligations.every(wire => field(wire, 'disposition') === 'open'));
  return a3;
}

test('a unique sourced result stays unresolved and reachable from its one obligation', () => {
  const a2 = result(['Saturn'], store);
  assert.deepEqual([a2.scopes.length, a2.requests.length, a2.receipts.length, a2.evidence.length], [1, 2, 2, 1]);
  const a3 = beyond(a2);
  const [obligation] = a3.obligations;
  assert.deepEqual(attrValues(obligation, 'record_scope'), preserved(a2.circuit, 'sem.native_record_scope'));
  assert.deepEqual(attrValues(obligation, 'record_request').sort(), preserved(a2.circuit, 'sem.native_record_request').sort());
  assert.deepEqual(attrValues(obligation, 'record_receipt').sort(), preserved(a2.circuit, 'sem.native_record_receipt').sort());
  assert.deepEqual(attrValues(obligation, 'record_evidence'), preserved(a2.circuit, 'sem.native_record_evidence'));
  assert.equal(field(a3.circuit.get(field(a2.evidence[0], 'record')), 'source_id'), 'fixture:saturn');
  assert.deepEqual(a2.receipts.map(wire => field(wire, 'status')).sort(), ['matches', 'no_match']);
  const [step] = refinePlanningGoals(a3.circuit).steps;
  assert.deepEqual(attrValues(step, 'evidence'), a2.evidence.map(wire => wire.id));
});

test('sibling lookups retain separate provenance, and equal queries share only their actual record', () => {
  for (const topics of [['Saturn', 'Venus'], ['Saturn', 'Saturn']]) {
    const a2 = result(topics, store);
    const a3 = beyond(a2);
    assert.equal(a3.obligations.length, 2);
    const [one, two] = a3.obligations;
    assert.notEqual(field(one, 'record_evidence'), field(two, 'record_evidence'));
    for (const obligation of a3.obligations) {
      const evidence = a3.circuit.get(field(obligation, 'record_evidence'));
      const request = a3.circuit.get(field(evidence, 'request'));
      assert.equal(field(a3.circuit.get(field(request, 'scope')), 'goal'), field(obligation, 'goal'));
    }
    assert.equal(a2.records.length, new Set(topics).size);
    const mixedHandoff = replace(a3.circuit.wires, one.id, 'record_evidence', [writeVal(field(two, 'record_evidence'), 'ref')]);
    assert.throws(() => refinePlanningGoals(mixedHandoff), /outside its source/);
    const scope = a2.scopes[0];
    const mixedScope = replace(a2.circuit.wires, scope.id, 'goal', [writeVal(field(a2.scopes[1], 'goal'), 'ref')]);
    assert.throws(() => preserveSemanticGoals(mixedScope), /record scope/);
  }
});

test('unavailable, empty and over-budget evidence are retained receipt states', () => {
  for (const [status, source] of [['unavailable', undefined], ['no_match', { lookup: () => [] }],
    ['record_budget_exceeded', { lookup: (label, { relation }) => Array.from({ length: 5 }, (_, i) => record('record' + i, label, relation)) }]]) {
    const a2 = result(['Saturn'], source);
    assert.ok(a2.receipts.every(wire => field(wire, 'status') === status));
    const a3 = beyond(a2);
    assert.equal(attrValues(a3.obligations[0], 'record_receipt').length, 2);
    assert.equal(attrValues(a3.obligations[0], 'record_evidence').length, 0);
  }
});

test('wrong label, missing source identity, and crossed receipt fail admission', () => {
  const handoff = result(['Saturn'], store);
  const [wire] = handoff.records;
  for (const [key, value] of [['label', '"Venus"'], ['source_id', '" "']]) {
    assert.throws(() => preserveSemanticGoals(replace(handoff.circuit.wires, wire.id, key, [value])), /lookup provenance/);
  }
  const evidence = handoff.evidence[0];
  const receipt = handoff.receipts.find(wire => wire.id !== field(evidence, 'receipt'));
  assert.throws(() => preserveSemanticGoals(replace(handoff.circuit.wires, evidence.id, 'receipt', [writeVal(receipt.id, 'ref')])),
    /lookup receipt/);
  assert.throws(() => preserveSemanticGoals([...handoff.circuit.wires, record('extra', 'Saturn', 'description')]), /no scoped receipt/);
});

function rename(wires) {
  const map = new Map(wires.map((wire, i) => [wire.id, 'renamed.' + (i + 1)]));
  return wires.map(wire => ({ id: map.get(wire.id), type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).map(([key, tokens]) => [key, tokens.map(token => {
      const { kind, v } = readVal(token);
      return kind === 'ref' ? writeVal(map.get(v), 'ref') : token;
    })])) })).reverse();
}

test('an installed alternative policy survives address renaming and independent A4 admission', () => {
  const catalog = parseSop(`@frame sem.native_record_frame verb="is"
@policy sem.native_record_policy frame=$frame demand_kind=person question_head="who" relation=kind_definition`);
  const a2 = result(['Navigator'], { lookup: (name, { relation }) => [record('sense', name, relation)] }, { catalog, question: 'Who' });
  assert.equal(a2.evidence.length, 1);
  assert.equal(field(a2.requests[0], 'relation'), 'kind_definition');
  const a3 = preserveSemanticGoals(rename(a2.circuit.wires));
  assert.equal(attrValues(a3.obligations[0], 'record_evidence').length, 1);
  const reordered = rename(a3.circuit.wires);
  assert.deepEqual(refinePlanningGoals(reordered).circuit.wires.slice(0, reordered.length), reordered);
});

test('history must use the captured option and the earlier owned nominal', () => {
  const a2 = result(['they'], store, {
    topicSubject: true, question: 'Who', verb: 'are', extra: '\n@current dialogue.current speaker=user position=2',
    priorFrames: [{ id: 'prior', position: 1, speaker: 'user',
      syntax: parseSop('@c syntax.clause form=imperative verb="describe" complement=$m\n@m syntax.nominal head="Saturn"') }],
  });
  assert.equal(a2.scopes.length, 1);
  assert.ok(a2.requests.every(wire => field(wire, 'origin') === 'history'));
  beyond(a2);
  assert.throws(() => preserveSemanticGoals(replace(a2.circuit.wires, a2.requests[0].id, 'nominal', ['$topic0'])), /earlier option/);
});

test('different source senses remain alternative observations on the same goal', () => {
  const a2 = result(['Bank'], { lookup: (name, { relation }) => relation === 'kind_definition'
    ? [record('sense.one', name, relation), record('sense.two', name, relation)] : [] });
  assert.equal(a2.evidence.length, 2);
  const a3 = beyond(a2);
  assert.equal(attrValues(a3.obligations[0], 'record_evidence').length, 2);
  const matchingReceipt = a2.receipts.find(wire => field(wire, 'status') === 'matches');
  const forged = replace(a2.circuit.wires, matchingReceipt.id, 'status', ['no_match']);
  assert.throws(() => preserveSemanticGoals(forged), /receipt status/);
});

test('the composed turn carries event preferences and record evidence to different obligations', () => {
  const knowledgeStore = openKnowledgeStore({ storage: 'memory', records: [record('stored', 'Saturn', 'description')] });
  try {
    const native = parseSop(compile(['Saturn']) + `
@current dialogue.current speaker=user position=1
@command syntax.clause form=imperative verb="write" complement=$speaker complement=$artifact
@speaker syntax.nominal head="me"
@artifact syntax.nominal head="letter"`);
    const a2 = projectNativeSemanticTurn(native, { knowledgeStore });
    assert.equal(a2.eventFrames.length, 1);
    assert.equal(a2.rolePreferences.length, 1);
    assert.equal(a2.recordEvidence.length, 1);
    const a3 = beyond({ ...a2, evidence: a2.recordEvidence });
    const question = a3.obligations.find(wire => field(wire, 'clause') === 'q0');
    const command = a3.obligations.find(wire => field(wire, 'clause') === 'command');
    assert.deepEqual(attrValues(question, 'record_evidence'), a2.recordEvidence.map(wire => wire.id));
    assert.deepEqual(attrValues(question, 'event_role_preference'), []);
    assert.deepEqual(attrValues(command, 'event_role_preference'), a2.rolePreferences.map(wire => wire.id));
    assert.deepEqual(attrValues(command, 'record_evidence'), []);
  } finally {
    knowledgeStore.close();
  }
});

test('A4, A5, and A6 preserve both labels, relations, and sources with goal-local proof custody', () => {
  const input = result(['Mica Crossing', 'Lúcio Vale'], { lookup(label, { relation }) {
    const candidates = label.toLowerCase() === 'mica crossing' ? ['north.archive', 'south.catalog'] : ['oral.history'];
    return candidates.map(source => parseSop(
      `@${source}.${relation} kb.record label=${JSON.stringify(label)} relation=${relation} value=${JSON.stringify('  A "shared" gloss.  ')} source=${source} source_id="${source}#${relation}"`,
    )[0]);
  }});
  const a3 = preserveSemanticGoals(input.circuit);
  const a4 = refinePlanningGoals(rename(a3.circuit.wires));
  const a5 = lowerNativeRefinement(rename(a4.circuit.wires));
  const a6 = executeNativeObservations(rename(a5.circuit.wires));
  assert.equal(a4.steps.length, 2);
  assert.equal(a5.invocations.length, 2);
  assert.equal(a6.results.length, 6);
  assert.deepEqual(new Set(a6.results.map(wire => field(wire, 'relation'))), new Set(['description', 'kind_definition']));
  assert.deepEqual(new Set(a6.results.map(wire => field(wire, 'source'))), new Set(['north.archive', 'south.catalog', 'oral.history']));
  assert.equal(new Set(a6.results.map(wire => field(wire, 'value'))).size, 1);
  const admitted = admitNativeObservations(rename(a6.circuit.wires));
  assert.equal(admitted.results.length, 6);
  const [first, second] = a4.steps;
  const foreign = writeVal(field(second, 'evidence'), 'ref');
  assert.throws(() => lowerNativeRefinement(replace(a4.circuit.wires, first.id, 'evidence', [foreign])), /captured evidence/);
  const [firstCall, secondCall] = a5.invocations;
  assert.throws(() => executeNativeObservations(replace(a5.circuit.wires, firstCall.id, 'destination',
    [writeVal(field(secondCall, 'destination'), 'ref')])), /inventory|scope/);
  const [observation] = a6.results;
  const rival = a6.results.find(wire => field(wire, 'obligation') !== field(observation, 'obligation'));
  assert.throws(() => admitNativeObservations(replace(a6.circuit.wires, observation.id, 'evidence',
    [writeVal(field(rival, 'evidence'), 'ref')])), /captured provenance/);
});

test('a matched receipt alongside a budget overrun remains pending rather than losing alternative evidence', () => {
  const a2 = result(['Chalk Basin'], { lookup(label, { relation }) {
    return Array.from({ length: relation === 'description' ? 1 : 5 }, (_, n) => record(relation + n, label, relation));
  } });
  const a3 = preserveSemanticGoals(a2.circuit);
  const a4 = refinePlanningGoals(a3.circuit);
  assert.deepEqual(a2.receipts.map(wire => field(wire, 'status')).sort(), ['matches', 'record_budget_exceeded']);
  assert.equal(a4.status, 'pending');
  assert.equal(field(a4.refinements[0], 'reason'), 'record_lookup_open');
  assert.equal(a4.steps.length, 0);
  const a5 = lowerNativeRefinement(a4.circuit);
  const a6 = executeNativeObservations(a5.circuit);
  assert.equal(a6.status, 'pending');
  assert.deepEqual(a6.results, []);
});

test('a record directive reuses the observed-record operation without borrowing a sibling goal', () => {
  const syntax = parseSop(`
@booklet syntax.clause form=imperative verb="write" complement=$book
@book syntax.nominal head="booklet"
@explain syntax.clause form=imperative verb="explain" complement=$process
@process syntax.nominal head="Mica Crossing"
@define syntax.clause form=imperative verb="define" complement=$term
@term syntax.nominal head="Quartz Ribbon"`);
  const store = { lookup(label, { relation }) { return [record(relation, label, relation)]; } };
  const a2 = projectNativeSemanticTurn(syntax, { knowledgeStore: store });
  const a3 = preserveSemanticGoals(a2.circuit);
  assert.equal(a3.obligations.length, 3);
  for (const { clause, relation } of [{ clause: 'explain', relation: 'description' }, { clause: 'define', relation: 'kind_definition' }]) {
    const obligation = a3.obligations.find(wire => field(wire, 'clause') === clause);
    const directive = a3.circuit.get(field(obligation, 'record_directive'));
    const request = a3.circuit.get(field(obligation, 'record_request'));
    assert.equal(field(directive, 'goal'), field(obligation, 'goal'));
    assert.equal(field(request, 'relation'), relation);
  }
  const a4 = refinePlanningGoals(a3.circuit);
  const a5 = lowerNativeRefinement(a4.circuit);
  const a6 = executeNativeObservations(a5.circuit);
  assert.equal(a4.status, 'mixed');
  assert.equal(a6.status, 'mixed');
  assert.equal(a6.results.length, 2);
  assert.equal(field(a6.circuit.get(field(a4.steps[0], 'value_demand')), 'clause'),
    field(a6.circuit.get(field(a4.steps[0], 'obligation')), 'clause'));
  assert.ok(a6.results.every(wire => field(wire, 'relevance') === 'unresolved'));
  assert.equal(admitNativeObservations(rename(a6.circuit.wires)).results.length, 2);
  const a7 = realizeNativeObservations(a6.circuit);
  assert.equal(a7.sentences.length, 3);
  assert.match(a7.text, /One possible match for “Mica Crossing” is “A stored candidate record” from fixture\./u);
  assert.match(a7.text, /One possible match for “Quartz Ribbon” is “A stored candidate record” from fixture\./u);
  assert.match(a7.text, /I haven’t established how to carry out the “write” request\./u);
  const directives = a2.circuit.byType('sem.native_record_directive');
  const plusWrongOwner = replace(a2.circuit.wires, directives[0].id, 'owner', ['$book']);
  assert.throws(() => preserveSemanticGoals(plusWrongOwner), /record (scope|directive) lacks its own/);

  const uncaptured = projectNativeSemanticTurn(syntax, { knowledgeStore: { lookup() { return []; } } });
  const pendingA4 = refinePlanningGoals(preserveSemanticGoals(uncaptured.circuit).circuit);
  assert.equal(pendingA4.status, 'pending');
  assert.equal(lowerNativeRefinement(pendingA4.circuit).invocations.length, 0);
});

test('an unseen authored directive frame and port can reach the same bounded read', () => {
  const catalog = parseSop(`
@port sem.native_record_topic_port port=oblique marker="on" recipient_head="me"
@frame sem.native_record_directive_frame verb="brief"
@policy sem.native_record_directive_policy frame=$frame port=$port relation=description`);
  const syntax = parseSop(`
@action syntax.clause form=imperative verb="brief" complement=$recipient
@recipient syntax.nominal head="me"
@topic syntax.nominal head="Fall Creek"
@topic_link syntax.relation from=$action to=$topic marker="on"`);
  const knowledgeStore = { lookup(label, { relation }) { return [record('authored.result', label, relation)]; } };
  const interpret = catalog => projectNativeRecordEvidence(interpretSemanticGoals(syntax).circuit, { knowledgeStore, catalog });
  const a2 = interpret(catalog);
  const a3 = preserveSemanticGoals(a2.circuit);
  const a4 = refinePlanningGoals(rename(a3.circuit.wires));
  const a6 = executeNativeObservations(lowerNativeRefinement(a4.circuit).circuit);
  assert.deepEqual(a6.results.map(wire => field(wire, 'label')), ['Fall Creek']);
  assert.equal(field(a2.directives[0], 'relation'), 'topic_link');
  assert.equal(interpret([]).directives.length, 0);
  const ambiguous = replace(syntax, 'topic_link', 'attachment', ['ambiguous']);
  const rejected = projectNativeRecordEvidence(interpretSemanticGoals(ambiguous).circuit, { catalog, knowledgeStore: {
    lookup() { assert.fail('ambiguous topic cannot authorize capture'); },
  } });
  assert.equal(refinePlanningGoals(preserveSemanticGoals(rejected.circuit).circuit).steps.length, 0);
});
