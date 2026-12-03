import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attrFirst as field, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../../planning/src/index.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { executeNativeObservations } from '../../../execution/src/index.mjs';
import { nativePropertyLookup, selectNativeProperties } from '../../src/native-property-catalog.mjs';
import { projectNativeRelationEvidence } from '../../src/native-relation-evidence.mjs';
import { controlledReads, controlledProbes, reading } from './controls.mjs';

const catalog = { propertyCatalog: 'wikidata5m' };
const sqlite = new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);

test('new outgoing grants yield real distinct SQLite families across A2 through A6', () => {
  const store = openKnowledgeStore({ path: sqlite });
  try {
    for (const { property, owner, pid, observed } of controlledReads) {
      const input = reading(property.toUpperCase(), owner);
      const baseline = projectNativeRelationEvidence(input, { knowledgeStore: store });
      assert.equal(baseline.relationScopes.length, 0);
      const a2 = projectNativeRelationEvidence(input, { knowledgeStore: store, ...catalog });
      assert.equal(a2.relationScopes.length, 1);
      assert.ok(field(a2.relationScopes[0], 'orientation'));
      assert.equal(a2.relationEvidence.length, observed);
      assert.equal(a2.propertyCandidates.length, 0);
      assert.equal(a2.propertyCatalogSelection.declarations, 1);
      const a3 = preserveSemanticGoals(a2.circuit);
      const a4 = refinePlanningGoals(a3.circuit);
      const a5 = lowerNativeRefinement(a4.circuit);
      const a6 = executeNativeObservations(a5.circuit);
      assert.equal(a6.results.length, observed);
      assert.ok(a6.results.every(wire => field(wire, 'predicate').endsWith('/' + pid)));
      assert.ok(a6.results.every(wire => field(wire, 'result_role') === 'candidate_evidence'));
      const altered = structuredClone(a3.circuit.wires);
      delete altered.find(wire => wire.type === 'sem.native_relation_scope').attrs.orientation;
      assert.throws(() => refinePlanningGoals(altered), /orientation/u);
    }
  } finally {
    store.close();
  }
});

test('ungrounded property direction stays unresolved even with real outward or inverse SQLite neighbors', () => {
  const store = openKnowledgeStore({ path: sqlite });
  try {
    for (const { property, owner, pid, observed, direction } of controlledProbes) {
      const a2 = projectNativeRelationEvidence(reading(property, owner), { knowledgeStore: store, ...catalog });
      assert.equal(a2.propertyCandidates.length, 1);
      assert.equal(field(a2.propertyCandidates[0], 'direction'), 'unresolved');
      assert.equal(a2.propertyProbes.length, 2);
      const probe = a2.propertyProbes.find(wire => field(wire, 'status') === 'observed');
      assert.equal(field(probe, 'direction'), direction);
      assert.equal(a2.propertyObservations.length, observed);
      for (const row of a2.propertyObservations) {
        assert.ok(field(row, 'predicate').endsWith('/' + pid));
        assert.equal(field(row, direction === 'outgoing' ? 'subject' : 'object'), field(probe, 'term'));
        assert.equal(field(row, 'source'), 'wikidata5m');
        assert.ok(field(row, 'source_id').startsWith('edges.csv:'));
      }
      assert.equal(a2.relationRequests.length, 0);
      assert.equal(a2.circuit.byType('kb.edge').length, 0);
      const a4 = refinePlanningGoals(preserveSemanticGoals(a2.circuit).circuit);
      assert.equal(a4.steps.length, 0);
    }
  } finally {
    store.close();
  }
});

test('bare, reversed, multiply owned and unlicensed property scopes do not access graph facts', () => {
  const knowledgeStore = {
    graphAvailable: true,
    resolve() { assert.fail('Unscoped resolution'); },
    neighbors() { assert.fail('Unscoped observation'); },
  };
  for (const args of [
    { omit: true }, { reversed: true }, { marker: 'for' },
    { extra: '@other syntax.nominal head="Elsewhere"\n'
      + '@duplicate syntax.relation from=$property to=$other marker="of"' },
    { extra: '@other syntax.nominal head="Elsewhere"\n'
      + '@duplicate syntax.relation from=$property to=$other marker="\'s"' },
    { extra: '@otherclause syntax.clause form=declarative verb="varies" subject=$property' },
  ]) {
    const a2 = projectNativeRelationEvidence(reading('occupation', 'Jane Austen', args), {
      knowledgeStore, ...catalog, propertyShapes: 'of-and-possessive',
    });
    assert.equal(a2.relationScopes.length + a2.propertyCandidates.length, 0);
  }
});

test('optional typed possessive policy uses the same native ownership and installed grant', () => {
  const store = openKnowledgeStore({ path: sqlite });
  try {
    const input = reading('occupation', 'Jane Austen', { marker: "'s" });
    assert.equal(projectNativeRelationEvidence(input, { knowledgeStore: store, ...catalog }).relationScopes.length, 0);
    const expanded = projectNativeRelationEvidence(input, {
      knowledgeStore: store, ...catalog, propertyShapes: 'of-and-possessive',
    });
    assert.equal(expanded.relationScopes.length, 1);
    assert.equal(expanded.relationEvidence.length, 2);
  } finally {
    store.close();
  }
});

test('indexed lexical lookups cannot borrow the curated relation identity', () => {
  const input = reading('place of birth', 'Jane Austen');
  const knowledgeStore = {
    graphAvailable: true,
    resolve() { assert.fail('Forged index entry requested an owner'); },
    neighbors() { assert.fail('Forged index entry requested an edge'); },
    sopCatalog: {
      available: true,
      find({ whereFolded }) {
        if (whereFolded.head !== 'place of birth') return [];
        return [{ id: 'lex.capital', type: 'relation.lexeme', attrs: {
          head: ['"place of birth"'], predicate: ['"http://www.wikidata.org/prop/direct/P19"'],
          namespace: ['"http://www.wikidata.org/entity/"'], source: ['wikidata5m'],
        } }];
      },
    },
  };
  assert.throws(() => projectNativeRelationEvidence(input, { knowledgeStore, ...catalog }), /indexed/u);
});

test('an exact label with an ambiguous owner leaves both probes open without accessing edges', () => {
  const knowledgeStore = {
    graphAvailable: true,
    resolve: () => ['http://www.wikidata.org/entity/Q1', 'http://www.wikidata.org/entity/Q2'],
    neighbors() { assert.fail('Ambiguous owner sent a graph request'); },
  };
  const a2 = projectNativeRelationEvidence(reading('place of birth', 'Springfield'), { knowledgeStore, ...catalog });
  assert.deepEqual(a2.propertyProbes.map(wire => field(wire, 'status')), ['ambiguous_label', 'ambiguous_label']);
  assert.equal(a2.propertyObservations.length, 0);
  assert.equal(a2.relationEvidence.length, 0);
});

test('one scoped spelling can cite distinct predicates without either becoming a directed read', () => {
  const a2 = projectNativeRelationEvidence(reading('motto', 'Portuguese Republic'), catalog);
  assert.equal(a2.relationScopes.length, 0);
  assert.equal(a2.relationRequests.length, 0);
  assert.deepEqual(new Set(a2.propertyCandidates.map(wire => field(wire, 'reason'))), new Set(['lexical_ambiguity']));
  assert.deepEqual(new Set(a2.propertyCandidates.map(wire =>
    field(a2.circuit.get(field(wire, 'lexeme')), 'predicate').split('/').at(-1))), new Set(['P1451', 'P1546']));
});

test('an indexed spelling alias does not inherit an exact curated grant by predicate identity', () => {
  const source = { world: 'wikidata5m', source: 'test-fixture', ordinal: 0 };
  const a2 = projectNativeRelationEvidence(reading('administrative seat', 'Portuguese Republic'), {
    ...catalog,
    knowledgeStore: {
      graphAvailable: false,
      sopCatalog: {
        available: true,
        source() { return source; },
        find({ whereFolded }) {
          return whereFolded.head === 'administrative seat' ? [{ id: 'wikidata5m.property.P36',
            type: 'relation.lexeme', attrs: { head: ['"administrative seat"'],
              predicate: ['"http://www.wikidata.org/prop/direct/P36"'],
              namespace: ['"http://www.wikidata.org/entity/"'], source: ['wikidata5m'] } }] : [];
        },
      },
    },
  });
  assert.equal(a2.relationScopes.length, 0);
  assert.deepEqual(a2.propertyCandidates.map(wire => field(wire, 'reason')), ['direction_unlicensed']);
  assert.equal(a2.propertyCatalogSelection.sources[0].ordinal, 0);
});

test('same-head curated rows preserve distinct property tuples and dedupe exact duplicates deterministically', async () => {
  const { mergeNativePropertyDeclarations } = await import('../../src/native-property-catalog.mjs');
  const declaration = (id, predicate, source = 'wikidata5m') => ({
    id, type: 'relation.lexeme', attrs: { head: ['"motto"'], predicate: ['"' + predicate + '"'],
      namespace: ['"http://www.wikidata.org/entity/"'], source: [source] },
  });
  const curated = [declaration('z.curated', 'P1451'), declaration('b.curated', 'P1546'), declaration('a.curated', 'P1451')];
  const indexed = [declaration('a.indexed', 'P1451'), declaration('b.indexed', 'P1546', 'another_source')];
  const merged = mergeNativePropertyDeclarations(curated, indexed);
  assert.deepEqual(merged.map(wire => wire.id), ['a.curated', 'b.curated', 'b.indexed']);
  assert.deepEqual(mergeNativePropertyDeclarations(curated.toReversed(), indexed.toReversed()), merged);
});

test('a different declared source, namespace, identifier convention and budget use the same selector', () => {
  const [alternate] = parseSop(`
@alternate sem.native_property_lookup catalog=heritage lexeme_world=heritage-index orientation_world=heritage-routes source=heritage
  namespace="urn:heritage:entity:" id_prefix="heritage.relationship." predicate_prefix="urn:heritage:relation:"
  suffix_pattern="R[A-Z][0-9]+" fallback_path="data/example" limit=2
`);
  const source = {
    world: 'heritage-index', source: 'alternate-record', path: 'data/example.sop',
    text: '@heritage.relationship.RX12 relation.lexeme head="origin" predicate="urn:heritage:relation:RX12" namespace="urn:heritage:entity:" source=heritage',
  };
  const store = openKnowledgeStore({ storage: 'memory', sopSources: [source] });
  const queries = [];
  const reader = { ...store.sopCatalog, find(query) { queries.push(query); return store.sopCatalog.find(query); } };
  try {
    const result = selectNativeProperties(parseSop('@name syntax.nominal head="Origin"'), reader, alternate);
    assert.deepEqual(queries, [{ world: 'heritage-index', type: 'relation.lexeme', whereFolded: { head: 'origin' }, limit: 3 }]);
    assert.deepEqual(result.selected.map(wire => wire.id), ['heritage.relationship.RX12']);
    const [provenance] = result.provenance(new Set(result.selected.map(wire => wire.id)));
    assert.equal(provenance.world, source.world);
    assert.equal(provenance.path, source.path);
    assert.equal(provenance.id, 'heritage.relationship.RX12');
    assert.deepEqual(result.orientations(new Set([provenance.id])), []);
    const forged = { ...reader, find(query) {
      return store.sopCatalog.find(query).map(row => ({ ...row, id: 'heritage.relationship.RX13' }));
    } };
    assert.throws(() => selectNativeProperties(parseSop('@name syntax.nominal head="Origin"'), forged, alternate),
      /indexed native property declarations/u);
    const invalid = structuredClone(alternate);
    invalid.attrs.limit = ['0'];
    assert.throws(() => selectNativeProperties([], reader, invalid), /lookup policy/u);
  } finally {
    store.close();
  }
});

test('a policy overflow hides the entire head, including a curated spelling, and never resolves an owner', () => {
  const policy = nativePropertyLookup();
  const budget = Number(field(policy, 'limit'));
  const declarations = Array.from({ length: budget + 1 }, (_, index) => {
    const suffix = 'P' + (index + 1000);
    return `@${field(policy, 'id_prefix')}${suffix} relation.lexeme head="capital" `
      + `predicate="${field(policy, 'predicate_prefix')}${suffix}" namespace="${field(policy, 'namespace')}" source=${field(policy, 'source')}`;
  }).join('\n');
  const store = openKnowledgeStore({ storage: 'memory', sopSources: [{
    world: field(policy, 'lexeme_world'), source: 'overflow-fixture', text: declarations,
  }] });
  try {
    const knowledgeStore = { graphAvailable: true, sopCatalog: store.sopCatalog,
      resolve() { assert.fail('A truncated dictionary cannot bind an owner'); },
      neighbors() { assert.fail('A truncated dictionary cannot retrieve a graph edge'); } };
    const a2 = projectNativeRelationEvidence(reading('capital', 'Lisbon'), { knowledgeStore, ...catalog });
    assert.deepEqual(a2.propertyCatalogSelection.overflowHeads, ['capital']);
    assert.equal(a2.relationScopes.length + a2.relationRequests.length + a2.propertyCandidates.length, 0);
    const bounded = structuredClone(policy);
    bounded.attrs.limit = [String(budget + 1)];
    const selected = selectNativeProperties(reading('capital', 'Lisbon'), store.sopCatalog, bounded);
    assert.equal(selected.selected.length, budget + 2);
    assert.deepEqual(selected.overflowHeads, []);
  } finally {
    store.close();
  }
});

test('a named grant is read through the policy orientation world and compared with its installed declaration', () => {
  const [grant] = parseSop('@native_property.occupation sem.native_property_orientation head="occupation" predicate="http://www.wikidata.org/prop/direct/P106" direction=outgoing');
  const alternate = structuredClone(nativePropertyLookup());
  alternate.attrs.orientation_world = ['copied-routes'];
  const declarations = parseSop('@wikidata5m.property.P106 relation.lexeme head="occupation" predicate="http://www.wikidata.org/prop/direct/P106" namespace="http://www.wikidata.org/entity/" source=wikidata5m');
  const store = openKnowledgeStore({ storage: 'memory', sopSources: [{
    world: field(alternate, 'lexeme_world'), source: 'indexed-properties', wires: declarations,
  }, {
    world: field(alternate, 'orientation_world'), source: 'indexed-routes', wires: [grant],
  }] });
  const calls = [];
  const reader = { ...store.sopCatalog, get(world, id) {
    calls.push([world, id]);
    return store.sopCatalog.get(world, id);
  } };
  try {
    const result = selectNativeProperties(reading('occupation', 'Jane Austen'), reader, alternate);
    const ids = new Set(result.selected.map(wire => wire.id));
    assert.deepEqual(result.orientations(ids), [grant]);
    assert.deepEqual(calls, [['copied-routes', grant.id]]);
    // Remove the optional field to express an empty grant set canonically.
    delete alternate.attrs.orientation;
    const noGrant = selectNativeProperties(reading('occupation', 'Jane Austen'), reader, alternate);
    assert.deepEqual(noGrant.orientations(ids), []);
    assert.equal(calls.length, 1);
  } finally {
    store.close();
  }
});

test('shape opt-in resolves the declared typographic marker policy and requires its property catalog', () => {
  const store = openKnowledgeStore({ path: sqlite });
  try {
    const input = reading('occupation', 'Jane Austen', { marker: '’s' });
    assert.equal(projectNativeRelationEvidence(input, { knowledgeStore: store, ...catalog }).relationScopes.length, 0);
    const options = { knowledgeStore: store, ...catalog, propertyShapes: 'of-and-possessive' };
    const expanded = projectNativeRelationEvidence(input, options);
    assert.equal(expanded.relationScopes.length, 1);
    assert.equal(field(expanded.circuit.get(field(expanded.relationScopes[0], 'policy')), 'marker'), '’s');
    assert.equal(expanded.relationEvidence.length, 2);
    assert.throws(() => projectNativeRelationEvidence(input, { ...options, propertyCatalog: undefined }), /shape strategy/u);
    assert.throws(() => projectNativeRelationEvidence(input, { ...options, propertyShapes: 'unregistered' }), /shape strategy/u);
  } finally {
    store.close();
  }
});
