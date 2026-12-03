import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { attrFirst as field, parseSop } from '../../kernel/src/sop.mjs';
import { trainSignatures } from '../eval/type-relation-support/signature.mjs';
import { createTypeRelationSupport } from '../src/type-relation-support.mjs';

const named = tail => 'urn:fixture:' + tail;

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE namespace(id INTEGER PRIMARY KEY, uri TEXT NOT NULL);
    CREATE TABLE term(id INTEGER PRIMARY KEY, ns INTEGER NOT NULL, tail TEXT NOT NULL);
    CREATE TABLE graph_sources(id INTEGER PRIMARY KEY, source TEXT, sha256 TEXT, prefix TEXT);
    CREATE TABLE edge(s INTEGER, p INTEGER, o INTEGER, src INTEGER, ev TEXT);
    CREATE INDEX edge_out ON edge(s,p);
    CREATE INDEX edge_in ON edge(o,p);
    INSERT INTO namespace VALUES (1, 'urn:fixture:');
    INSERT INTO graph_sources VALUES (1, 'fixture', 'synthetic-digest', 'evidence:'), (2, 'other', 'unrelated-digest', 'other:');
  `);
  const terms = new Map();
  const term = name => {
    if (!terms.has(name)) {
      const id = terms.size + 1;
      db.prepare('INSERT INTO term VALUES (?, 1, ?)').run(id, name);
      terms.set(name, id);
    }
    return terms.get(name);
  };
  const edge = (subject, predicate, object, id, source = 1) => db.prepare('INSERT INTO edge VALUES (?, ?, ?, ?, ?)')
    .run(term(subject), term(predicate), term(object), source, id);
  for (const peer of ['test', 'one', 'two', 'three']) edge(peer, 'typed', 'class', peer + '-type');
  edge('one', 'supported', 'value', 'one-value');
  edge('one', 'supported', 'another', 'one-duplicate');
  edge('two', 'supported', 'another', 'two-value');
  edge('two', 'padded', 'value', 'two-noise');
  edge('two', 'padded', 'another', 'two-noise-duplicate');
  edge('three', 'padded', 'a-third-object', 'unrelated', 2);
  edge('test', 'supported', 'known', 'hidden');
  edge('outsider', 'supported', 'value', 'outsider-value');
  edge('outsider', 'otherType', 'another-class', 'outsider-membership');
  const policy = (membership = 'typed', members = 4, support = 2) => parseSop(
    `@policy kb.relation_support_policy source=fixture membership="${named(membership)}" min_members=2 max_members=${members} max_edges=8 min_support=${support} min_coverage_bp=5000 max_types=3 candidates=2
      rank_field=coverage_bp rank_field=supporting_members rank_direction=-1 rank_direction=-1`,
  )[0];
  return { db, policy, edge };
}

test('a held-out predicate returns a typed lookup hypothesis and never an object assertion', t => {
  const { db, policy } = fixture(t);
  const entry = createTypeRelationSupport(db, policy());
  const result = entry.suggest(named('test'), { maskedPredicate: named('supported') });
  assert.deepEqual(result.candidates.map(wire => field(wire, 'predicate')), [named('supported')]);
  assert.equal(field(result.candidates[0], 'membership_source_id'), 'evidence:test-type');
  const support = result.circuit.get(field(result.candidates[0], 'support'));
  assert.equal(field(support, 'type_iri'), named('class'));
  assert.equal(field(support, 'training_members'), '3');
  assert.equal(field(support, 'supporting_members'), '2');
  assert.equal(field(support, 'coverage_bp'), '6666');
  assert.equal(field(support, 'release_digest'), 'synthetic-digest');
  assert.equal(field(support, 'training_source_id'), 'evidence:one-duplicate');
  assert.match(field(support, 'cohort_digest'), /^[a-f0-9]{64}$/u);
  assert.deepEqual(result.circuit.byType('kb.edge'), []);
  assert.equal(field(result.candidates[0], 'object'), undefined);
  assert.deepEqual(entry.suggest(named('test')).candidates, []);
  assert.deepEqual(entry.suggest(named('outsider')).candidates, []);
  assert.deepEqual(entry.suggest(named('test'), { holdout: [named('one')], maskedPredicate: named('supported') }).candidates, []);
});

test('a custom membership predicate changes eligibility by data and a broad cohort abstains', t => {
  const { db, policy, edge } = fixture(t);
  const normal = createTypeRelationSupport(db, policy());
  const alternative = createTypeRelationSupport(db, policy('otherType'));
  assert.deepEqual(alternative.suggest(named('test'), { maskedPredicate: named('supported') }).candidates, []);
  edge('test', 'otherType', 'unseen-type', 'custom-test');
  edge('one', 'otherType', 'unseen-type', 'custom-one');
  edge('two', 'otherType', 'unseen-type', 'custom-two');
  const alternativeResult = alternative.suggest(named('test'), { maskedPredicate: named('supported') });
  assert.equal(field(alternativeResult.supports[0], 'type_iri'), named('unseen-type'));
  assert.equal(field(alternativeResult.candidates[0], 'membership_source_id'), 'evidence:custom-test');
  edge('new-peer', 'typed', 'class', 'more-types');
  assert.deepEqual(normal.suggest(named('test'), { maskedPredicate: named('supported') }).candidates, []);
});

test('authored rank order changes the preferred candidate relation', t => {
  const { db, edge, policy } = fixture(t);
  for (const peer of ['one', 'two', 'three']) edge(peer, 'frequent', 'value', peer + '-frequent');
  const input = policy();
  const ascending = { ...input, attrs: { ...input.attrs, rank_direction: ['1', '-1'] } };
  const predicates = declaration => createTypeRelationSupport(db, declaration)
    .suggest(named('test'), { maskedPredicate: named('supported') }).candidates.map(wire => field(wire, 'predicate'));
  assert.deepEqual(predicates(input), [named('frequent'), named('supported')]);
  assert.deepEqual(predicates(ascending), [named('supported'), named('frequent')]);
  const mismatched = { ...input, attrs: { ...input.attrs, rank_direction: ['1'] } };
  assert.throws(() => createTypeRelationSupport(db, mismatched), /rank order/u);
});

test('experimental signature search suppresses visible relations and abstains for unsupported types', () => {
  const peers = [
    { types: [1], predicates: [2, 3] },
    { types: [1], predicates: [2, 3, 4] },
    { types: [5], predicates: [6, 7] },
    { types: [5], predicates: [6, 7, 8] },
  ];
  const hints = trainSignatures(peers, 2);
  assert.equal(hints({ types: [1], predicates: [2] }, 1)[0]?.predicate, 3);
  assert.deepEqual(hints({ types: [], predicates: [2] }, 3), []);
  assert.deepEqual(hints({ types: [4], predicates: [2] }, 3), []);
});
