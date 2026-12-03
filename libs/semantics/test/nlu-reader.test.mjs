import test from 'node:test';
import assert from 'node:assert/strict';
import { syntaxProposalResult } from '../../../src/nlu/reader.mjs';

test('syntax proposals retain reader order, source ordinals and metadata', () => {
  const first = { sop: '@a syntax.word text="First"\n', id: 'best', confidence: 0.9, circuit: { id: 'original' } };
  const later = { sop: '@b syntax.word text="Later"\n', id: 'alternate', confidence: 0 };
  const result = syntaxProposalResult({
    engine: 'brainvss', candidates: [first, null, later, { sop: ' ', check: { valid: false } }],
  }, { text: 'Original', engine: 'configured', ms: 5 });
  assert.equal(result.sop, first.sop);
  assert.equal(result.engine, 'brainvss');
  assert.equal(result.valid, true);
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.candidates, [
    { ...first, candidateIndex: 0 },
    { ...later, candidateIndex: 2 },
  ]);
  assert.deepEqual(result.malformedCandidateIndices, [1, 3]);

  const recovered = syntaxProposalResult({ candidates: [null, later] }, { text: 'Original' });
  assert.equal(recovered.sop, later.sop);
  assert.equal(recovered.candidates[0].candidateIndex, 1);
  assert.deepEqual(recovered.malformedCandidateIndices, [0]);
});

test('syntax proposal status records empty, invalid and unavailable readings separately', () => {
  const result = (proposal) => syntaxProposalResult(proposal, { text: 'Original', engine: 'brainvss' });
  assert.equal(result({ candidates: [] }).status, 'no-match');
  assert.equal(result({ candidates: [], error: 'The strategy returned no circuit.' }).status, 'no-match');
  assert.equal(result({ candidates: [null] }).status, 'error');
  assert.equal(result({ candidates: [], error: 'worker timed out' }).status, 'error');
  assert.equal(result({ status: 'unavailable', error: 'model unavailable' }).status, 'unavailable');
  assert.equal(result(null).status, 'error');
});
