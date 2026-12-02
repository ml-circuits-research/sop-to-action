import assert from 'node:assert/strict';
import test from 'node:test';
import { sentenceCount, subjectPresent } from './oracle.mjs';

test('literal sentence boundaries retain compact clauses and decimal values', () => {
  assert.equal(sentenceCount('The traveler waited; the keeper opened the door. They walked 2.5 miles.'), 2);
  assert.equal(sentenceCount('The storm passed. Was the path open? It was!'), 3);
  assert.equal(sentenceCount('The traveler waited; the keeper opened the door.'), 1);
});

test('literal count abstains on fragments and empty replies', () => {
  assert.equal(sentenceCount('The traveler waited'), null);
  assert.equal(sentenceCount('No.\nAn unfinished line'), null);
  assert.equal(sentenceCount(''), null);
});

test('subject checks name, spelling, word boundaries, and whether lexical gold exists', () => {
  const requested = { topic: ['traveler', 'traveller'], names: ['Oriel'] };
  assert.equal(subjectPresent(requested, 'Oriel was a Traveller.'), true);
  assert.equal(subjectPresent(requested, 'oriel was a traveler.'), false);
  assert.equal(subjectPresent(requested, 'Captain Oriel saw a travelerish figure.'), false);
  assert.equal(subjectPresent({}, 'Any story.'), null);
});
