import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { SchemaValidator } from '../../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { analyzeRelationEvidence } from '../../src/relation-evidence/index.mjs';
import { loadCase } from './probe.mjs';
import { entity, openBrowser, panels, run, summary } from './run.mjs';

const schema = new SchemaValidator([new URL('../../../../knowledge/schema/semantic/relation-evidence.sop', import.meta.url)]);
const equalWireSets = (actual, expected) => assert.deepEqual(
  [...actual].sort((left, right) => left.id.localeCompare(right.id)),
  [...expected].sort((left, right) => left.id.localeCompare(right.id)),
);

test('SQLite and memory replay the same candidate circuits with the same source edges', t => {
  const sqlite = openBrowser();
  t.after(() => sqlite.close());
  const edges = new Map();
  const mentions = new Map();
  const recorded = {
    graphAvailable: true,
    resolve(label, limit, namespace, scope) {
      const ids = sqlite.resolve(label, limit, namespace, scope);
      for (const id of ids) mentions.set(JSON.stringify([id, label]), [id, label]);
      assert.equal(limit, 2);
      assert.equal(scope, 'prefix');
      return ids;
    },
    neighbors(term, options) {
      assert.ok(options.predicate);
      assert.equal(options.source, 'wikidata5m');
      assert.equal(options.limit, 17);
      const rows = sqlite.neighbors(term, options);
      for (const edge of rows) edges.set(edge.id, edge);
      return rows;
    },
  };
  const sql = panels.map(panel => run(panel, recorded));
  const memory = openKnowledgeStore({ storage: 'memory', aliases: [...mentions.values()], edges: [...edges.values()] });
  t.after(() => memory.close());
  for (const [index, panel] of panels.entries()) {
    const graph = sql[index];
    const result = summary(graph);
    const comparable = summary(run(panel, memory));
    assert.deepEqual(comparable, result);
    assert.deepEqual(result.status, [panel.expected], panel.id);
    assert.equal(result.selected, panel.selected, panel.id);
    assert.equal(graph.byType('sem.reference').length, 0);
    const source = new Circuit(loadCase(panel.id, panel.constraint));
    equalWireSets(graph.wires.filter(wire => source.get(wire.id)), source.wires);
    const checked = schema.validate(graph.wires.filter(wire => wire.type.startsWith('relation.')),
      { strictUnknownTypes: true, referenceWires: graph.wires });
    assert.ok(checked.ok, JSON.stringify(checked.violations));
  }

  const [capital, currency, language, motto, tie, forbidLisbon, forbidStockholm, krona] = sql.map(summary);
  assert.deepEqual(capital.sources, ['edges.csv:10925404']);
  assert.deepEqual(currency.sources, ['edges.csv:10925415', 'edges.csv:10925474']);
  assert.deepEqual(language.sources, ['edges.csv:10925459', 'edges.csv:10925414']);
  assert.equal(motto.sources.length, 0);
  assert.deepEqual(capital.open, ['The crane']);
  assert.deepEqual(krona.open, ['Portugal']);
  assert.deepEqual(tie.sources, forbidLisbon.sources);
  assert.deepEqual(tie.sources, forbidStockholm.sources);
  assert.deepEqual(forbidLisbon.excluded, ['Portugal']);
  assert.deepEqual(forbidStockholm.excluded, ['Sweden']);
  assert.deepEqual(krona.excluded, []);
  const candidateWires = graph => graph.byType('sem.reference_candidate');
  equalWireSets(candidateWires(sql[4]), candidateWires(sql[5]));
  equalWireSets(candidateWires(sql[4]), candidateWires(sql[6]));
  equalWireSets(candidateWires(sql[4]), candidateWires(sql[7]));
  equalWireSets(sql[4].byType('kb.edge'), sql[5].byType('kb.edge'));
  equalWireSets(sql[4].byType('kb.edge'), sql[6].byType('kb.edge'));
  for (const graph of [sql[5], sql[6]]) {
    const [proof] = graph.byType('relation.excluded');
    const edge = graph.get(attrFirst(graph.get(attrFirst(proof, 'evidence')), 'edge'));
    assert.equal(attrFirst(edge, 'object'), attrFirst(graph.get(attrFirst(proof, 'constraint')), 'forbid'));
  }
});

test('unowned terms, foreign sources and wrong predicate/object evidence cannot discharge the demand', t => {
  const input = new Circuit(loadCase('crane-capital'));
  const forbiddenScope = input.wires.filter(wire => wire.id !== 'property.head');
  const never = { get graphAvailable() { assert.fail('unlicensed role accessed the store'); } };
  assert.deepEqual(summary(analyzeRelationEvidence(forbiddenScope, never)).status, ['unlicensed_role']);

  const portugal = entity('Q45');
  const capital = 'http://www.wikidata.org/prop/direct/P36';
  const wrongPredicate = 'http://www.wikidata.org/prop/direct/P38';
  const rows = parseSop([
    `@foreign kb.edge subject="${portugal}" predicate="${capital}" object="${entity('Q597')}" source=foreign source_id="foreign:1"`,
    `@currency kb.edge subject="${portugal}" predicate="${wrongPredicate}" object="${entity('Q4916')}" source=wikidata5m source_id="fixture:2"`,
    `@wrong_subject kb.edge subject="${entity('Q34')}" predicate="${capital}" object="${entity('Q1754')}" source=wikidata5m source_id="fixture:3"`,
  ].join('\n'));
  const store = openKnowledgeStore({ storage: 'memory', aliases: [[portugal, 'Portugal']], edges: rows });
  t.after(() => store.close());
  const result = analyzeRelationEvidence(input.wires, store);
  assert.equal(result.byType('relation.attested').length, 0);
  assert.deepEqual(summary(result).status, ['no_positive_support']);
  assert.deepEqual(new Set(summary(result).open), new Set(['Portugal', 'The crane']));

  const unfiltered = analyzeRelationEvidence(input.wires, { ...store, neighbors: () => rows });
  assert.equal(unfiltered.byType('kb.edge').length, 3);
  assert.equal(unfiltered.byType('relation.attested').length, 0);
  assert.deepEqual(summary(unfiltered).status, ['no_positive_support']);
});
