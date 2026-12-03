import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attrFirst as field } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../../planning/src/index.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { executeNativeObservations } from '../../../execution/src/index.mjs';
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
