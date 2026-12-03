import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst as field, parseSop } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';
import { projectNativeRelationEvidence } from '../src/native-relation-evidence.mjs';

const entity = 'http://www.wikidata.org/entity/';
const predicate = 'http://www.wikidata.org/prop/direct/P';
const { makeWire } = new Circuit();
const browser = new URL('../../../knowledge/data/browser.sqlite', import.meta.url);

function edge(id, subject, property, object, source = 'wikidata5m') {
  return makeWire(source + '.' + id, 'kb.edge', {
    subject: entity + subject, predicate: predicate + property, object: entity + object,
    source, source_id: 'fixture:' + id,
  }, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' });
}

function reading(property, label, { inverted = false, relation = 'of', dependents = '', ownerDependents = '', extra = '' } = {}) {
  return parseSop(`
@context turn.context number=5
@current dialogue.current speaker=user position=9 context=$context prior_round=4
@q syntax.clause form=interrogative verb="is" subject=$${inverted ? 'wh' : 'property'} complement=$${inverted ? 'property' : 'wh'}
@wh syntax.nominal head="What"
@property syntax.nominal head="${property}" dependent="the" ${dependents}
@owner syntax.nominal head="${label}" ${ownerDependents}
@of syntax.relation from=$property to=$owner marker="${relation}"
${extra}`);
}

const memory = () => openKnowledgeStore({
  storage: 'memory',
  aliases: [
    [entity + 'Q142', 'France'],
    [entity + 'Q16', 'Canada'],
    [entity + 'Q17', 'Japan'],
    [entity + 'QFilm', 'The Example Film'],
    [entity + 'QBook', 'An Example Book'],
    [entity + 'QNoEdges', 'No edges'],
    [entity + 'Q1', 'Ambiguous country'], [entity + 'Q2', 'Ambiguous country'],
    ['http://outside.example/Q3', 'France'],
  ],
  edges: [
    edge('france-capital', 'Q142', 36, 'Q90'),
    edge('canada-capital', 'Q16', 36, 'Q1930'),
    edge('japanese-currency', 'Q17', 38, 'Q8146'),
    edge('director', 'QFilm', 57, 'QDirector'),
    edge('author', 'QBook', 50, 'QAuthor'),
    edge('language', 'Q142', 37, 'Q150'),
    edge('wrong-release', 'Q142', 36, 'Q999', 'distractor'),
    edge('wrong-predicate', 'Q142', 38, 'QWrong'),
    edge('wrong-subject', 'QElsewhere', 36, 'QOther'),
    edge('ambiguous-one', 'Q1', 36, 'QOther'),
  ],
});

test('declared property lexemes license exact subject, predicate and release joins across domains', () => {
  const knowledgeStore = memory();
  try {
    const fixtures = [
      ['capital', 'France', 36, 'Q142', 'france-capital'],
      ['currency', 'Japan', 38, 'Q17', 'japanese-currency'],
      ['director', 'The Example Film', 57, 'QFilm', 'director'],
      ['author', 'An Example Book', 50, 'QBook', 'author'],
      ['official language', 'France', 37, 'Q142', 'language'],
    ];
    for (const [index, [property, label, code, subject, id]] of fixtures.entries()) {
      const input = reading(property, label, { inverted: index % 2 === 1 });
      const result = projectNativeRelationEvidence(input, { knowledgeStore });
      const [scope] = result.relationScopes;
      const [request] = result.relationRequests;
      const [receipt] = result.relationReceipts;
      const [assessment] = result.relationAssessments;
      assert.equal(field(scope, 'owner'), 'owner');
      assert.equal(field(scope, 'relation'), 'of');
      assert.equal(field(request, 'origin'), 'explicit');
      assert.equal(field(request, 'nominal'), 'owner');
      assert.equal(field(receipt, 'subject'), entity + subject);
      assert.equal(field(receipt, 'status'), 'supported');
      assert.equal(field(assessment, 'status'), 'supported');
      assert.equal(result.relationEvidence.length, 1);
      const evidence = result.goalCircuits[0].get(field(result.relationEvidence[0], 'edge'));
      assert.equal(field(evidence, 'predicate'), predicate + code);
      assert.equal(evidence.id, 'wikidata5m.' + id);
      assert.equal(result.circuit.byType('chat.reply').length, 0);
      assert.equal(result.roots[0].id, interpretSemanticGoals(input).roots[0].id);
      assert.deepEqual(projectNativeRelationEvidence(result.circuit.wires, { knowledgeStore }).circuit.wires,
        result.circuit.wires);
    }
  } finally {
    knowledgeStore.close();
  }
});

test('missing and ambiguous labels stay open, with no edge retrieval for ambiguous labels', () => {
  const storage = memory();
  let calls = 0;
  const knowledgeStore = { ...storage, neighbors(...options) {
    calls++;
    return storage.neighbors(...options);
  } };
  try {
    for (const [label, status] of [['Never indexed', 'unmatched_label'], ['Ambiguous country', 'ambiguous_label'], ['No edges', 'no_edge']]) {
      const result = projectNativeRelationEvidence(reading('capital', label), { knowledgeStore });
      assert.equal(field(result.relationReceipts[0], 'status'), status);
      assert.equal(field(result.relationAssessments[0], 'status'), 'open');
      assert.deepEqual(result.relationEvidence, []);
    }
    assert.equal(calls, 1);
  } finally {
    knowledgeStore.close();
  }
});

test('native role controls prevent an unsupported request and leave ambiguous owners unbound', () => {
  const knowledgeStore = { graphAvailable: true, resolve() {
    assert.fail('unsupported shape requested knowledge');
  } };
  for (const input of [
    reading('unknown term', 'France'),
    reading('capital', 'France', { relation: 'for' }),
    reading('capital', 'France', { dependents: 'dependent="former"' }),
    reading('capital', 'France', { extra: '@other syntax.relation from=$wh to=$owner marker="about"' }),
    reading('capital', 'France', { extra: '@alternation syntax.relation from=$property to=$wh marker="of"' }),
  ]) assert.deepEqual(projectNativeRelationEvidence(input, { knowledgeStore }).relationScopes, []);

  for (const input of [reading('capital', 'which'), reading('capital', 'country', { ownerDependents: 'dependent="any"' })]) {
    const result = projectNativeRelationEvidence(input, { knowledgeStore });
    assert.equal(field(result.relationAssessments[0], 'status'), 'open');
    assert.deepEqual(result.relationRequests, []);
  }
  const input = reading('capital', 'France');
  assert.deepEqual(projectNativeRelationEvidence(input), interpretSemanticGoals(input));
});

test('replay and receipt joins cannot introduce edges from another subject, predicate or release', () => {
  for (const invalid of [
    edge('wrong-subject', 'Q17', 36, 'Q90'),
    edge('wrong-predicate', 'Q142', 38, 'Q90'),
    edge('wrong-release', 'Q142', 36, 'Q90', 'foreign'),
  ]) {
    const knowledgeStore = { graphAvailable: true, resolve: () => [entity + 'Q142'], neighbors: () => [invalid] };
    const result = projectNativeRelationEvidence(reading('capital', 'France'), { knowledgeStore });
    assert.equal(field(result.relationReceipts[0], 'status'), 'invalid_evidence');
    assert.equal(result.circuit.byType('kb.edge').length, 0);
    assert.equal(field(result.relationAssessments[0], 'status'), 'open');
  }
  const knowledgeStore = memory();
  try {
    const result = projectNativeRelationEvidence(reading('capital', 'France'), { knowledgeStore });
    const forged = structuredClone(result.circuit.wires);
    forged.find(wire => wire.type === 'kb.edge').attrs.object = ['"outside"'];
    assert.throws(() => projectNativeRelationEvidence(forged, { knowledgeStore }), /replay/);
  } finally {
    knowledgeStore.close();
  }
});

test('a property-owner reference admits only goal-owned history options and retains supported ties', () => {
  const knowledgeStore = memory();
  const input = reading('capital', 'it');
  const priorFrames = [{
    id: 'prior.4', position: 4, speaker: 'assistant',
    syntax: parseSop(`@q syntax.clause form=interrogative verb="compare" subject=$speaker complement=$owner complement=$other complement=$qualified
@speaker syntax.nominal head="you"
@owner syntax.nominal head="Canada"
@other syntax.nominal head="France"
@qualified syntax.nominal head="France" dependent="northern"
@unused syntax.nominal head="Japan"`),
  }];
  try {
    assert.deepEqual(interpretSemanticGoals(input, { priorFrames }).participantOptions, []);
    const result = projectNativeRelationEvidence(input, { knowledgeStore, priorFrames });
    const [site] = result.participantSites;
    assert.equal(field(site, 'slot'), 'property_owner');
    assert.equal(field(site, 'nominal'), 'owner');
    assert.equal(field(site, 'relation'), 'of');
    assert.deepEqual(result.relationRequests.map(wire => field(wire, 'label')).sort(), ['Canada', 'France']);
    assert.ok(result.relationRequests.every(wire => field(wire, 'origin') === 'history'));
    assert.ok(result.relationRequests.every(wire => field(result.circuit.get(field(wire, 'option')), 'site') === site.id));
    assert.deepEqual(result.relationReceipts.map(wire => field(wire, 'status')), ['supported', 'supported']);
    assert.equal(field(result.relationAssessments[0], 'status'), 'tied');
    assert.equal(result.goalCircuits[0].byType('sem.native_relation_evidence').length, 2);
    assert.deepEqual(projectNativeRelationEvidence(result.circuit.wires, { knowledgeStore, priorFrames }).circuit.wires,
      result.circuit.wires);
    const noHistory = projectNativeRelationEvidence(input, { knowledgeStore });
    assert.equal(field(noHistory.relationAssessments[0], 'status'), 'open');
    assert.deepEqual(noHistory.relationRequests, []);
  } finally {
    knowledgeStore.close();
  }
});

test('installed SQLite pack supports varied joins and preserves alias ambiguity', { skip: !existsSync(browser) }, () => {
  const knowledgeStore = openKnowledgeStore({ path: browser });
  try {
    for (const [property, label, code] of [
      ['capital', 'Portuguese Republic', 36], ['currency', 'Kingdom of Bhutan', 38],
      ['author', 'Pride and Prejudice', 50],
    ]) {
      const result = projectNativeRelationEvidence(reading(property, label), { knowledgeStore });
      assert.equal(field(result.relationAssessments[0], 'status'), 'supported');
      assert.ok(result.relationEvidence.length > 0);
      assert.ok(result.circuit.byType('kb.edge').every(wire => field(wire, 'predicate') === predicate + code));
    }
    const ambiguity = projectNativeRelationEvidence(reading('capital', 'France'), { knowledgeStore });
    assert.equal(field(ambiguity.relationReceipts[0], 'status'), 'ambiguous_label');
    assert.equal(field(ambiguity.relationAssessments[0], 'status'), 'open');
  } finally {
    knowledgeStore.close();
  }
});
