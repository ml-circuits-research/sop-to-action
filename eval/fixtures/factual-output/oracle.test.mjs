import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { installedSource, segments, sourceMatch } from './oracle.mjs';

const source = ['The river flows east.', 'It enters a sea.', 'Its basin spans several countries.'];

test('exact count requires the first complete source sentences in order', () => {
  assert.equal(sourceMatch(source.slice(0, 2).join(' '), source, 2), true);
  assert.equal(sourceMatch(source.slice(1).join(' '), source, 2), false);
  assert.equal(sourceMatch(source.slice(0, 2).reverse().join(' '), source, 2), false);
  assert.equal(sourceMatch(source[0], source, 2), false);
  assert.equal(sourceMatch(source.join(' '), source, 2), false);
});

test('verbatim evidence excludes paraphrases, padding, and joined sentences', () => {
  assert.equal(sourceMatch('The river heads east. It enters a sea.', source, 2), false);
  assert.equal(sourceMatch('The river flows east. It enters a sea. This is a summary.', source, 2), false);
  assert.equal(sourceMatch('The river flows east; it enters a sea.', source, 1), false);
  assert.equal(sourceMatch(source[0], source, 2, true), true);
});

test('independent sentence segments abstain on incomplete prose', () => {
  assert.equal(segments('Crane may mean:'), null);
  assert.deepEqual(segments('It measured 2.8 meters. There was no wind.'), ['It measured 2.8 meters.', 'There was no wind.']);
});

test('installed-source oracle gives precedence to the exact title and checks availability', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE records (id TEXT, label TEXT, relation TEXT, sop TEXT)');
  const add = db.prepare("INSERT INTO records VALUES (?, ?, 'description', ?)");
  const insert = (id, label, value) => add.run(id, label, '@' + id + ' kb.record value=' + JSON.stringify(value));
  const request = { label: 'Lamp', prompt: 'Describe the lamp in exactly two sentences.', count: 2 };
  try {
    assert.equal(installedSource(db, request).availability, 'missing');
    insert('lamp', 'lamp', 'A lamp gives light. Some lamps use oil.');
    assert.equal(installedSource(db, request).availability, 'enough');
    assert.equal(installedSource(db, request).label, 'lamp');
    insert('page', 'the lamp', 'The Lamp is a book.');
    assert.equal(installedSource(db, request).availability, 'too_short');
    assert.equal(installedSource(db, request).label, 'the lamp');
    insert('poem', 'the lamp', 'The Lamp is a poem.');
    assert.equal(installedSource(db, request).availability, 'ambiguous');
  } finally {
    db.close();
  }
});
