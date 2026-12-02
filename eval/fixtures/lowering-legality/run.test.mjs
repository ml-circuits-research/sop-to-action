import assert from 'node:assert/strict';
import test from 'node:test';
import { runLegalityExperiment } from './run.mjs';

test('lookup legality rejects schema-valid mutations and preserves independent controls', () => {
  const result = runLegalityExperiment();
  assert.equal(result.total, 23);
  assert.deepEqual(result.baseline, { accepted: 23, falseAcceptance: 13, falseRejection: 0 });
  assert.deepEqual(result.legality, { accepted: 10, falseAcceptance: 0, falseRejection: 0 });
  assert.deepEqual(result.groups.holdout.legality, { accepted: 6, falseAcceptance: 0, falseRejection: 0 });
  for (const row of result.rows) {
    assert.equal(row.legality, row.legal, row.id);
    assert.equal(row.baseline, true, row.id);
  }
  const missing = result.rows.find(row => row.id === 'old-wire-isnt-a-target');
  assert.deepEqual(missing.ruleViolations, [{ kind: 'missing_activation', witness: 'experiment.source.step' }]);
  const duplicate = result.rows.find(row => row.id === 'duplicate');
  assert.deepEqual(duplicate.ruleViolations, [{ kind: 'multiple_activations', witness: 'experiment.source.step' }]);
  const carried = result.rows.find(row => row.id === 'held-out-old-wire');
  assert.deepEqual(carried.ruleViolations, []);
});
