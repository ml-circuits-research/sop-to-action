import assert from 'node:assert/strict';
import test from 'node:test';
import { observeFiction } from './oracle.mjs';

const tavi = { topic: ['rabbit', 'rabbits'], names: ['Tavi'] };

test('distinguishes brief topical fiction from evidence about action roles', () => {
  const linked = observeFiction(tavi,
    'Tavi the rabbit found a loose gate. So Tavi carried a plank to the gate and repaired the hinge.', true);
  assert.equal(linked.briefForm, true);
  assert.equal(linked.topicMention, true);
  assert.equal(linked.namesPresent, true);
  assert.equal(linked.activeProtagonist, true);
  assert.equal(linked.distinctEventRoles, true);
  assert.equal(linked.explicitCausalLink, true);
  const unlinked = observeFiction(tavi,
    'Tavi found a branch near the burrow. The rabbit carried a red feather back to the garden.', true);
  assert.equal(unlinked.distinctEventRoles, true);
  assert.equal(unlinked.explicitCausalLink, null);
});

test('keeps missing protagonists, source mismatches, and repetitive prose visible', () => {
  const unrelated = observeFiction(tavi,
    'The boat went to the little dock. Its crew carried a crate along the wooden pier.', true);
  assert.equal(unrelated.briefForm, true);
  assert.equal(unrelated.topicMention, false);
  assert.equal(unrelated.namesPresent, false);
  assert.equal(unrelated.activeProtagonist, null);
  assert.equal(observeFiction(tavi, 'The rabbit Tavi stood by the broken gate. The rabbit Tavi stood by the broken gate.', true).briefForm, false);
  assert.equal(observeFiction(tavi, unrelated, false), null);
});
