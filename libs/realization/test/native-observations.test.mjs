import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { interpretSemanticGoals, projectNativeRecordEvidence, projectNativeRelationEvidence } from '../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../planning/src/index.mjs';
import { lowerNativeRefinement } from '../../lowering/src/index.mjs';
import { executeNativeObservations } from '../../execution/src/index.mjs';
import { realizeNativeObservations } from '../src/index.mjs';

const entity = 'http://www.wikidata.org/entity/';
const predicate = 'http://www.wikidata.org/prop/direct/P36';
const query = (owner = 'Country Alpha') => `
@lookup syntax.clause form=interrogative verb="is" subject=$property complement=$what
@property syntax.nominal head="capital"
@what syntax.nominal head="What"
@country syntax.nominal head="${owner}"
@of syntax.relation from=$property to=$country marker="of"`;
const lower = a2 => lowerNativeRefinement(refinePlanningGoals(preserveSemanticGoals(a2.circuit).circuit).circuit);
const plain = source => executeNativeObservations(lower(interpretSemanticGoals(parseSop(source))).circuit);

function store() {
  const { makeWire } = new Circuit();
  const edge = (id, subject, object) => makeWire(id, 'kb.edge', {
    subject: entity + subject, predicate, object: entity + object, source: 'wikidata5m', source_id: 'fixture:' + id,
  }, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' });
  return openKnowledgeStore({
    storage: 'memory',
    aliases: [[entity + 'A', 'Country Alpha'], [entity + 'A1', 'First City'], [entity + 'B', 'Country Beta']],
    edges: [edge('a.first', 'A', 'A1'), edge('a.second', 'A', 'A2'), edge('b.first', 'B', 'B1')],
  });
}

function lowerCaptured(source, options = {}) {
  const knowledgeStore = store();
  try {
    return lower(projectNativeRelationEvidence(parseSop(source), { ...options, knowledgeStore }));
  } finally {
    knowledgeStore.close();
  }
}

const observed = (source, options) => executeNativeObservations(lowerCaptured(source, options).circuit);
const amend = (wires, id, attrs) => wires.map(wire =>
  wire.id === id ? { ...wire, attrs: { ...wire.attrs, ...attrs } } : wire);

test('preserves multi-value and mixed scope with native, graph-label and fallback traces', t => {
  const a6 = observed(query() + '\n@action syntax.clause form=imperative verb="report"');
  const knowledgeStore = store();
  t.after(() => knowledgeStore.close());
  const calls = [];
  const result = realizeNativeObservations(a6.circuit, { knowledgeStore: {
    displayLabel(iri) {
      calls.push(iri);
      return knowledgeStore.displayLabel(iri);
    },
  } });
  assert.deepEqual(calls, ['A', 'A1', 'A2'].map(id => entity + id));
  assert.equal(result.status, 'mixed');
  assert.equal(result.text,
    'One recorded capital value for Country Alpha is First City.\n'
    + 'The captured graph contains a value for the capital of Country Alpha, but I don’t have a display name for that value.\n'
    + 'I haven’t established how to carry out the “report” request.');
  assert.deepEqual(result.circuit.wires.slice(0, a6.circuit.wires.length), a6.circuit.wires);
  const renderedValues = result.sentences.filter(wire => field(wire, 'section') === '1');
  assert.deepEqual(renderedValues.map(wire => field(wire, 'source')).sort(), a6.results.map(wire => wire.id).sort());
  for (const sentence of renderedValues) {
    const value = result.circuit.get(field(sentence, 'source'));
    assert.equal(field(sentence, 'obligation'), field(value, 'obligation'));
    const slots = attrValues(sentence, 'slot').map(id => result.circuit.get(id));
    const graphObject = slots.find(wire => field(wire, 'name') === 'object');
    const objectLabel = attrValues(sentence, 'label').map(id => result.circuit.get(id))
      .find(wire => field(wire, 'iri') === field(value, 'object'));
    assert.equal(field(objectLabel, 'iri'), field(value, 'object'));
    assert.equal(field(objectLabel, 'provider'), 'knowledge_store_display_label');
    assert.equal(field(objectLabel, 'status'), field(value, 'object') === entity + 'A1' ? 'found' : 'missing');
    if (field(objectLabel, 'status') === 'found') {
      assert.equal(field(graphObject, 'witness'), value.id);
    } else assert.equal(graphObject, undefined);
    const relation = slots.find(wire => field(wire, 'name') === 'relation');
    assert.equal(result.circuit.get(field(relation, 'witness')).type, 'relation.lexeme');
  }
  const pending = result.sentences[2];
  assert.notEqual(field(pending, 'obligation'), field(renderedValues[0], 'obligation'));
  assert.ok(attrValues(pending, 'blocker').every(id => field(result.circuit.get(id), 'obligation') === field(pending, 'obligation')));
});

test('renders each record as an attributed candidate with exact underlying source evidence', t => {
  const syntax = parseSop(`
@lookup syntax.clause form=interrogative verb="is" subject=$what complement=$topic
@what syntax.nominal head="What"
@topic syntax.nominal head="mote"
@action syntax.clause form=imperative verb="report"`);
  const rows = parseSop(`
@sense.first kb.record label="mote" relation=kind_definition value="A speck of dust." source=wordnet31 source_id="fixture#one"
@sense.second kb.record label="mote" relation=kind_definition value="A tiny blemish." source=wordnet31 source_id="fixture#two"
@sense.third kb.record label="mote" relation=kind_definition value="A speck of dust." source=wordnet31 source_id="fixture#duplicate"
@description kb.record label="Mote" relation=description value="The name of a fictional vessel with {record_label} on its hull." source=transfer_release source_id="fixture#three"`);
  const knowledgeStore = openKnowledgeStore({ storage: 'memory', records: rows });
  t.after(() => knowledgeStore.close());
  const render = store => {
    const semantic = projectNativeRecordEvidence(interpretSemanticGoals(syntax).circuit, { knowledgeStore: store });
    const a6 = executeNativeObservations(lower(semantic).circuit);
    return realizeNativeObservations(a6.circuit, {
      composeRepeated: true,
      knowledgeStore: { displayLabel() { assert.fail('record values are not graph terms'); } },
    });
  };
  const result = render(knowledgeStore);
  assert.equal(result.status, 'mixed');
  assert.deepEqual(result.labels, []);
  assert.deepEqual(result.groups, []);
  assert.deepEqual(result.text.split('\n'), [
    'One possible match for “Mote” is “The name of a fictional vessel with {record_label} on its hull.” from transfer_release.',
    'One possible match for “mote” is “A speck of dust.” from WordNet 3.1.',
    'One possible match for “mote” is “A speck of dust.” from WordNet 3.1.',
    'One possible match for “mote” is “A tiny blemish.” from WordNet 3.1.',
    'I haven’t established how to carry out the “report” request.',
  ]);
  const observed = result.sentences.slice(0, 4).map(sentence => {
    const source = result.circuit.get(field(sentence, 'source'));
    const record = result.circuit.get(field(source, 'record'));
    assert.equal(source.type, 'exec.observed_record_value');
    assert.equal(field(source, 'relevance'), 'unresolved');
    assert.equal(field(sentence, 'obligation'), field(source, 'obligation'));
    assert.equal(field(source, 'source_id'), field(record, 'source_id'));
    for (const id of attrValues(sentence, 'slot')) {
      assert.ok(attrValues(result.circuit.get(id), 'witness').includes(record.id));
    }
    return record.id;
  });
  assert.deepEqual(observed.sort(), rows.map(wire => wire.id).sort());
  assert.notEqual(field(result.sentences[0], 'obligation'), field(result.sentences[4], 'obligation'));

  const changed = render({ lookup(label, options) {
    return knowledgeStore.lookup(label, options).filter(wire => wire.id !== 'sense.first');
  } });
  assert.equal(changed.sentences.length, 4);
  assert.ok(changed.sentences.every(sentence => field(changed.circuit.get(field(sentence, 'source')), 'record') !== 'sense.first'));
});

test('a unique-term label budget is independent of edge count and missing labels remain exact terms', () => {
  const a6 = observed(query());
  const calls = [];
  const result = realizeNativeObservations(a6.circuit, {
    labelBudget: 1,
    knowledgeStore: { displayLabel(iri) { calls.push(iri); return iri === entity + 'A' ? 'Country Alpha' : undefined; } },
  });
  assert.deepEqual(calls, [entity + 'A']);
  assert.equal(result.labels.filter(wire => field(wire, 'status') === 'budget_exceeded').length, 2);
  assert.ok(!result.text.includes(entity) && result.text.includes('display name'));
  assert.deepEqual(result.labels.map(wire => field(wire, 'iri')).slice(1), [entity + 'A1', entity + 'A2']);
  const unavailable = realizeNativeObservations(a6.circuit);
  assert.ok(unavailable.labels.every(wire => field(wire, 'status') === 'unavailable'));
  assert.ok(unavailable.text.includes('of Country Alpha') && !unavailable.text.includes(entity));
  for (const sentence of unavailable.sentences) {
    const subject = attrValues(sentence, 'slot').map(id => unavailable.circuit.get(id))
      .find(wire => field(wire, 'name') === 'subject');
    const request = unavailable.circuit.get(field(subject, 'witness'));
    assert.equal(request.type, 'sem.native_relation_request');
    assert.equal(field(request, 'origin'), 'explicit');
  }
  assert.throws(() => realizeNativeObservations(a6.circuit, { labelBudget: 65 }), /invalid display-label budget/u);
});

test('pending reasons and absent inputs select different authored explanations', () => {
  const previous = label => parseSop(`@mention syntax.clause form=declarative verb="appeared" subject=$country
@country syntax.nominal head="${label}"`);
  const tied = observed(query('it') + '\n@current dialogue.current speaker=user position=3', {
    priorFrames: [
      { id: 'first', position: 1, speaker: 'assistant', syntax: previous('Country Alpha') },
      { id: 'second', position: 2, speaker: 'user', syntax: previous('Country Beta') },
    ],
  });
  const cases = [
    [tied, 'More than one subject', 'more than one possible subject'],
    [observed(query('Unknown place')), 'Open evidence', 'enough verified evidence'],
    [plain('@draft syntax.clause form=imperative'), 'Missing predicate', 'action unspecified'],
    [plain(''), 'Missing syntax', 'no structured reading'],
    [plain('@statement syntax.clause form=declarative verb="occurred"'), 'Unlicensed goal', 'supported request'],
  ];
  for (const [input, label, expected] of cases) {
    const result = realizeNativeObservations(input.circuit);
    assert.equal(result.status, input.status, label);
    assert.ok(result.text.includes(expected), label);
    assert.equal(result.sentences.length, 1);
    assert.equal(result.labels.length, 0);
  }
  const tiedReply = realizeNativeObservations(tied.circuit);
  const blocker = tiedReply.circuit.get(field(tiedReply.sentences[0], 'blocker'));
  assert.equal(field(blocker, 'reason'), 'relation_owner_tied');
  assert.ok(attrValues(blocker, 'evidence').length > 1);
});

test('a pending question renders its own matrix demand and preserves the exact source and owner', () => {
  const a6 = plain(`
@when syntax.clause form=interrogative verb="move" modifier="when"
@where syntax.clause form=interrogative verb="arrive" complement=$place
@place syntax.nominal head="where"
@open syntax.clause form=interrogative verb="remain" subject=$item
@item syntax.nominal head="cargo"`);
  const result = realizeNativeObservations(a6.circuit);
  assert.equal(result.status, 'pending');
  assert.equal(a6.results.length, 0);
  assert.equal(result.sentences.length, 3);
  assert.equal(result.slots.length, 2);
  const renderedOwners = new Map();
  for (const sentence of result.sentences) {
    const obligation = result.circuit.get(field(sentence, 'obligation'));
    const clause = field(obligation, 'clause');
    const slot = result.circuit.get(field(sentence, 'slot'));
    const disposition = result.circuit.get(field(sentence, 'source'));
    assert.equal(field(disposition, 'status'), 'pending');
    assert.equal(field(disposition, 'obligation'), obligation.id);
    if (clause === 'open') {
      assert.equal(slot, null);
      assert.equal(field(sentence, 'template'), 'native_cnl.question');
      continue;
    }
    const demand = result.circuit.get(field(slot, 'demand'));
    const owner = result.circuit.get(field(slot, 'owner'));
    const preparation = result.circuit.get(field(slot, 'preparation'));
    assert.equal(field(slot, 'source'), disposition.id);
    assert.equal(field(demand, 'goal'), field(obligation, 'goal'));
    assert.equal(field(demand, 'clause'), clause);
    assert.equal(field(demand, 'scope'), 'matrix');
    assert.equal(field(slot, 'scope'), 'matrix');
    assert.equal(field(demand, 'owner'), owner.id);
    assert.equal(field(preparation, 'obligation'), obligation.id);
    assert.equal(field(preparation, 'demand'), demand.id);
    assert.equal(field(preparation, 'owner'), owner.id);
    assert.ok(attrValues(slot, 'witness').includes(owner.id));
    assert.ok(attrValues(slot, 'witness').includes(demand.id));
    assert.ok(attrValues(slot, 'witness').some(id => result.circuit.get(id).type === 'cnl.native_demand_label'));
    renderedOwners.set(clause, owner.id);
  }
  assert.deepEqual(renderedOwners, new Map([['where', 'place'], ['when', 'when']]));

  const supplied = realizeNativeObservations(a6.circuit, {
    demandCatalog: '@alternate cnl.native_demand_label kind=time label="the requested scheduling point"',
  });
  assert.equal(supplied.slots.length, 1);
  assert.equal(field(supplied.slots[0], 'value'), 'the requested scheduling point');
  assert.ok(supplied.text.includes('the requested scheduling point'));
  assert.ok(attrValues(supplied.slots[0], 'witness').includes('alternate'));
  assert.deepEqual(realizeNativeObservations(a6.circuit, { demandCatalog: '' }).slots, []);

  const placeDemand = a6.circuit.byType('sem.information_demand').find(wire => field(wire, 'clause') === 'where');
  const crossed = amend(a6.circuit.wires, placeDemand.id, { owner: ['$item'] });
  assert.throws(() => realizeNativeObservations(crossed), /original demand or scope/u);
  const preparation = a6.circuit.byType('plan.native_information_preparation').find(wire => field(wire, 'demand') === placeDemand.id);
  const crossedReply = realizeNativeObservations(amend(crossed, preparation.id, { owner: ['$item'] }));
  assert.deepEqual(crossedReply.slots.map(wire => field(wire, 'owner')), ['when']);
});

test('competing matrix demands and nested demands alone do not supply an A7 slot', () => {
  const ambiguous = plain(`
@q syntax.clause form=interrogative verb="move" subject=$what complement=$where
@what syntax.nominal head="what"
@where syntax.nominal head="where"`);
  assert.equal(ambiguous.circuit.byType('sem.information_demand').length, 2);
  const oneVisibleLabel = '@time_or_place cnl.native_demand_label kind=place label="the proposed location"';
  const ambiguousReply = realizeNativeObservations(ambiguous.circuit, { demandCatalog: oneVisibleLabel });
  assert.deepEqual(ambiguousReply.slots, []);
  assert.equal(field(ambiguousReply.sentences[0], 'template'), 'native_cnl.question');

  const nested = plain(`
@outer syntax.clause form=interrogative verb="know" complement=$recipient
@recipient syntax.nominal head="you"
@inner syntax.clause form=interrogative verb="move" modifier="when"
@attachment syntax.relation from=$outer to=$inner`);
  assert.deepEqual(nested.circuit.byType('sem.information_demand').map(wire => field(wire, 'scope')), ['nested']);
  const nestedReply = realizeNativeObservations(nested.circuit);
  assert.deepEqual(nestedReply.slots, []);
  assert.equal(field(nestedReply.sentences[0], 'template'), 'native_cnl.dependent');
});

test('renamed and reordered A6 input yields the same CNL without replay or mutation', () => {
  const a6 = observed(query() + '\n@action syntax.clause form=imperative verb="report"');
  const expected = realizeNativeObservations(a6.circuit);
  const names = new Map(a6.circuit.wires.filter(wire => wire.type.startsWith('exec.'))
    .map((wire, index) => [wire.id, index === 0 ? 'native_cnl.observation' : 'a6.caller.' + index]));
  const renamed = a6.circuit.wires.map(wire => ({
    id: names.get(wire.id) ?? wire.id, type: wire.type,
    attrs: Object.fromEntries(Object.entries(wire.attrs).reverse().map(([slot, tokens]) => [slot, tokens.map(token =>
      token.startsWith('$') && names.has(token.slice(1)) ? '$' + names.get(token.slice(1)) : token).reverse()])),
  })).reverse();
  const frozen = structuredClone(renamed);
  const result = realizeNativeObservations(renamed);
  assert.equal(result.text, expected.text);
  assert.deepEqual(result.circuit.wires.slice(0, renamed.length), renamed);
  assert.deepEqual(renamed, frozen);
});

test('rejects changed result values, evidence and destinations before display lookup', () => {
  const a6 = observed(query());
  const [first, second] = a6.results;
  const provider = { knowledgeStore: { displayLabel() { assert.fail('lookup on a rejected input'); } } };
  assert.throws(() => realizeNativeObservations(amend(a6.circuit.wires, first.id, { object: second.attrs.object }), provider),
    /observation changes its captured provenance/u);
  assert.throws(() => realizeNativeObservations(amend(a6.circuit.wires, first.id, { evidence: second.attrs.evidence }), provider),
    /observation changes its captured provenance/u);

  const mixed = observed(query() + query('Country Beta').replaceAll('@lookup', '@other').replaceAll('@what', '@other.what')
    .replaceAll('@property', '@other.property').replaceAll('@country', '@other.country').replaceAll('@of', '@other.of')
    .replaceAll('$lookup', '$other').replaceAll('$what', '$other.what').replaceAll('$property', '$other.property')
    .replaceAll('$country', '$other.country'));
  const one = mixed.results.find(wire => field(wire, 'subject') === entity + 'A');
  const another = mixed.results.find(wire => field(wire, 'subject') === entity + 'B');
  assert.throws(() => realizeNativeObservations(amend(mixed.circuit.wires, one.id, { destination: another.attrs.destination }), provider),
    /observation changes its captured provenance or destination/u);
});

test('unlabelled remembered subjects and values are stated honestly, with every edge still traced', () => {
  const previous = parseSop(`@mention syntax.clause form=declarative verb="appeared" subject=$country
@country syntax.nominal head="Country Alpha"`);
  const a6 = observed(query('it') + '\n@current dialogue.current speaker=user position=2', {
    priorFrames: [{ id: 'first', position: 1, speaker: 'assistant', syntax: previous }],
  });
  const result = realizeNativeObservations(a6.circuit, {
    knowledgeStore: { displayLabel: iri => iri === entity + 'A1' ? 'First City' : undefined },
  });
  assert.equal(result.sentences.length, 2);
  assert.ok(result.text.includes('First City under capital for a subject I can’t name.'));
  assert.ok(result.text.includes('I don’t have names for the subject or that value.'));
  assert.ok(!result.text.includes(entity) && !result.text.includes('Country Alpha'));
  assert.deepEqual(result.sentences.map(wire => field(wire, 'source')).sort(), a6.results.map(wire => wire.id).sort());
  for (const sentence of result.sentences) assert.equal(attrValues(sentence, 'label').length, 2);
});

test('opt-in repetition keeps mixed goals and every member trace', () => {
  const a6 = observed(query() + '\n@one syntax.clause form=imperative verb="report"\n@two syntax.clause form=imperative verb="report"');
  const original = structuredClone(a6.circuit.wires);
  const result = realizeNativeObservations(original, { composeRepeated: true });
  assert.equal(result.status, 'mixed');
  assert.equal(result.groups.length, 2);
  const sentences = result.groups.map(group => attrValues(group, 'member').map(id => result.circuit.get(id)));
  assert.ok(sentences.every(group => group.length === 2));
  const sources = sentences.flat().map(sentence => field(sentence, 'source'));
  assert.equal(new Set(sources).size, 4);
  assert.match(result.text, /2 records for the capital of Country Alpha/u);
  assert.match(result.text, /2 “report” requests/u);
  assert.deepEqual(original, a6.circuit.wires);
  assert.deepEqual(result.circuit.wires.slice(0, original.length), original);
  assert.deepEqual(result.sentences, realizeNativeObservations(original).sentences);
});

test('repeated observation wording cannot group separate obligations', () => {
  const second = query().replace(/\$(lookup|property|what|country|of)\b|@(lookup|property|what|country|of)\b/gu,
    value => value + '_second');
  const a6 = observed(query() + '\n' + second);
  const result = realizeNativeObservations(a6.circuit, { composeRepeated: true });
  assert.equal(result.groups.length, 2);
  for (const group of result.groups) {
    assert.equal(attrValues(group, 'member').length, 2);
    const members = attrValues(group, 'member').map(id => result.circuit.get(id));
    assert.equal(new Set(members.map(wire => field(wire, 'obligation'))).size, 1);
  }
});

test('repetition excludes nonmatching blockers and preserves a tied owner trace', () => {
  const previous = label => parseSop(`@mention syntax.clause form=declarative verb="appeared" subject=$country
@country syntax.nominal head="${label}"`);
  const a6 = observed(query('it') + '\n@current dialogue.current speaker=user position=3\n@action syntax.clause form=imperative verb="report"', {
    priorFrames: [
      { id: 'first', position: 1, speaker: 'assistant', syntax: previous('Country Alpha') },
      { id: 'second', position: 2, speaker: 'user', syntax: previous('Country Beta') },
    ],
  });
  const grouped = realizeNativeObservations(a6.circuit, { composeRepeated: true });
  assert.deepEqual(grouped.groups, []);
  assert.equal(grouped.text, realizeNativeObservations(a6.circuit).text);
  const blockers = grouped.sentences.flatMap(sentence => attrValues(sentence, 'blocker'))
    .map(id => grouped.circuit.get(id));
  const tie = blockers.find(wire => field(wire, 'reason') === 'relation_owner_tied');
  assert.ok(attrValues(tie, 'evidence').length > 1);
  assert.match(grouped.text, /more than one possible subject/u);
});
