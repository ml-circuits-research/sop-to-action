import assert from 'node:assert/strict';
import test from 'node:test';
import { runExtractTool } from './ranking.mjs';
import { scoreTextRank } from './textrank.mjs';

test('TextRank terminates with equal integer scores on zero-edge graphs', () => {
  scoreTextRank([]);
  const candidates = [[], ['cedar'], ['violet']].map(terms => ({ terms: new Set(terms) }));
  scoreTextRank(candidates);
  assert.deepEqual(candidates.map(({ score }) => score), [333333333, 333333333, 333333333]);
});

test('the isolated selector breaks zero-edge ties by source order and excludes duplicates', () => {
  const passage = {
    id: 'disconnected',
    directive: 'Summarize in exactly 2 sentences:',
    separator: ' ',
    sentences: ['Cedar creaked.', 'Cedar creaked.', 'Violets bloomed.', 'Owls hunted.'],
  };
  assert.deepEqual(runExtractTool(passage, 'textRank', 'exact', 2), {
    status: 'extract_found',
    value: 'Cedar creaked. Violets bloomed.',
  });
});
