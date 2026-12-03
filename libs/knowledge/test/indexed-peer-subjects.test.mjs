import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { graphIndex } from '../src/graph.mjs';

test('SQLite peer lookup bounds raw reverse rows and joins both predicates within the requested source', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`
      CREATE TABLE namespace(id INTEGER PRIMARY KEY, uri TEXT);
      CREATE TABLE term(id INTEGER PRIMARY KEY, ns INTEGER, tail TEXT);
      CREATE TABLE alias(term INTEGER, label TEXT, display TEXT);
      CREATE TABLE graph_sources(id INTEGER PRIMARY KEY, source TEXT, prefix TEXT);
      CREATE TABLE edge(s INTEGER, p INTEGER, o INTEGER, src INTEGER, k TEXT, ev TEXT);
      CREATE INDEX edge_in ON edge(o,p);
      CREATE INDEX edge_out ON edge(s,p);
      INSERT INTO namespace VALUES(1,'urn:fixture:');
      INSERT INTO term VALUES (1,1,'anchor'),(2,1,'required'),(3,1,'object'),(4,1,'foreign_anchor'),
        (5,1,'foreign_target'),(6,1,'peer'),(7,1,'other');
      INSERT INTO graph_sources VALUES (1,'one','fixture:'),(2,'two','fixture:');
      INSERT INTO edge VALUES (4,1,3,2,'a','a'),(5,1,3,1,'b','b'),(6,1,3,1,'c','c'),
        (4,2,7,1,'d','d'),(5,2,7,2,'e','e'),(6,2,7,2,'f','f'),(6,2,7,1,'g','g');
    `);
    const graph = graphIndex(db);
    const peers = (scanLimit, source = 'one') => graph.incomingPeerSubjects(
      'urn:fixture:object', 'urn:fixture:anchor', { requiredPredicate: 'urn:fixture:required', source, scanLimit });
    assert.deepEqual(peers(2), []);
    assert.deepEqual(peers(3), ['urn:fixture:peer']);
    assert.deepEqual(peers(3, 'two'), []);
    db.exec("DELETE FROM edge WHERE k='g'");
    assert.deepEqual(peers(3), []);
    assert.deepEqual(peers(3, 'unknown'), []);
  } finally {
    db.close();
  }
});
