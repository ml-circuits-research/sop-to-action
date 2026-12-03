import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { preserveSemanticGoals } from '../../../planning/src/goal-preservation.mjs';
import { projectNativeSemanticTurn } from '../../src/native-session.mjs';

const entity = 'http://www.wikidata.org/entity/';
const predicate = 'http://www.wikidata.org/prop/direct/P';
const source = 'wikidata5m';
const { makeWire } = new Circuit();
const fixtures = [
  { name: 'indexed property', property: 'occupation', target: 106, context: [20, 27], peer: [20, 27],
    propertyCatalog: 'wikidata5m', hidden: true, expect: true },
  { name: 'government', property: 'capital', target: 36, context: [47, 150], peer: [47, 150], hidden: true, expect: true },
  { name: 'currency', property: 'currency', target: 38, context: [297, 298], peer: [297, 298], hidden: true, expect: true },
  { name: 'film', property: 'director', target: 57, context: [58, 161], peer: [58, 161], hidden: true, expect: true },
  { name: 'literature', property: 'author', target: 50, context: [110, 123], peer: [110, 123], hidden: true, expect: true },
  { name: 'language', property: 'official language', target: 37, context: [30, 35], peer: [30, 35], hidden: false, expect: true },
  { name: 'unrelated profiles', property: 'capital', target: 36, context: [407], peer: [530], hidden: true, expect: false },
  { name: 'no profile', property: 'capital', target: 36, context: [], peer: [47], hidden: true, expect: false },
  { name: 'removed peer evidence', property: 'capital', target: 36, context: [47], peer: [47], removePeerTarget: true, hidden: true, expect: false },
  { name: 'other source only', property: 'capital', target: 36, context: [47], peer: [47], peerSource: 'foreign', hidden: true, expect: false },
  { name: 'exact evidence retained', property: 'capital', target: 36, context: [47], peer: [47], visible: true, expect: false },
  { name: 'unresolved alias', property: 'capital', target: 36, context: [47], peer: [47], ambiguous: true, expect: false },
  { name: 'unlicensed syntax', property: 'capital', target: 36, context: [47], peer: [47], marker: 'about', expect: false },
  { name: 'profile overflow', property: 'capital', target: 36, context: Array.from({ length: 33 }, (_, index) => 200 + index),
    peer: [200], hidden: true, expect: false },
];

function fixture(item) {
  const subject = entity + 'QSubject';
  const peer = entity + 'QPeer';
  const label = 'Example subject';
  function edge(subject, property, release = source) {
    const id = subject.split('/').pop() + '.' + property;
    return makeWire(id, 'kb.edge', {
      subject, predicate: predicate + property, object: entity + 'Q' + property,
      source: release, source_id: 'urn:fixture:' + id,
    }, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' });
  }
  const edges = [
    ...item.context.map(code => edge(subject, code)),
    ...item.peer.map(code => edge(peer, code, item.peerSource)),
    ...(!item.removePeerTarget ? [edge(peer, item.target, item.peerSource)] : []),
    ...(item.hidden || item.visible ? [edge(subject, item.target)] : []),
  ];
  const aliases = [[subject, label], ...(item.ambiguous ? [[entity + 'QOtherSubject', label]] : [])];
  const truth = openKnowledgeStore({ storage: 'memory', aliases, edges });
  const observed = openKnowledgeStore({ storage: 'memory', aliases,
    edges: edges.filter(wire => !(item.hidden && field(wire, 'subject') === subject && field(wire, 'predicate') === predicate + item.target)) });
  const input = parseSop(`
@current dialogue.current speaker=user position=1
@q syntax.clause form=interrogative verb="is" subject=$wh complement=$property
@wh syntax.nominal head="What"
@property syntax.nominal head="${item.property}" dependent="the"
@owner syntax.nominal head="${label}"
@relation syntax.relation from=$property to=$owner marker="${item.marker ?? 'of'}"`);
  let profileReads = 0;
  const knowledgeStore = { ...observed, neighbors(iri, options) {
    if (options.predicate === undefined) profileReads++;
    return observed.neighbors(iri, options);
  } };
  const options = { knowledgeStore, propertyCatalog: item.propertyCatalog, relationalHintPeers: [peer] };
  try {
    const defaults = projectNativeSemanticTurn(input, { knowledgeStore, propertyCatalog: item.propertyCatalog });
    assert.equal(defaults.relationHints, undefined);
    const strict = projectNativeSemanticTurn(input, { ...options, relationalHintMode: 'mode.strict' });
    assert.equal(profileReads, 0);
    const explore = projectNativeSemanticTurn(input, { ...options, relationalHintMode: 'mode.exploratory' });
    const reads = profileReads;
    const replay = projectNativeSemanticTurn(input, { ...options, relationalHintMode: 'mode.exploratory' });
    assert.deepEqual(explore.relationHints.circuit.wires, replay.relationHints.circuit.wires);
    assert.equal(strict.relationHints.hints.length, 0);
    assert.equal(field(strict.relationHints.policy, 'mode'), strict.relationHints.mode.id);
    const hints = explore.relationHints.hints;
    assert.equal(hints.length, Number(item.expect));
    assert.deepEqual(defaults.circuit.wires, strict.circuit.wires);
    assert.deepEqual(strict.circuit.wires, explore.circuit.wires);
    assert.deepEqual(strict.goalCircuits.map(circuit => circuit.wires), explore.goalCircuits.map(circuit => circuit.wires));
    const planStrict = preserveSemanticGoals(strict.circuit);
    const planExplore = preserveSemanticGoals(explore.circuit);
    assert.deepEqual(planStrict.circuit.wires, planExplore.circuit.wires);
    for (const hint of hints) {
      const receipt = explore.circuit.get(field(hint, 'receipt'));
      assert.equal(field(receipt, 'status'), 'no_edge');
      assert.equal(field(hint, 'subject'), field(receipt, 'subject'));
      assert.equal(field(hint, 'goal'), defaults.roots[0].id);
      assert.equal(field(hint, 'predicate'), predicate + item.target);
      assert.equal(field(hint, 'source'), source);
      assert.equal(field(hint, 'peer'), peer);
      assert.equal(field(hint, 'object'), undefined);
      assert.equal(field(hint, 'status'), undefined);
      assert.equal(explore.circuit.get(hint.id), null);
      assert.deepEqual(explore.relationHints.circuit.get(hint.id), hint);
      assert.equal(explore.relationHints.circuit.get(field(hint, 'goal')).id, defaults.roots[0].id);
      assert.deepEqual(attrValues(hint, 'subject_source_id'), item.context.map(code => 'urn:fixture:QSubject.' + code).sort());
      assert.deepEqual(attrValues(hint, 'peer_source_id'), [...item.peer, item.target].map(code => 'urn:fixture:QPeer.' + code).sort());
    }
    assert.equal(explore.relationEvidence?.length ?? 0, Number(Boolean(item.visible)));
    assert.deepEqual(explore.relationHints.circuit.byType('kb.edge'), explore.circuit.byType('kb.edge'));
    return {
      name: item.name, hidden: Boolean(item.hidden),
      strictHints: strict.relationHints.hints.length, exploratoryHints: hints.length,
      hintsRecoveringHidden: hints.filter(hint => item.hidden && truth.neighbors(subject,
        { source, predicate: field(hint, 'predicate') }).length).length,
      hintsUnverifiedInFixture: hints.filter(hint => !truth.neighbors(subject,
        { source, predicate: field(hint, 'predicate') }).length).length,
      profileReads: reads,
    };
  } finally {
    observed.close();
    truth.close();
  }
}

const cases = fixtures.map(fixture);
const sum = name => cases.reduce((total, item) => total + item[name], 0);
const sha256 = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const world = name => new URL('../../../../knowledge/stages/' + name + '.sop', import.meta.url);
console.log(JSON.stringify({
  fixtureSha256: sha256(new URL(import.meta.url)),
  policySha256: sha256(world('native-relation-hints/policy')),
  routesSha256: sha256(world('native-relation-hints/routes')),
  modePolicySha256: sha256(world('relational-hint-mode/policy')),
  store: 'frozen synthetic in-memory graph',
  cases,
  total: {
    cases: cases.length,
    hidden: cases.filter(item => item.hidden).length,
    strictHints: sum('strictHints'),
    exploratoryHints: sum('exploratoryHints'),
    hintsRecoveringHidden: sum('hintsRecoveringHidden'),
    hintsUnverifiedInFixture: sum('hintsUnverifiedInFixture'),
    strictExtraProfileReads: 0,
    exploratoryExtraProfileReads: sum('profileReads'),
    divergentCanonicalA2: 0,
    divergentA3: 0,
    unsupportedAssertedEdges: 0,
  },
}, null, 2));
